import { Router, type NextFunction, type Request, type Response } from "express";
import multer from "multer";
import { GoogleGenAI } from "@google/genai";
import { env } from "../config/env.ts";
import { HttpError, mapUpstreamErrorMessage } from "../middleware/errorHandler.ts";
import { requireAuth } from "../middleware/requireAuth.ts";
import { assertNonEmptyString, sanitizeHistoryFallback } from "../middleware/validateRequest.ts";
import {
  extractDocumentSafely,
  MAX_DOCUMENT_BYTES,
  MAX_IMAGE_BYTES,
  validateImageBuffer,
} from "../services/documentParser.ts";
import { runTextAnalysis, runVisionAnalysis } from "../services/aiToolsService.ts";
import { databaseService } from "../services/databaseService.ts";
import { ragService } from "../services/ragService.ts";

export const toolsRouter = Router();

const ALLOWED_IMAGE_MIMES = new Set(["image/png", "image/jpeg", "image/webp"]);
const ALLOWED_ASPECT_RATIOS = new Set(["1:1", "16:9", "4:3", "3:4", "9:16"]);

const documentUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_DOCUMENT_BYTES, files: 1 },
});

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
});

function runMulter(
  middleware: (req: Request, res: Response, cb: (err?: unknown) => void) => void,
) {
  return (req: Request, res: Response, next: NextFunction) => {
    middleware(req, res, (err: unknown) => {
      if (!err) {
        next();
        return;
      }
      if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
          next(
            new HttpError(
              400,
              "Uploaded file exceeds the maximum allowed file size.",
              "FILE_TOO_LARGE",
            ),
          );
          return;
        }
        next(new HttpError(400, err.message || "File upload failed.", "UPLOAD_ERROR"));
        return;
      }
      next(err);
    });
  };
}

function hasValidGeminiKey(): boolean {
  return env.geminiApiKey.length > 0 && env.geminiApiKey !== "MY_GEMINI_API_KEY";
}

function hasValidOpenAIKey(): boolean {
  return env.openaiApiKey.length > 0 && env.openaiApiKey !== "MY_OPENAI_API_KEY";
}

