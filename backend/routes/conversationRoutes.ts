import { Router } from "express";
import { getActiveRepository } from "../adapters/database/index.ts";
import { HttpError } from "../middleware/errorHandler.ts";
import { requireAuth } from "../middleware/requireAuth.ts";
import {
  assertNonEmptyString,
  assertValidId,
  parseReasoningMode,
} from "../middleware/validateRequest.ts";
import type { ConversationDetail } from "../types/chat.ts";

export const conversationRouter = Router();

conversationRouter.use(requireAuth);

conversationRouter.get("/", async (req, res, next) => {
  try {
    const repo = getActiveRepository();
    const userId = req.authUser!.id;
    const search = typeof req.query.q === "string" ? req.query.q.slice(0, 120) : undefined;
    const conversations = await repo.listConversations(search, userId);
    res.json({ conversations });
  } catch (err) {
    next(err);
  }
});

conversationRouter.get("/export", async (req, res, next) => {
  try {
    const repo = getActiveRepository();
    const conversations = await repo.exportConversations(req.authUser!.id);
    res.json({ exportedAt: new Date().toISOString(), conversations });
  } catch (err) {
    next(err);
  }
});

conversationRouter.post("/", async (req, res, next) => {
  try {
    const repo = getActiveRepository();
    const userId = req.authUser!.id;
    const title =
      typeof req.body?.title === "string" && req.body.title.trim()
        ? req.body.title.trim().slice(0, 120)
        : "New conversation";
    const mode = parseReasoningMode(req.body?.mode, "balanced");
    const conversation = await repo.createConversation({ userId, title, mode });
    res.status(201).json({ conversation });
  } catch (err) {
    next(err);
  }
});

conversationRouter.delete("/", async (req, res, next) => {
  try {
    const repo = getActiveRepository();
    const deletedCount = await repo.deleteAllConversations(req.authUser!.id);
    res.json({ deletedCount });
  } catch (err) {
    next(err);
  }
});

conversationRouter.get("/:id", async (req, res, next) => {
  try {
    const id = assertValidId(req.params.id, "conversationId");
    const repo = getActiveRepository();
    const conversation = await repo.getConversation(id);
    if (!conversation || conversation.userId !== req.authUser!.id) {
      throw new HttpError(404, "Conversation not found.", "NOT_FOUND");
    }
    res.json({ conversation });
  } catch (err) {
    next(err);
  }
});

conversationRouter.patch("/:id", async (req, res, next) => {
  try {
    const id = assertValidId(req.params.id, "conversationId");
    const repo = getActiveRepository();
    const existing = await repo.getConversation(id);
    if (!existing || existing.userId !== req.authUser!.id) {
      throw new HttpError(404, "Conversation not found.", "NOT_FOUND");
    }

    const patch: { title?: string; mode?: "fast" | "balanced" | "deep"; pinned?: boolean } = {};
    if (req.body?.title !== undefined) {
      patch.title = assertNonEmptyString(req.body.title, "Title", 120);
    }
    if (req.body?.mode !== undefined) {
      patch.mode = parseReasoningMode(req.body.mode);
    }
    if (typeof req.body?.pinned === "boolean") {
      patch.pinned = req.body.pinned;
    }

    const updated = await repo.updateConversation(id, patch);
    if (!updated) {
      throw new HttpError(404, "Conversation not found.", "NOT_FOUND");
    }
    res.json({ conversation: updated });
  } catch (err) {
    next(err);
  }
});

conversationRouter.delete("/:id", async (req, res, next) => {
  try {
    const id = assertValidId(req.params.id, "conversationId");
    const repo = getActiveRepository();
    const existing = await repo.getConversation(id);
    if (!existing || existing.userId !== req.authUser!.id) {
      throw new HttpError(404, "Conversation not found.", "NOT_FOUND");
    }
    const deleted = await repo.deleteConversation(id);
    if (!deleted) {
      throw new HttpError(404, "Conversation not found.", "NOT_FOUND");
    }
    res.json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
});

conversationRouter.delete("/:id/messages/:messageId", async (req, res, next) => {
  try {
    const id = assertValidId(req.params.id, "conversationId");
    const messageId = assertValidId(req.params.messageId, "messageId");
    const repo = getActiveRepository();
    const existing = await repo.getConversation(id);
    if (!existing || existing.userId !== req.authUser!.id) {
      throw new HttpError(404, "Conversation not found.", "NOT_FOUND");
    }
    const updated = await repo.deleteMessage(id, messageId);
    if (!updated) {
      throw new HttpError(404, "Message not found.", "NOT_FOUND");
    }
    res.json({ conversation: updated });
  } catch (err) {
    next(err);
  }
});

conversationRouter.post("/sync", async (req, res, next) => {
  try {
    const repo = getActiveRepository();
    const userId = req.authUser!.id;
    const rawList = Array.isArray(req.body?.conversations) ? req.body.conversations : [];
    let syncedCount = 0;

    for (const raw of rawList.slice(0, 40)) {
      if (!raw || typeof raw !== "object") continue;
      try {
        const id = assertValidId(raw.id, "conversationId");
        const existing = await repo.getConversation(id);
        if (existing && existing.userId && existing.userId !== userId) {
          continue;
        }
        const title =
          typeof raw.title === "string" && raw.title.trim()
            ? raw.title.trim().slice(0, 120)
            : "New conversation";
        const mode = parseReasoningMode(raw.mode, "balanced");
        const pinned = Boolean(raw.pinned);
        const createdAt = typeof raw.createdAt === "string" ? raw.createdAt : new Date().toISOString();
        const updatedAt = typeof raw.updatedAt === "string" ? raw.updatedAt : createdAt;

        const rawMessages: unknown[] = Array.isArray(raw.messages) ? raw.messages : [];
        const messages: ConversationDetail["messages"] = [];
        for (const m of rawMessages.slice(-80)) {
          if (!m || typeof m !== "object") continue;
          const obj = m as Record<string, unknown>;
          if (
            typeof obj.id !== "string" ||
            (obj.role !== "user" && obj.role !== "assistant") ||
            typeof obj.content !== "string"
          ) {
            continue;
          }
          messages.push({
            id: obj.id.slice(0, 80),
            conversationId: id,
            userId,
            role: obj.role,
            content: obj.content.slice(0, 20000),
            createdAt: typeof obj.createdAt === "string" ? obj.createdAt : updatedAt,
            mode: typeof obj.mode === "string" ? parseReasoningMode(obj.mode) : mode,
          });
        }

        if (!existing || existing.messages.length < messages.length) {
          const detail: ConversationDetail = {
            id,
            userId,
            title,
            mode,
            pinned,
            createdAt,
            updatedAt,
            messageCount: messages.length,
            lastMessagePreview:
              messages[messages.length - 1]?.content.replace(/\s+/g, " ").trim().slice(0, 110) || "",
            messages,
          };
          await repo.syncConversation(detail);
          syncedCount += 1;
        }
      } catch {
        // Skip invalid cached record
      }
    }

    const conversations = await repo.listConversations(undefined, userId);
    res.json({ syncedCount, conversations });
  } catch (err) {
    next(err);
  }
});
