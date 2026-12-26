import crypto from "node:crypto";
import { Router } from "express";
import { getActiveRepository } from "../adapters/database/index.ts";
import { ensureVectorIndexSeeded } from "../adapters/vector/index.ts";
import { HttpError } from "../middleware/errorHandler.ts";
import { requireAuth } from "../middleware/requireAuth.ts";
import { assertNonEmptyString, assertValidId } from "../middleware/validateRequest.ts";
import { ragService } from "../services/ragService.ts";
import type { KnowledgeDocument } from "../types/chat.ts";

export const knowledgeRouter = Router();
knowledgeRouter.use(requireAuth);

knowledgeRouter.get("/", async (req, res, next) => {
  try {
    await ensureVectorIndexSeeded();
    const repo = getActiveRepository();
    const userId = req.authUser!.id;
    const query = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase().slice(0, 120) : "";
    const docs = await repo.listDocuments(userId);

    const filtered = query
      ? docs.filter(
          (doc) =>
            doc.title.toLowerCase().includes(query) ||
            doc.category.toLowerCase().includes(query) ||
            doc.content.toLowerCase().includes(query),
        )
      : docs;

    res.json({ documents: filtered });
  } catch (err) {
    next(err);
  }
});

knowledgeRouter.post("/", async (req, res, next) => {
  try {
    await ensureVectorIndexSeeded();
    const userId = req.authUser!.id;
    const title = assertNonEmptyString(req.body?.title, "Title", 120);
    const content = assertNonEmptyString(req.body?.content, "Content", 16000);
    const category =
      typeof req.body?.category === "string" && req.body.category.trim()
        ? req.body.category.trim().slice(0, 40)
        : "General";

    const now = new Date().toISOString();
    const doc: KnowledgeDocument = {
      id: `doc_${crypto.randomUUID()}`,
      userId,
      title,
      category,
      content,
      createdAt: now,
      updatedAt: now,
      chunkCount: 0,
    };

    const indexed = await ragService.indexDocument(doc);
    doc.chunkCount = indexed.chunkCount;
    doc.pineconeIndexed = indexed.vectorBackend === "pinecone";
    doc.embeddingModel = indexed.embeddingModel;

    const repo = getActiveRepository();
    const stored = await repo.upsertDocument(doc);

    res.status(201).json({ document: stored });
  } catch (err) {
    next(err);
  }
});

knowledgeRouter.post("/search", async (req, res, next) => {
  try {
    const query = assertNonEmptyString(req.body?.query, "Search query", 500);
    const { vectorBackend, matches } = await ragService.retrieveRelevantContext(
      query,
      5,
      req.authUser!.id,
    );
    res.json({ vectorBackend, matches });
  } catch (err) {
    next(err);
  }
});

knowledgeRouter.delete("/:id", async (req, res, next) => {
  try {
    await ensureVectorIndexSeeded();
    const id = assertValidId(req.params.id, "documentId");
    const repo = getActiveRepository();
    const existing = await repo.getDocument(id);
    if (!existing) {
      throw new HttpError(404, "Knowledge document not found.", "NOT_FOUND");
    }
    if (existing.userId !== req.authUser!.id) {
      throw new HttpError(
        403,
        "Built-in or another user's documents cannot be deleted.",
        "FORBIDDEN",
      );
    }
    const deleted = await repo.deleteDocument(id);
    if (!deleted) {
      throw new HttpError(404, "Knowledge document not found.", "NOT_FOUND");
    }
    await ragService.deleteDocument(id);
    res.json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
});
