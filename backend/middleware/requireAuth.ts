import type { NextFunction, Request, Response } from "express";
import { getActiveRepository } from "../adapters/database/index.ts";
import { verifySessionToken } from "../services/authService.ts";
import { HttpError } from "./errorHandler.ts";

export interface AuthenticatedUserContext {
  id: string;
  email: string;
  jti: string;
  exp: number;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedUserContext;
    }
  }
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (typeof header !== "string") return null;
  if (!header.startsWith("Bearer ")) return null;
  const token = header.slice(7).trim();
  return token || null;
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw new HttpError(401, "Authentication required. Please sign in.", "AUTH_REQUIRED");
    }

    const payload = verifySessionToken(token);
    if (!payload) {
      throw new HttpError(401, "Your session has expired. Please sign in again.", "SESSION_EXPIRED");
    }

    const repo = getActiveRepository();
    const account = await repo.getUserAccount(payload.sub);
    if (!account || account.status !== "active") {
      throw new HttpError(401, "Account not found or inactive. Please sign in again.", "AUTH_REQUIRED");
    }

    req.authUser = {
      id: account.id,
      email: account.email,
      jti: payload.jti,
      exp: payload.exp,
    };
    next();
  } catch (err) {
    next(err);
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      next();
      return;
    }
    const payload = verifySessionToken(token);
    if (payload) {
      const repo = getActiveRepository();
      const account = await repo.getUserAccount(payload.sub);
      if (account && account.status === "active") {
        req.authUser = {
          id: account.id,
          email: account.email,
          jti: payload.jti,
          exp: payload.exp,
        };
      }
    }
    next();
  } catch {
    next();
  }
}
