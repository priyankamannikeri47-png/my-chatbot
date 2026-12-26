import crypto from "node:crypto";
import {
  getActiveRepository,
  getMongoConnectionStatus,
  testMongoConnection,
} from "../adapters/database/index.ts";
import type {
  ConversationDetail,
  KnowledgeDocument,
  UploadedDocumentMetadata,
  UserAccount,
  UserPreferencesRecord,
  UserProfileRecord,
} from "../types/chat.ts";

/**
 * Reusable database service layer wrapping the active repository
 * (MongoDB when configured & verified, or in-memory dev store otherwise).
 */
export const databaseService = {
  getConnectionStatus() {
    return getMongoConnectionStatus();
  },

  async testConnection() {
    return testMongoConnection();
  },

  getActiveStoreId() {
    return getActiveRepository().id;
  },

  // 1. User accounts
  async getUserAccount(userId: string): Promise<UserAccount | null> {
    return getActiveRepository().getUserAccount(userId);
  },

  async syncUserAccount(input: {
    id?: string;
    email: string;
    authProvider?: "local" | "oauth";
  }): Promise<UserAccount> {
    const now = new Date().toISOString();
    const id = input.id?.trim() || `usr_${crypto.createHash("sha256").update(input.email.toLowerCase().trim()).digest("hex").slice(0, 16)}`;
    const existing = await getActiveRepository().getUserAccount(id);
    const account: UserAccount = {
      id,
      email: input.email.toLowerCase().trim(),
      authProvider: input.authProvider === "oauth" ? "oauth" : "local",
      status: existing?.status || "active",
      createdAt: existing?.createdAt || now,
      updatedAt: now,
      lastLoginAt: now,
    };
    return getActiveRepository().upsertUserAccount(account);
  },

  // 2. User profiles
  async getUserProfile(userId: string): Promise<UserProfileRecord | null> {
    return getActiveRepository().getUserProfile(userId);
  },

  async saveUserProfile(profile: Omit<UserProfileRecord, "updatedAt">): Promise<UserProfileRecord> {
    return getActiveRepository().upsertUserProfile({
      ...profile,
      updatedAt: new Date().toISOString(),
    });
  },

  // 3. User preferences
  async getUserPreferences(userId: string): Promise<UserPreferencesRecord | null> {
    return getActiveRepository().getUserPreferences(userId);
  },

  async saveUserPreferences(
    prefs: Omit<UserPreferencesRecord, "updatedAt">,
  ): Promise<UserPreferencesRecord> {
    return getActiveRepository().upsertUserPreferences({
      ...prefs,
      updatedAt: new Date().toISOString(),
    });
  },

  // 4. Conversations & Messages
  async getConversation(id: string): Promise<ConversationDetail | null> {
    return getActiveRepository().getConversation(id);
  },

  async deleteAllConversations(userId: string): Promise<number> {
    return getActiveRepository().deleteAllConversations(userId);
  },

  async exportConversations(userId: string): Promise<ConversationDetail[]> {
    return getActiveRepository().exportConversations(userId);
  },

  async deleteUserAccountData(userId: string): Promise<void> {
    return getActiveRepository().deleteUserAccountData(userId);
  },

  // 5. Uploaded document metadata
  async listUploadedDocuments(userId?: string): Promise<UploadedDocumentMetadata[]> {
    return getActiveRepository().listUploadedDocuments(userId);
  },

  async recordUploadedDocument(input: {
    userId?: string;
    fileName: string;
    fileType: "pdf" | "docx" | "txt";
    mimeType: string;
    sizeBytes: number;
    pageCount?: number;
    wordCount: number;
    charCount: number;
    buffer: Buffer;
    pineconeIndexed?: boolean;
    chunkCount?: number;
    embeddingModel?: string;
  }): Promise<UploadedDocumentMetadata> {
    const now = new Date().toISOString();
    const sha256 = crypto.createHash("sha256").update(input.buffer).digest("hex");
    const meta: UploadedDocumentMetadata = {
      id: `udoc_${crypto.randomUUID()}`,
      userId: input.userId || "local-workspace",
      fileName: input.fileName,
      fileType: input.fileType,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      ...(input.pageCount !== undefined ? { pageCount: input.pageCount } : {}),
      wordCount: input.wordCount,
      charCount: input.charCount,
      sha256,
      pineconeIndexed: Boolean(input.pineconeIndexed),
      chunkCount: input.chunkCount ?? 0,
      ...(input.embeddingModel ? { embeddingModel: input.embeddingModel } : {}),
      createdAt: now,
      updatedAt: now,
    };
    return getActiveRepository().saveUploadedDocumentMetadata(meta);
  },

  async deleteUploadedDocument(id: string): Promise<boolean> {
    return getActiveRepository().deleteUploadedDocumentMetadata(id);
  },

  async listKnowledgeDocuments(userId?: string): Promise<KnowledgeDocument[]> {
    return getActiveRepository().listDocuments(userId);
  },
};
