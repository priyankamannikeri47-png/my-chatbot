import type { ReasoningMode } from "../types/chat.ts";
import { HttpError } from "./errorHandler.ts";

const VALID_ID_PATTERN = /^[a-zA-Z0-9_-]{3,80}$/;
const VALID_MODES = new Set<ReasoningMode>(["fast", "balanced", "deep"]);

export function assertValidId(value: unknown, fieldName = "id"): string {
  if (typeof value !== "string" || !VALID_ID_PATTERN.test(value.trim())) {
    throw new HttpError(400, `Invalid ${fieldName}.`, "INVALID_ID");
  }
  return value.trim();
}

export function assertOptionalId(value: unknown, fieldName = "id"): string | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  return assertValidId(value, fieldName);
}

export function parseReasoningMode(value: unknown, fallback: ReasoningMode = "balanced"): ReasoningMode {
  if (typeof value === "string" && VALID_MODES.has(value as ReasoningMode)) {
    return value as ReasoningMode;
  }
  return fallback;
}

export function assertNonEmptyString(
  value: unknown,
  fieldName: string,
  maxLength = 12000,
): string {
  if (typeof value !== "string") {
    throw new HttpError(400, `${fieldName} must be text.`, "INVALID_INPUT");
  }
  const trimmed = value.trim();
  if (!trimmed) {
    throw new HttpError(400, `${fieldName} cannot be empty.`, "EMPTY_INPUT");
  }
  if (trimmed.length > maxLength) {
    throw new HttpError(
      400,
      `${fieldName} exceeds the maximum length of ${maxLength} characters.`,
      "INPUT_TOO_LONG",
    );
  }
  return trimmed;
}

export function sanitizeHistoryFallback(
  value: unknown,
): Array<{ role: "user" | "assistant"; content: string }> {
  if (!Array.isArray(value)) return [];
  const safe: Array<{ role: "user" | "assistant"; content: string }> = [];
  for (const item of value.slice(-16)) {
    if (
      item &&
      typeof item === "object" &&
      ("role" in item && (item.role === "user" || item.role === "assistant")) &&
      ("content" in item && typeof item.content === "string")
    ) {
      const content = item.content.trim().slice(0, 8000);
      if (content) {
        safe.push({ role: item.role, content });
      }
    }
  }
  return safe;
}
