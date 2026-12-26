import { Router } from "express";
import { getActiveRepository } from "../adapters/database/index.ts";
import { HttpError } from "../middleware/errorHandler.ts";
import { requireAuth } from "../middleware/requireAuth.ts";
import { assertNonEmptyString, parseReasoningMode } from "../middleware/validateRequest.ts";
import {
  authService,
  defaultUserPreferences,
  hashPassword,
  issueSessionToken,
  revokeSessionToken,
  sanitizeAccount,
  verifyPassword,
} from "../services/authService.ts";
import { databaseService } from "../services/databaseService.ts";
import { ragService } from "../services/ragService.ts";

export const authRouter = Router();

const VALID_THEMES = new Set(["light", "dark"]);
const VALID_LANGS = new Set(["en", "kn", "hi"]);
const VALID_LENGTHS = new Set(["short", "detailed"]);

function assertValidEmail(raw: unknown): string {
  const email = assertNonEmptyString(raw, "Email", 160).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, "Please enter a valid email address.", "INVALID_EMAIL");
  }
  return email;
}

function assertValidPassword(raw: unknown, fieldLabel = "Password"): string {
  if (typeof raw !== "string" || raw.length < 8 || raw.length > 128) {
    throw new HttpError(
      400,
      `${fieldLabel} must be between 8 and 128 characters.`,
      "INVALID_PASSWORD",
    );
  }
  return raw;
}

