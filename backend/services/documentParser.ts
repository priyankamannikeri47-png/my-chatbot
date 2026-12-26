import path from "node:path";
import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";
import { HttpError } from "../middleware/errorHandler.ts";

export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB

export type SupportedDocExtension = "pdf" | "docx" | "txt";
export type SupportedImageMime = "image/jpeg" | "image/png" | "image/webp";

export interface ExtractedDocumentResult {
  fileName: string;
  fileType: SupportedDocExtension;
  sizeBytes: number;
  pageCount?: number;
  wordCount: number;
  charCount: number;
  extractedText: string;
  previewText: string;
}

export function sanitizeUploadFileName(rawName: string): string {
  const base = path.basename(rawName || "upload")
    .replace(/[\x00-\x1f\x7f<>:"/\\|?*]+/g, "_")
    .trim();
  return base.slice(0, 120) || "document";
}

function hasPdfSignature(buf: Buffer): boolean {
  if (buf.length < 5) return false;
  // Allow occasional leading BOM/whitespace before %PDF-
  const headerSlice = buf.subarray(0, 64).toString("latin1");
  return headerSlice.includes("%PDF-");
}

function hasZipSignature(buf: Buffer): boolean {
  if (buf.length < 4) return false;
  return buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 0x03 || buf[2] === 0x05);
}

function looksLikePlainText(buf: Buffer): boolean {
  // Reject binary payloads containing NUL bytes
  const sample = buf.subarray(0, Math.min(buf.length, 8192));
  for (let i = 0; i < sample.length; i++) {
    if (sample[i] === 0x00) return false;
  }
  return true;
}

export function detectImageMimeFromBytes(buf: Buffer): SupportedImageMime | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return "image/png";
  }
  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

export async function extractDocumentSafely(
  buffer: Buffer,
  originalName: string,
  mimeType: string,
): Promise<ExtractedDocumentResult> {
  if (!buffer || buffer.length === 0) {
    throw new HttpError(400, "The uploaded file is empty.", "EMPTY_FILE");
  }
  if (buffer.length > MAX_DOCUMENT_BYTES) {
    throw new HttpError(
      400,
      "Document exceeds the 10 MB size limit.",
      "FILE_TOO_LARGE",
    );
  }

  const fileName = sanitizeUploadFileName(originalName);
  const ext = path.extname(fileName).toLowerCase();

  let fileType: SupportedDocExtension;
  if (ext === ".pdf" || mimeType === "application/pdf") {
    fileType = "pdf";
  } else if (
    ext === ".docx" ||
    mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    fileType = "docx";
  } else if (ext === ".txt" || mimeType === "text/plain") {
    fileType = "txt";
  } else {
    throw new HttpError(
      400,
      "Unsupported document type. Please upload a PDF, DOCX, or TXT file.",
      "UNSUPPORTED_FILE_TYPE",
    );
  }

  let rawText = "";
  let pageCount: number | undefined;

  if (fileType === "pdf") {
    if (!hasPdfSignature(buffer)) {
      throw new HttpError(
        400,
        "The uploaded file does not appear to be a valid PDF document.",
        "INVALID_PDF",
      );
    }
    try {
      const uint8 = new Uint8Array(buffer);
      const pdf = await getDocumentProxy(uint8);
      pageCount = pdf.numPages;
      const result = await extractText(pdf, { mergePages: true });
      rawText = Array.isArray(result.text) ? result.text.join("\n\n") : String(result.text || "");
    } catch {
      throw new HttpError(
        400,
        "Could not extract text from this PDF. It may be corrupted or encrypted.",
        "PDF_PARSE_FAILED",
      );
    }
  } else if (fileType === "docx") {
    if (!hasZipSignature(buffer)) {
      throw new HttpError(
        400,
        "The uploaded file does not appear to be a valid DOCX document.",
        "INVALID_DOCX",
      );
    }
    try {
      const result = await mammoth.extractRawText({ buffer });
      rawText = result.value || "";
    } catch {
      throw new HttpError(
        400,
        "Could not read this DOCX file. Please verify it is not password-protected or corrupted.",
        "DOCX_PARSE_FAILED",
      );
    }
  } else {
    if (!looksLikePlainText(buffer)) {
      throw new HttpError(
        400,
        "The uploaded TXT file contains binary data and cannot be processed as plain text.",
        "INVALID_TXT",
      );
    }
    rawText = buffer.toString("utf-8");
  }

  const normalized = rawText
    .replace(/\u0000/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (!normalized) {
    throw new HttpError(
      400,
      "No readable text was found inside this document. If this is a scanned PDF, try uploading a page screenshot in Image Understanding.",
      "NO_TEXT_FOUND",
    );
  }

  const cappedText = normalized.slice(0, 60000);
  const words = cappedText.split(/\s+/).filter(Boolean).length;

  return {
    fileName,
    fileType,
    sizeBytes: buffer.length,
    pageCount,
    wordCount: words,
    charCount: cappedText.length,
    extractedText: cappedText,
    previewText: cappedText.slice(0, 1800),
  };
}

export function validateImageBuffer(
  buffer: Buffer,
  originalName: string,
): { fileName: string; mimeType: SupportedImageMime; base64Data: string; sizeBytes: number } {
  if (!buffer || buffer.length === 0) {
    throw new HttpError(400, "The uploaded image is empty.", "EMPTY_FILE");
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new HttpError(400, "Image exceeds the 8 MB size limit.", "FILE_TOO_LARGE");
  }

  const detectedMime = detectImageMimeFromBytes(buffer);
  if (!detectedMime) {
    throw new HttpError(
      400,
      "Unsupported or invalid image format. Please upload a JPG, JPEG, PNG, or WEBP image.",
      "UNSUPPORTED_IMAGE_TYPE",
    );
  }

  return {
    fileName: sanitizeUploadFileName(originalName),
    mimeType: detectedMime,
    base64Data: buffer.toString("base64"),
    sizeBytes: buffer.length,
  };
}
