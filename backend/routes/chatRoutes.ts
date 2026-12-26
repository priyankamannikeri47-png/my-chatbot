import { Router } from "express";
import { mapUpstreamErrorMessage } from "../middleware/errorHandler.ts";
import { requireAuth } from "../middleware/requireAuth.ts";
import {
  assertNonEmptyString,
  assertOptionalId,
  parseReasoningMode,
  sanitizeHistoryFallback,
} from "../middleware/validateRequest.ts";
import { streamChatTurn } from "../services/chatService.ts";
import type { AnswerLength, ResponseLanguage } from "../services/titleService.ts";

export const chatRouter = Router();
chatRouter.use(requireAuth);

function parseLanguage(value: unknown): ResponseLanguage {
  if (value === "kn" || value === "hi" || value === "en") return value;
  return "en";
}

function parseAnswerLength(value: unknown): AnswerLength {
  if (value === "short" || value === "detailed") return value;
  return "detailed";
}

chatRouter.post("/stream", async (req, res) => {
  let validatedPrompt: string;
  let conversationId: string | undefined;
  let replaceFromMessageId: string | undefined;
  const mode = parseReasoningMode(req.body?.mode, "balanced");
  const language = parseLanguage(req.body?.language);
  const answerLength = parseAnswerLength(req.body?.answerLength);
  const useKnowledge = Boolean(req.body?.useKnowledge ?? true);
  const skipUserAppend = Boolean(req.body?.skipUserAppend ?? false);
  const preferredProvider =
    req.body?.provider === "openai" || req.body?.provider === "gemini"
      ? req.body.provider
      : undefined;
  const historyFallback = sanitizeHistoryFallback(req.body?.history);

  try {
    validatedPrompt = assertNonEmptyString(req.body?.prompt, "Message", 16000);
    conversationId = assertOptionalId(req.body?.conversationId, "conversationId");
    replaceFromMessageId = assertOptionalId(
      req.body?.replaceFromMessageId,
      "replaceFromMessageId",
    );
  } catch (err) {
    const mapped = mapUpstreamErrorMessage(err);
    res.status(mapped.status).json({ error: mapped.message, code: mapped.code });
    return;
  }

  const abortController = new AbortController();
  const handleClose = () => {
    if (!res.writableEnded) {
      abortController.abort();
    }
  };
  req.on("close", handleClose);

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();

  const sendEvent = (event: string, data: unknown) => {
    if (res.writableEnded || res.destroyed) return;
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  try {
    for await (const event of streamChatTurn({
      userId: req.authUser!.id,
      conversationId,
      prompt: validatedPrompt,
      mode,
      language,
      answerLength,
      useKnowledge,
      replaceFromMessageId,
      skipUserAppend,
      preferredProvider,
      historyFallback,
      signal: abortController.signal,
    })) {
      if (event.type === "meta") {
        sendEvent("meta", event);
      } else if (event.type === "citations") {
        sendEvent("citations", event);
      } else if (event.type === "delta") {
        sendEvent("delta", { text: event.text });
      } else if (event.type === "done") {
        sendEvent("done", event);
      }
    }
  } catch (error) {
    const mapped = mapUpstreamErrorMessage(error);
    sendEvent("error", { error: mapped.message, code: mapped.code });
  } finally {
    req.off("close", handleClose);
    if (!res.writableEnded) {
      res.end();
    }
  }
});
