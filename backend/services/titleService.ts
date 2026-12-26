import type { ReasoningMode } from "../types/chat.ts";

export type ResponseLanguage = "en" | "kn" | "hi";
export type AnswerLength = "short" | "detailed";

export function deriveConversationTitle(prompt: string): string {
  const cleaned = prompt
    .replace(/[`*_#>\[\]]+/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return "New conversation";

  const words = cleaned.split(" ").slice(0, 7).join(" ");
  if (words.length <= 52) {
    return words.charAt(0).toUpperCase() + words.slice(1);
  }
  const truncated = words.slice(0, 49).trimEnd();
  return `${truncated.charAt(0).toUpperCase() + truncated.slice(1)}...`;
}

export function buildSystemInstruction(
  mode: ReasoningMode,
  useKnowledge: boolean,
  language: ResponseLanguage = "en",
  answerLength: AnswerLength = "detailed",
): string {
  const modeGuidance =
    mode === "fast"
      ? "Prioritize clarity and responsiveness."
      : mode === "deep"
        ? "Reason carefully through nuances, trade-offs, edge cases, and practical steps."
        : "Balance clarity, accuracy, and readability.";

  const lengthGuidance =
    answerLength === "short"
      ? "Answer length preference: SHORT. Give a crisp, direct answer (typically 2–5 sentences or a few concise bullets). Avoid unnecessary filler."
      : "Answer length preference: DETAILED. Give a thorough, well-structured Markdown answer with headings, bullet points, examples, or fenced code blocks where helpful.";

  const languageGuidance =
    language === "kn"
      ? "IMPORTANT: Respond naturally and accurately in Kannada (ಕನ್ನಡ script). Keep code syntax and variable names in English inside fenced code blocks, while writing all explanations in clear Kannada."
      : language === "hi"
        ? "IMPORTANT: Respond naturally and accurately in Hindi (हिन्दी देवनागरी script). Keep code syntax and variable names in English inside fenced code blocks, while writing all explanations in clear Hindi."
        : "Respond clearly in English.";

  const ragGuidance = useKnowledge
    ? "When workspace knowledge references are supplied, ground your answer in them accurately and cite the reference title naturally."
    : "";

  return [
    "You are AIVO AI — an independent, calm, and helpful AI assistant whose tagline is 'Think Smarter. Explore Further.'",
    "Use clean Markdown formatting. Use fenced code blocks with language identifiers for code.",
    modeGuidance,
    lengthGuidance,
    languageGuidance,
    ragGuidance,
  ]
    .filter(Boolean)
    .join(" ");
}