function createGeminiClient(): GoogleGenAI {
  if (!hasValidGeminiKey()) {
    throw new HttpError(
      503,
      "GEMINI_API_KEY is not configured. Please verify your API key in Settings > Secrets.",
      "MISSING_API_KEY",
    );
  }
  return new GoogleGenAI({
    apiKey: env.geminiApiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

// 0. Live Tool & External Service Readiness Status (never exposes secrets)
toolsRouter.get("/status", (_req, res) => {
  const openaiConfigured = hasValidOpenAIKey();
  const geminiConfigured = hasValidGeminiKey();
  const activeTextProvider =
    openaiConfigured || env.llmProvider === "openai"
      ? openaiConfigured
        ? "openai"
        : "none"
      : geminiConfigured
        ? "gemini"
        : "none";

  const textReady = activeTextProvider !== "none";

  res.json({
    textAi: {
      ready: textReady,
      activeProvider: activeTextProvider,
      openaiConfigured,
      geminiConfigured,
      model: activeTextProvider === "openai" ? env.openaiModel : env.geminiModel,
      missingEnv: textReady
        ? []
        : env.llmProvider === "openai"
          ? ["OPENAI_API_KEY"]
          : ["GEMINI_API_KEY (or OPENAI_API_KEY)"],
      note: textReady
        ? `Powered by ${activeTextProvider === "openai" ? `OpenAI (${env.openaiModel})` : `Gemini (${env.geminiModel})`}.`
        : "No text AI key configured. Add OPENAI_API_KEY or GEMINI_API_KEY in Settings > Secrets.",
    },
    webSearch: {
      ready: geminiConfigured,
      serviceName: "Google Search Grounding (Gemini)",
      missingEnv: geminiConfigured ? [] : ["GEMINI_API_KEY"],
      note: geminiConfigured
        ? "Live Google Search grounding is configured and ready."
        : "Live Web Search requires GEMINI_API_KEY in Settings > Secrets.",
    },
    imageGeneration: {
      ready: geminiConfigured,
      requiresPaidKey: true,
      serviceName: "Gemini Image Studio (gemini-3.1-flash-lite-image)",
      missingEnv: geminiConfigured ? [] : ["GEMINI_API_KEY (billing-enabled)"],
      note: geminiConfigured
        ? "Requires a billing-enabled GEMINI_API_KEY in Settings > Secrets to render studio images."
        : "Image generation requires a billing-enabled GEMINI_API_KEY in Settings > Secrets.",
    },
    documentParser: {
      ready: textReady,
      supportedFormats: ["PDF", "DOCX", "TXT"],
      maxFileSizeMb: 10,
      note: textReady
        ? "In-memory PDF, DOCX, and TXT parser with AI analysis is ready."
        : "File text extraction works locally, while AI summaries require OPENAI_API_KEY or GEMINI_API_KEY in Settings > Secrets.",
    },
  });
});

toolsRouter.use(requireAuth);

// 1. AI Writing Assistant
toolsRouter.post("/write", async (req, res, next) => {
  try {
    const topic = assertNonEmptyString(req.body?.topic, "Writing brief or topic", 8000);
    const format =
      typeof req.body?.format === "string" && req.body.format.trim()
        ? req.body.format.trim().slice(0, 60)
        : "Article";
    const tone =
      typeof req.body?.tone === "string" && req.body.tone.trim()
        ? req.body.tone.trim().slice(0, 60)
        : "Professional";
    const length =
      typeof req.body?.length === "string" && req.body.length.trim()
        ? req.body.length.trim().slice(0, 40)
        : "Medium";
    const audience =
      typeof req.body?.audience === "string" && req.body.audience.trim()
        ? req.body.audience.trim().slice(0, 120)
        : "";
    const language =
      typeof req.body?.language === "string" && req.body.language.trim()
        ? req.body.language.trim().slice(0, 40)
        : "English";
    const regenerateNonce =
      typeof req.body?.variation === "number" && req.body.variation > 0
        ? ` Provide a fresh alternative phrasing and structure (variation #${req.body.variation}).`
        : "";

    const lengthGuide =
      length === "Short"
        ? "Keep it tight and concise (~120–220 words)."
        : length === "Long"
          ? "Write a thorough, well-developed piece (~550–850 words)."
          : "Aim for a well-paced, balanced length (~280–450 words).";

    const aiResult = await runTextAnalysis({
      systemInstruction: `You are AIVO AI Writing Assistant. Craft polished, publication-ready ${format} content in ${language} with a ${tone} tone. Use clean Markdown formatting where helpful (clear headings, natural paragraphs, no filler preamble like "Here is your draft"). ${lengthGuide}${regenerateNonce}`,
      userPrompt: [
        `Format: ${format}`,
        `Tone: ${tone}`,
        `Language: ${language}`,
        audience ? `Target audience: ${audience}` : "",
        `Brief / Topic:\n${topic}`,
      ]
        .filter(Boolean)
        .join("\n"),
      maxTokens: 2000,
    });

    const resultText = aiResult.text || "No writing draft was generated.";
    res.json({
      result: resultText,
      wordCount: countWords(resultText),
      provider: aiResult.provider,
    });
  } catch (err) {
    next(err);
  }
});

// 2. AI Coding Assistant
toolsRouter.post("/code", async (req, res, next) => {
  try {
    const prompt = assertNonEmptyString(req.body?.prompt, "Coding request", 10000);
    const task =
      typeof req.body?.task === "string" && req.body.task.trim()
        ? req.body.task.trim().slice(0, 40)
        : "Write";
    const language =
      typeof req.body?.language === "string" && req.body.language.trim()
        ? req.body.language.trim().slice(0, 40)
        : "TypeScript";
    const codeContext =
      typeof req.body?.codeContext === "string" && req.body.codeContext.trim()
        ? req.body.codeContext.trim().slice(0, 12000)
        : "";
    const detailLevel =
      req.body?.detailLevel === "concise" ? "concise" : "detailed";
    const regenerateNonce =
      typeof req.body?.variation === "number" && req.body.variation > 0
        ? ` Provide an alternative clean implementation approach (variation #${req.body.variation}).`
        : "";

    const detailRule =
      detailLevel === "concise"
        ? "Keep explanation brief and lead directly with copy-ready fenced code blocks."
        : "Include copy-ready fenced code blocks, key design decisions, edge cases, and complexity/usage notes.";

    const aiResult = await runTextAnalysis({
      systemInstruction: `You are AIVO AI Coding Assistant, a senior software engineer. Help with ${task} tasks in ${language}. Always wrap code in proper Markdown fenced code blocks with language tags (e.g. \`\`\`typescript). Never invent fake APIs or skip error handling. ${detailRule}${regenerateNonce}`,
      userPrompt: [
        `Task: ${task}`,
        `Language / Stack: ${language}`,
        `Request:\n${prompt}`,
        codeContext ? `Existing Code / Error Context:\n\`\`\`\n${codeContext}\n\`\`\`` : "",
      ]
        .filter(Boolean)
        .join("\n\n"),
      maxTokens: 2200,
    });

    res.json({
      result: aiResult.text || "No code output was generated.",
      provider: aiResult.provider,
    });
  } catch (err) {
    next(err);
  }
});

// 3. AI Summarizer
toolsRouter.post("/summarize", async (req, res, next) => {
  try {
    const text = assertNonEmptyString(req.body?.text, "Source text to summarize", 30000);
    const format =
      typeof req.body?.format === "string" && req.body.format.trim()
        ? req.body.format.trim().slice(0, 60)
        : "Bullet Points";
    const length =
      typeof req.body?.length === "string" && req.body.length.trim()
        ? req.body.length.trim().slice(0, 40)
        : "Balanced";
    const language =
      typeof req.body?.language === "string" && req.body.language.trim()
        ? req.body.language.trim().slice(0, 40)
        : "Same as source";
    const focus =
      typeof req.body?.focus === "string" && req.body.focus.trim()
        ? req.body.focus.trim().slice(0, 200)
        : "";
    const regenerateNonce =
      typeof req.body?.variation === "number" && req.body.variation > 0
        ? ` Re-organize with fresh phrasing while keeping strict accuracy (variation #${req.body.variation}).`
        : "";

    const lengthRule =
      length === "Brief"
        ? "Be ultra-concise (3–5 short bullets or ~60–100 words)."
        : length === "Comprehensive"
          ? "Cover all major sections, metrics, and nuances thoroughly while staying tighter than the original."
          : "Capture the core thesis, supporting points, and key takeaways cleanly (~150–250 words).";

    const aiResult = await runTextAnalysis({
      systemInstruction: `You are AIVO AI Summarizer. Distill the provided text accurately in "${format}" format using clean Markdown. Never invent facts outside the source text. Output language: ${language}. ${lengthRule}${regenerateNonce}`,
      userPrompt: [
        focus ? `Focus specifically on: ${focus}` : "",
        `Source text:\n${text}`,
      ]
        .filter(Boolean)
        .join("\n\n"),
      maxTokens: 1600,
    });

    const summaryText = aiResult.text || "No summary was generated.";
    const originalWords = countWords(text);
    const summaryWords = countWords(summaryText);
    const reductionPercent =
      originalWords > 0
        ? Math.max(0, Math.round(((originalWords - summaryWords) / originalWords) * 100))
        : 0;

    res.json({
      summary: summaryText,
      originalWords,
      summaryWords,
      reductionPercent,
      provider: aiResult.provider,
    });
  } catch (err) {
    next(err);
  }
});

// 4. AI Study Assistant
toolsRouter.post("/study", async (req, res, next) => {
  try {
    const topic = assertNonEmptyString(req.body?.topic, "Topic, question, or study notes", 12000);
    const mode =
      typeof req.body?.mode === "string" && req.body.mode.trim()
        ? req.body.mode.trim().slice(0, 60)
        : "Explain Concept";
    const level =
      typeof req.body?.level === "string" && req.body.level.trim()
        ? req.body.level.trim().slice(0, 60)
        : "Undergraduate";
    const language =
      typeof req.body?.language === "string" && req.body.language.trim()
        ? req.body.language.trim().slice(0, 40)
        : "English";
    const itemCount =
      typeof req.body?.itemCount === "number" && req.body.itemCount >= 3 && req.body.itemCount <= 12
        ? Math.round(req.body.itemCount)
        : 5;
    const regenerateNonce =
      typeof req.body?.variation === "number" && req.body.variation > 0
        ? ` Create a fresh set of examples/questions different from previous ones (variation #${req.body.variation}).`
        : "";

    let modeInstruction = "Explain the concept clearly with intuition, a concrete analogy, core mechanics, and common misconceptions.";
    if (mode === "Study Notes") {
      modeInstruction = "Organize structured revision notes with definitions, formulas/key rules, comparison bullets, and a quick memory recap.";
    } else if (mode === "Flashcards (Q&A)") {
      modeInstruction = `Generate ${itemCount} high-yield study flashcards formatted cleanly as numbered **Front (Question)** and **Back (Concise Answer)** pairs.`;
    } else if (mode === "Practice Quiz") {
      modeInstruction = `Generate a ${itemCount}-question practice quiz (mix of multiple-choice and short-answer) followed by a clearly separated **Answer Key & Explanations** section at the bottom.`;
    } else if (mode === "Step-by-Step Solver") {
      modeInstruction = "Walk through the solution step-by-step, stating each rule or reasoning step clearly before giving the final verified answer.";
    }

    const aiResult = await runTextAnalysis({
      systemInstruction: `You are AIVO AI Study Assistant, an encouraging and rigorous tutor. Tailor explanations for a "${level}" learner in ${language} using clean Markdown formatting. ${modeInstruction}${regenerateNonce}`,
      userPrompt: `Study Mode: ${mode}\nLearner Level: ${level}\n\nTopic / Material:\n${topic}`,
      maxTokens: 2000,
    });

    res.json({
      result: aiResult.text || "No study guide was generated.",
      provider: aiResult.provider,
    });
  } catch (err) {
    next(err);
  }
});

// 5. Live Web Search with Google Search Grounding
toolsRouter.post("/search", async (req, res, next) => {
  try {
    const query = assertNonEmptyString(req.body?.query, "Search query", 1000);
    const format =
      typeof req.body?.format === "string" && req.body.format.trim()
        ? req.body.format.trim().slice(0, 60)
        : "Direct Synthesis";
    const ai = createGeminiClient();

    const formatGuide =
      format === "Research Briefing"
        ? "Structure the output as an Executive Briefing with Key Findings, Context, and Practical Implications."
        : format === "Comparison & Pros/Cons"
          ? "Organize the answer around a clear side-by-side comparison, pros/cons, and when to choose each option."
          : "Synthesize accurate, up-to-date answers clearly in Markdown with concise bullet points and direct takeaways.";

    const interaction = await ai.interactions.create({
      model: env.geminiModel,
      input: query,
      system_instruction: `You are AIVO AI Web Search. ${formatGuide} Always ground claims in the live search results.`,
      tools: [{ type: "google_search" }],
      store: false,
    });

    const seen = new Set<string>();
    const sources: Array<{ url: string; title: string }> = [];

    for (const step of interaction.steps ?? []) {
      if (step.type === "model_output") {
        for (const block of step.content ?? []) {
          if (block.type === "text") {
            for (const ann of block.annotations ?? []) {
              if (ann.type === "url_citation" && ann.url && !seen.has(ann.url)) {
                try {
                  const parsed = new URL(ann.url);
                  if (parsed.protocol === "https:" || parsed.protocol === "http:") {
                    seen.add(ann.url);
                    sources.push({
                      url: ann.url,
                      title: ann.title?.trim() || parsed.hostname.replace(/^www\./, ""),
                    });
                  }
                } catch {
                  // Ignore malformed URLs
                }
              }
            }
          }
        }
      }
    }

    res.json({
      answer: interaction.output_text || "No search synthesis was returned.",
      sources,
    });
  } catch (err) {
    next(err);
  }
});

// 2A. Multipart Document Upload (PDF, DOCX, TXT) + optional immediate summary
toolsRouter.post(
  "/document/upload",
  runMulter(documentUpload.single("file")),
  async (req, res, next) => {
    try {
      if (!req.file) {
        throw new HttpError(400, "Please attach a PDF, DOCX, or TXT file.", "MISSING_FILE");
      }

      const extracted = await extractDocumentSafely(
        req.file.buffer,
        req.file.originalname,
        req.file.mimetype,
      );

      const autoAnalyze = req.body?.autoAnalyze === "true" || req.body?.autoAnalyze === true;
      const customTask =
        typeof req.body?.task === "string" && req.body.task.trim()
          ? req.body.task.trim().slice(0, 2000)
          : "Provide a clear executive summary, key takeaways, important facts or figures, and recommended next actions.";

      let analysis = "";
      let provider = "";

      if (autoAnalyze) {
        const aiResult = await runTextAnalysis({
          systemInstruction:
            "You are AIVO AI Document Analyst. Provide well-structured Markdown with clear headings, concise bullet points, exact figures when present, and zero fabricated claims.",
          userPrompt: `Document (${extracted.fileName}, ${extracted.fileType.toUpperCase()}):\n\n${extracted.extractedText}\n\nTask: ${customTask}`,
        });
        analysis = aiResult.text || "No summary was generated.";
        provider = aiResult.provider;
      }

      const userId = req.authUser!.id;
      const prefs = await databaseService.getUserPreferences(userId);
      const shouldIndex = prefs ? prefs.indexUploadedDocuments !== false : true;

      const now = new Date().toISOString();
      const docId = `udoc_${Date.now()}`;
      const indexed = shouldIndex
        ? await ragService.indexDocument({
            id: docId,
            userId,
            title: extracted.fileName,
            category: "Uploaded Document",
            content: extracted.extractedText,
            createdAt: now,
            updatedAt: now,
            chunkCount: 0,
          })
        : { chunkCount: 0, vectorBackend: "memory" as const, embeddingModel: undefined };

      const metadata = await databaseService.recordUploadedDocument({
        userId,
        fileName: extracted.fileName,
        fileType: extracted.fileType,
        mimeType: req.file.mimetype || "application/octet-stream",
        sizeBytes: extracted.sizeBytes,
        pageCount: extracted.pageCount,
        wordCount: extracted.wordCount,
        charCount: extracted.charCount,
        buffer: req.file.buffer,
        pineconeIndexed: shouldIndex && indexed.vectorBackend === "pinecone",
        chunkCount: indexed.chunkCount,
        embeddingModel: indexed.embeddingModel,
      });

      res.json({
        document: extracted,
        metadata,
        analysis,
        provider,
      });
    } catch (err) {
      next(err);
    }
  },
);

// 2B. Ask Questions or Run Custom Analysis on Document Text
toolsRouter.post("/document", async (req, res, next) => {
  try {
    const content = assertNonEmptyString(req.body?.content, "Document content", 60000);
    const task = assertNonEmptyString(
      typeof req.body?.task === "string" && req.body.task.trim()
        ? req.body.task
        : "Provide a clear executive summary, key takeaways, and recommended next actions.",
      "Question or task",
      2000,
    );
    const fileName =
      typeof req.body?.fileName === "string" && req.body.fileName.trim()
        ? req.body.fileName.trim().slice(0, 120)
        : "Document";
    const history = sanitizeHistoryFallback(req.body?.history);

    const historyContext =
      history.length > 0
        ? `\n\nPrevious Q&A about this document:\n${history
            .slice(-6)
            .map((h) => `${h.role === "user" ? "User" : "AIVO AI"}: ${h.content}`)
            .join("\n")}\n`
        : "";

    const aiResult = await runTextAnalysis({
      systemInstruction:
        "You are AIVO AI Document Analyst. Answer solely based on the supplied document whenever factual claims are requested, organize responses in clean Markdown, and state clearly if something is not mentioned in the document.",
      userPrompt: `Document (${fileName}):\n\n${content}${historyContext}\n\nUser request: ${task}`,
    });

    res.json({
      analysis: aiResult.text || "No analysis was generated.",
      provider: aiResult.provider,
    });
  } catch (err) {
    next(err);
  }
});

// 3A. Multipart Image Upload (JPG, JPEG, PNG, WEBP) + AI Image Understanding
toolsRouter.post(
  "/vision/upload",
  runMulter(imageUpload.single("file")),
  async (req, res, next) => {
    try {
      if (!req.file) {
        throw new HttpError(
          400,
          "Please attach a JPG, JPEG, PNG, or WEBP image.",
          "MISSING_FILE",
        );
      }

      const validated = validateImageBuffer(req.file.buffer, req.file.originalname);
      const prompt = assertNonEmptyString(
        typeof req.body?.prompt === "string" && req.body.prompt.trim()
          ? req.body.prompt
          : "Describe this image clearly, including key objects, visible text, layout, and useful insights.",
        "Prompt",
        2000,
      );

      const aiResult = await runVisionAnalysis({
        systemInstruction:
          "You are AIVO AI Vision. Analyze the attached image accurately in clean Markdown. Be specific about visual details, charts, text, and actionable observations.",
        prompt,
        mimeType: validated.mimeType,
        base64Data: validated.base64Data,
      });

      res.json({
        file: {
          fileName: validated.fileName,
          mimeType: validated.mimeType,
          sizeBytes: validated.sizeBytes,
          imageDataUrl: `data:${validated.mimeType};base64,${validated.base64Data}`,
        },
        analysis: aiResult.text || "Unable to extract visual analysis.",
        provider: aiResult.provider,
      });
    } catch (err) {
      next(err);
    }
  },
);

// 3B. Follow-up / JSON Image Understanding
toolsRouter.post("/vision", async (req, res, next) => {
  try {
    const prompt = assertNonEmptyString(
      typeof req.body?.prompt === "string" && req.body.prompt.trim()
        ? req.body.prompt
        : "Describe this image clearly, including key objects, visible text, layout, and useful insights.",
      "Prompt",
      2000,
    );
    const mimeType = typeof req.body?.mimeType === "string" ? req.body.mimeType.trim() : "";
    const base64Data = typeof req.body?.imageBase64 === "string" ? req.body.imageBase64.trim() : "";
    const history = sanitizeHistoryFallback(req.body?.history);

    if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
      throw new HttpError(400, "Please upload a JPG, JPEG, PNG, or WEBP image.", "INVALID_MIME");
    }
    if (!base64Data || base64Data.length > 11_000_000) {
      throw new HttpError(400, "Image payload is missing or exceeds 8 MB.", "INVALID_IMAGE");
    }

    const cleanBase64 = base64Data.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "");
    const rawBuffer = Buffer.from(cleanBase64, "base64");
    const validated = validateImageBuffer(rawBuffer, "image");

    const aiResult = await runVisionAnalysis({
      systemInstruction:
        "You are AIVO AI Vision. Analyze the attached image accurately in clean Markdown. Be specific about visual details, charts, text, and actionable observations.",
      prompt,
      mimeType: validated.mimeType,
      base64Data: validated.base64Data,
      history,
    });

    res.json({
      analysis: aiResult.text || "Unable to extract visual analysis.",
      provider: aiResult.provider,
    });
  } catch (err) {
    next(err);
  }
});

// 4. Translation Assistant
toolsRouter.post("/translate", async (req, res, next) => {
  try {
    const text = assertNonEmptyString(req.body?.text, "Source text", 8000);
    const sourceLang = assertNonEmptyString(
      typeof req.body?.sourceLang === "string" ? req.body.sourceLang : "Auto-detect",
      "Source language",
      60,
    );
    const targetLang = assertNonEmptyString(req.body?.targetLang, "Target language", 60);
    const tone =
      typeof req.body?.tone === "string" && req.body.tone.trim()
        ? req.body.tone.trim().slice(0, 40)
        : "Natural";
    const regenerateNonce =
      typeof req.body?.variation === "number" && req.body.variation > 0
        ? ` Provide an alternative natural phrasing (variation #${req.body.variation}).`
        : "";

    const aiResult = await runTextAnalysis({
      systemInstruction:
        `You are AIVO AI Translator. Deliver idiomatic, accurate translations preserving meaning, tone, punctuation, and line breaks. Output only the translation without preamble.${regenerateNonce}`,
      userPrompt: `Translate the following text from ${sourceLang} into ${targetLang} with a ${tone} tone. Return only the translated text with preserved formatting and line breaks.\n\n${text}`,
    });

    res.json({
      translation: aiResult.text,
      provider: aiResult.provider,
    });
  } catch (err) {
    next(err);
  }
});

// 5. AI Image Generation
toolsRouter.post("/generate-image", async (req, res) => {
  try {
    const prompt = assertNonEmptyString(req.body?.prompt, "Image prompt", 1200);
    const aspectRatio =
      typeof req.body?.aspectRatio === "string" && ALLOWED_ASPECT_RATIOS.has(req.body.aspectRatio)
        ? req.body.aspectRatio
        : "1:1";
    const style =
      typeof req.body?.style === "string" && req.body.style.trim()
        ? req.body.style.trim().slice(0, 60)
        : "";
    const lighting =
      typeof req.body?.lighting === "string" && req.body.lighting.trim()
        ? req.body.lighting.trim().slice(0, 60)
        : "";

    const modifiers = [
      style ? `Visual style: ${style}` : "",
      lighting ? `Lighting & mood: ${lighting}` : "",
    ]
      .filter(Boolean)
      .join(". ");

    const fullPrompt = modifiers ? `${prompt}. ${modifiers}.` : prompt;
    const ai = createGeminiClient();

    const interaction = await ai.interactions.create({
      model: "gemini-3.1-flash-lite-image",
      input: fullPrompt,
      response_format: {
        type: "image",
        aspect_ratio: aspectRatio as "1:1" | "16:9" | "4:3" | "3:4" | "9:16",
      },
      store: false,
    });

    const image = interaction.output_image;
    if (!image?.data) {
      res.status(502).json({
        error: "No image was returned by the image model. Try adjusting your prompt.",
      });
      return;
    }

    const mimeType = image.mime_type || "image/png";
    res.json({
      imageUrl: `data:${mimeType};base64,${image.data}`,
      mimeType,
      aspectRatio,
      prompt,
    });
  } catch (err) {
    const mapped = mapUpstreamErrorMessage(err);
    if (mapped.status === 429 || mapped.code === "RESOURCE_EXHAUSTED") {
      res.status(429).json({
        code: "PAID_KEY_REQUIRED",
        error:
          "Image generation requires a billing-enabled Gemini API key. Select a paid key in Settings > Secrets to enable live image creation.",
      });
      return;
    }
    res.status(mapped.status).json({ error: mapped.message, code: mapped.code });
  }
});