// POST /api/auth/register
authRouter.post("/register", async (req, res, next) => {
  try {
    const name = assertNonEmptyString(req.body?.name, "Display name", 80);
    const email = assertValidEmail(req.body?.email);
    const password = assertValidPassword(req.body?.password);

    const session = await authService.register({ name, email, password });
    res.status(201).json(session);
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login
authRouter.post("/login", async (req, res, next) => {
  try {
    const email = assertValidEmail(req.body?.email);
    const password = assertNonEmptyString(req.body?.password, "Password", 128);

    const session = await authService.login({ email, password });
    res.json(session);
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/logout
authRouter.post("/logout", requireAuth, async (req, res, next) => {
  try {
    if (req.authUser) {
      revokeSessionToken(req.authUser.jti, req.authUser.exp);
    }
    res.json({ loggedOut: true });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
authRouter.get("/me", requireAuth, async (req, res, next) => {
  try {
    const userId = req.authUser!.id;
    const repo = getActiveRepository();
    const account = await repo.getUserAccount(userId);
    if (!account) {
      throw new HttpError(404, "Account not found.", "NOT_FOUND");
    }

    const profile =
      (await repo.getUserProfile(userId)) || {
        userId,
        name: account.email.split("@")[0] || "AIVO User",
        role: "Workspace Member",
        bio: "",
        accentColor: "#4F6EF7",
        updatedAt: new Date().toISOString(),
      };

    const preferences =
      (await repo.getUserPreferences(userId)) || defaultUserPreferences(userId);

    res.json({
      account: sanitizeAccount(account),
      profile,
      preferences,
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/auth/profile
authRouter.patch("/profile", requireAuth, async (req, res, next) => {
  try {
    const userId = req.authUser!.id;
    const repo = getActiveRepository();
    const existing = await repo.getUserProfile(userId);
    const body = (req.body || {}) as Record<string, unknown>;

    const nextProfile = await databaseService.saveUserProfile({
      userId,
      name:
        body.name !== undefined
          ? assertNonEmptyString(body.name, "Display name", 80)
          : existing?.name || "AIVO User",
      role:
        typeof body.role === "string"
          ? body.role.trim().slice(0, 80)
          : existing?.role || "Workspace Member",
      bio:
        typeof body.bio === "string"
          ? body.bio.trim().slice(0, 400)
          : existing?.bio || "",
      accentColor:
        typeof body.accentColor === "string" && /^#[0-9a-fA-F]{6}$/.test(body.accentColor.trim())
          ? body.accentColor.trim()
          : existing?.accentColor || "#4F6EF7",
    });

    res.json({ profile: nextProfile });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/auth/preferences
authRouter.patch("/preferences", requireAuth, async (req, res, next) => {
  try {
    const userId = req.authUser!.id;
    const repo = getActiveRepository();
    const existing = (await repo.getUserPreferences(userId)) || defaultUserPreferences(userId);
    const body = (req.body || {}) as Record<string, unknown>;

    const clampRate = (v: unknown, fallback: number) => {
      const n = Number(v);
      return Number.isFinite(n) && n >= 0.7 && n <= 1.5 ? Number(n.toFixed(2)) : fallback;
    };
    const clampPitch = (v: unknown, fallback: number) => {
      const n = Number(v);
      return Number.isFinite(n) && n >= 0.7 && n <= 1.3 ? Number(n.toFixed(2)) : fallback;
    };

    const nextPrefs = await databaseService.saveUserPreferences({
      userId,
      theme:
        typeof body.theme === "string" && VALID_THEMES.has(body.theme)
          ? (body.theme as "light" | "dark")
          : existing.theme,
      defaultMode:
        body.defaultMode !== undefined
          ? parseReasoningMode(body.defaultMode, existing.defaultMode)
          : existing.defaultMode,
      defaultLanguage:
        typeof body.defaultLanguage === "string" && VALID_LANGS.has(body.defaultLanguage)
          ? (body.defaultLanguage as "en" | "kn" | "hi")
          : existing.defaultLanguage,
      defaultAnswerLength:
        typeof body.defaultAnswerLength === "string" && VALID_LENGTHS.has(body.defaultAnswerLength)
          ? (body.defaultAnswerLength as "short" | "detailed")
          : existing.defaultAnswerLength,
      defaultUseKnowledge:
        typeof body.defaultUseKnowledge === "boolean"
          ? body.defaultUseKnowledge
          : existing.defaultUseKnowledge,
      voiceAutoSpeak:
        typeof body.voiceAutoSpeak === "boolean" ? body.voiceAutoSpeak : existing.voiceAutoSpeak,
      voiceRate:
        body.voiceRate !== undefined ? clampRate(body.voiceRate, existing.voiceRate) : existing.voiceRate,
      voicePitch:
        body.voicePitch !== undefined ? clampPitch(body.voicePitch, existing.voicePitch) : existing.voicePitch,
      compactMessages:
        typeof body.compactMessages === "boolean" ? body.compactMessages : existing.compactMessages,
      saveChatHistory:
        typeof body.saveChatHistory === "boolean" ? body.saveChatHistory : existing.saveChatHistory,
      indexUploadedDocuments:
        typeof body.indexUploadedDocuments === "boolean"
          ? body.indexUploadedDocuments
          : existing.indexUploadedDocuments,
    });

    res.json({ preferences: nextPrefs });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/auth/account (update email and/or change password)
authRouter.patch("/account", requireAuth, async (req, res, next) => {
  try {
    const userId = req.authUser!.id;
    const repo = getActiveRepository();
    const account = await repo.getUserAccount(userId);
    if (!account) {
      throw new HttpError(404, "Account not found.", "NOT_FOUND");
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const currentPassword = assertNonEmptyString(body.currentPassword, "Current password", 128);
    if (!verifyPassword(currentPassword, account.passwordHash)) {
      throw new HttpError(401, "Current password is incorrect.", "INVALID_PASSWORD");
    }

    let nextEmail = account.email;
    if (typeof body.email === "string" && body.email.trim()) {
      const candidate = assertValidEmail(body.email);
      if (candidate !== account.email) {
        const collision = await repo.getUserAccountByEmail(candidate);
        if (collision && collision.id !== userId) {
          throw new HttpError(409, "That email is already linked to another account.", "EMAIL_EXISTS");
        }
        nextEmail = candidate;
      }
    }

    let nextPasswordHash = account.passwordHash;
    if (typeof body.newPassword === "string" && body.newPassword.length > 0) {
      const validated = assertValidPassword(body.newPassword, "New password");
      nextPasswordHash = hashPassword(validated);
    }

    const updated = await repo.upsertUserAccount({
      ...account,
      email: nextEmail,
      passwordHash: nextPasswordHash,
      updatedAt: new Date().toISOString(),
    });

    const safe = sanitizeAccount(updated);
    // Rotate session token cleanly when credentials/email change
    revokeSessionToken(req.authUser!.jti, req.authUser!.exp);
    const { token, expiresAt } = issueSessionToken(safe);

    res.json({ account: safe, token, expiresAt });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/auth/account (requires password confirmation; wipes all user data)
authRouter.delete("/account", requireAuth, async (req, res, next) => {
  try {
    const userId = req.authUser!.id;
    const repo = getActiveRepository();
    const account = await repo.getUserAccount(userId);
    if (!account) {
      throw new HttpError(404, "Account not found.", "NOT_FOUND");
    }

    const password = assertNonEmptyString(req.body?.password, "Password confirmation", 128);
    if (!verifyPassword(password, account.passwordHash)) {
      throw new HttpError(401, "Password confirmation failed.", "INVALID_PASSWORD");
    }

    const docs = await repo.listDocuments(userId);
    for (const doc of docs) {
      if (doc.userId === userId) {
        await ragService.deleteDocument(doc.id).catch(() => {});
      }
    }

    await repo.deleteUserAccountData(userId);
    revokeSessionToken(req.authUser!.jti, req.authUser!.exp);

    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});
