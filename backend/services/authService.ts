import crypto from "node:crypto";
import { env } from "../config/env.ts";
import { getActiveRepository } from "../adapters/database/index.ts";
import { HttpError } from "../middleware/errorHandler.ts";
import type {
  SafeUserAccount,
  UserAccount,
  UserPreferencesRecord,
  UserProfileRecord,
} from "../types/chat.ts";

interface SessionTokenPayload {
  sub: string;
  email: string;
  jti: string;
  iat: number;
  exp: number;
}

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const revokedTokenIds = new Map<string, number>();

function pruneRevokedTokens() {
  const now = Date.now();
  for (const [jti, exp] of revokedTokenIds.entries()) {
    if (exp <= now) revokedTokenIds.delete(jti);
  }
}

export function sanitizeAccount(account: UserAccount): SafeUserAccount {
  const { passwordHash: _passwordHash, ...safe } = account;
  return safe;
}

export function defaultUserPreferences(userId: string): UserPreferencesRecord {
  return {
    userId,
    theme: "dark",
    defaultMode: "balanced",
    defaultLanguage: "en",
    defaultAnswerLength: "detailed",
    defaultUseKnowledge: true,
    voiceAutoSpeak: true,
    voiceRate: 1.0,
    voicePitch: 1.0,
    compactMessages: false,
    saveChatHistory: true,
    indexUploadedDocuments: true,
    updatedAt: new Date().toISOString(),
  };
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string | undefined): boolean {
  if (!storedHash) return false;
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hexDigest] = parts;
  if (!salt || !hexDigest) return false;
  try {
    const candidate = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(hexDigest, "hex");
    if (candidate.length !== expected.length) return false;
    return crypto.timingSafeEqual(candidate, expected);
  } catch {
    return false;
  }
}

export function issueSessionToken(account: SafeUserAccount): {
  token: string;
  expiresAt: string;
} {
  const now = Date.now();
  const exp = now + SESSION_TTL_MS;
  const payload: SessionTokenPayload = {
    sub: account.id,
    email: account.email,
    jti: crypto.randomUUID(),
    iat: now,
    exp,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = crypto
    .createHmac("sha256", env.sessionSecret)
    .update(encodedPayload)
    .digest("base64url");

  return {
    token: `${encodedPayload}.${signature}`,
    expiresAt: new Date(exp).toISOString(),
  };
}

export function verifySessionToken(token: string): SessionTokenPayload | null {
  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0) return null;

  const encodedPayload = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac("sha256", env.sessionSecret)
    .update(encodedPayload)
    .digest("base64url");

  const bufProvided = Buffer.from(providedSig, "utf8");
  const bufExpected = Buffer.from(expectedSig, "utf8");
  if (bufProvided.length !== bufExpected.length) return null;
  if (!crypto.timingSafeEqual(bufProvided, bufExpected)) return null;

  try {
    const payload = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8"),
    ) as SessionTokenPayload;

    if (
      !payload ||
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.jti !== "string" ||
      typeof payload.exp !== "number"
    ) {
      return null;
    }

    if (payload.exp <= Date.now()) {
      return null;
    }

    pruneRevokedTokens();
    if (revokedTokenIds.has(payload.jti)) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

export function revokeSessionToken(jti: string, exp: number) {
  pruneRevokedTokens();
  revokedTokenIds.set(jti, exp);
}

export const authService = {
  async register(input: {
    name: string;
    email: string;
    password: string;
  }): Promise<{
    token: string;
    expiresAt: string;
    account: SafeUserAccount;
    profile: UserProfileRecord;
    preferences: UserPreferencesRecord;
  }> {
    const email = input.email.trim().toLowerCase();
    const repo = getActiveRepository();
    const existing = await repo.getUserAccountByEmail(email);
    if (existing) {
      throw new HttpError(
        409,
        "An account with this email already exists. Please sign in instead.",
        "EMAIL_EXISTS",
      );
    }

    const now = new Date().toISOString();
    const userId = `usr_${crypto.randomUUID()}`;
    const account = await repo.upsertUserAccount({
      id: userId,
      email,
      authProvider: "local",
      status: "active",
      passwordHash: hashPassword(input.password),
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
    });

    const profile = await repo.upsertUserProfile({
      userId,
      name: input.name.trim().slice(0, 80),
      role: "Workspace Member",
      bio: "",
      accentColor: "#4F6EF7",
      updatedAt: now,
    });

    const preferences = await repo.upsertUserPreferences(defaultUserPreferences(userId));
    const safeAccount = sanitizeAccount(account);
    const { token, expiresAt } = issueSessionToken(safeAccount);

    return { token, expiresAt, account: safeAccount, profile, preferences };
  },

  async login(input: {
    email: string;
    password: string;
  }): Promise<{
    token: string;
    expiresAt: string;
    account: SafeUserAccount;
    profile: UserProfileRecord;
    preferences: UserPreferencesRecord;
  }> {
    const email = input.email.trim().toLowerCase();
    const repo = getActiveRepository();
    const account = await repo.getUserAccountByEmail(email);
    if (!account || !verifyPassword(input.password, account.passwordHash)) {
      throw new HttpError(401, "Invalid email or password.", "INVALID_CREDENTIALS");
    }
    if (account.status !== "active") {
      throw new HttpError(403, "This account has been suspended.", "ACCOUNT_SUSPENDED");
    }

    const now = new Date().toISOString();
    const updatedAccount = await repo.upsertUserAccount({
      ...account,
      lastLoginAt: now,
      updatedAt: now,
    });

    let profile = await repo.getUserProfile(account.id);
    if (!profile) {
      profile = await repo.upsertUserProfile({
        userId: account.id,
        name: email.split("@")[0] || "AIVO User",
        role: "Workspace Member",
        bio: "",
        accentColor: "#4F6EF7",
        updatedAt: now,
      });
    }

    let preferences = await repo.getUserPreferences(account.id);
    if (!preferences) {
      preferences = await repo.upsertUserPreferences(defaultUserPreferences(account.id));
    }

    const safeAccount = sanitizeAccount(updatedAccount);
    const { token, expiresAt } = issueSessionToken(safeAccount);

    return { token, expiresAt, account: safeAccount, profile, preferences };
  },
};
