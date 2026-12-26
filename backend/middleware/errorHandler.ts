import type { NextFunction, Request, Response } from "express";

export class HttpError extends Error {
  statusCode: number;
  code?: string;

  constructor(statusCode: number, message: string, code?: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function mapUpstreamErrorMessage(error: unknown): { status: number; message: string; code?: string } {
  if (error instanceof HttpError) {
    return { status: error.statusCode, message: error.message, code: error.code };
  }

  const errObj = error as { status?: number; code?: string; message?: string } | null;
  const status = typeof errObj?.status === "number" ? errObj.status : 500;
  const rawMessage = typeof errObj?.message === "string" ? errObj.message : "An unexpected server error occurred.";

  if (status === 400 && /API_KEY_INVALID|API key not valid/i.test(rawMessage)) {
    return {
      status: 400,
      code: "API_KEY_INVALID",
      message: "The Gemini API key appears invalid. Please check your key in Settings > Secrets.",
    };
  }
  if (status === 403 || /PERMISSION_DENIED/i.test(rawMessage)) {
    return {
      status: 403,
      code: "PERMISSION_DENIED",
      message: "Permission denied when reaching the AI provider. Please verify your API key in Settings > Secrets.",
    };
  }
  if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(rawMessage)) {
    return {
      status: 429,
      code: "RESOURCE_EXHAUSTED",
      message: "Rate limit or quota reached. Please pause briefly and try again.",
    };
  }
  if (/GEMINI_API_KEY is not configured/i.test(rawMessage)) {
    return {
      status: 503,
      code: "MISSING_API_KEY",
      message: rawMessage,
    };
  }

  return {
    status: status >= 400 && status < 600 ? status : 500,
    code: errObj?.code,
    message: status >= 500 ? "Unable to complete the AI request right now. Please try again." : rawMessage,
  };
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const mapped = mapUpstreamErrorMessage(err);
  if (res.headersSent) {
    res.end();
    return;
  }
  res.status(mapped.status).json({
    error: mapped.message,
    ...(mapped.code ? { code: mapped.code } : {}),
  });
}
