import crypto from "node:crypto";
import type {
  ChatMessage,
  Conversation,
  ConversationDetail,
  KnowledgeDocument,
  ReasoningMode,
  UploadedDocumentMetadata,
  UserAccount,
  UserPreferencesRecord,
  UserProfileRecord,
} from "../../types/chat.ts";
import type { ConversationRepository } from "./types.ts";

const SEED_DOCUMENTS: KnowledgeDocument[] = [
  {
    id: "doc-aivo-brand",
    title: "AIVO AI Brand & Voice Guide",
    category: "Brand",
    content:
      "AIVO AI is an independent AI chatbot platform with the tagline 'Think Smarter. Explore Further.' Tone is clear, calm, intellectually curious, and concise. Avoid hype or unnecessary jargon.",
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    updatedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    chunkCount: 1,
    pineconeIndexed: false,
  },
  {
    id: "doc-aivo-roadmap",
    title: "AIVO AI Architecture Roadmap",
    category: "Engineering",
    content:
      "AIVO AI supports MongoDB Atlas for durable accounts, profiles, chat history, messages, uploaded document metadata, and preferences, plus Pinecone for dense document embeddings, semantic search, and Retrieval-Augmented Generation (RAG).",
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    updatedAt: new Date(Date.now() - 86400000).toISOString(),
    chunkCount: 1,
    pineconeIndexed: false,
  },
];

function stripMessages(detail: ConversationDetail): Conversation {
  const { messages: _messages, ...summary } = detail;
  return { ...summary };
}

export class MemoryRepository implements ConversationRepository {
  readonly id = "memory" as const;

  private accounts = new Map<string, UserAccount>();
  private profiles = new Map<string, UserProfileRecord>();
  private preferences = new Map<string, UserPreferencesRecord>();
  private conversations = new Map<string, ConversationDetail>();
  private uploadedDocuments = new Map<string, UploadedDocumentMetadata>();
  private documents = new Map<string, KnowledgeDocument>();

  constructor() {
    for (const doc of SEED_DOCUMENTS) {
      this.documents.set(doc.id, { ...doc });
    }
  }

  // 1. User accounts
  async getUserAccount(userId: string): Promise<UserAccount | null> {
    const acc = this.accounts.get(userId);
    return acc ? { ...acc } : null;
  }

  async getUserAccountByEmail(email: string): Promise<UserAccount | null> {
    const normalized = email.trim().toLowerCase();
    for (const acc of this.accounts.values()) {
      if (acc.email.toLowerCase() === normalized) {
        return { ...acc };
      }
    }
    return null;
  }

  async upsertUserAccount(account: UserAccount): Promise<UserAccount> {
    const clean = { ...account };
    this.accounts.set(clean.id, clean);
    return { ...clean };
  }

  async deleteUserAccountData(userId: string): Promise<void> {
    this.accounts.delete(userId);
    this.profiles.delete(userId);
    this.preferences.delete(userId);
    for (const [convId, conv] of this.conversations.entries()) {
      if (conv.userId === userId) {
        this.conversations.delete(convId);
      }
    }
    for (const [docId, doc] of this.uploadedDocuments.entries()) {
      if (doc.userId === userId) {
        this.uploadedDocuments.delete(docId);
      }
    }
    for (const [docId, doc] of this.documents.entries()) {
      if (doc.userId === userId) {
        this.documents.delete(docId);
      }
    }
  }

  // 2. User profiles
  async getUserProfile(userId: string): Promise<UserProfileRecord | null> {
    const profile = this.profiles.get(userId);
    return profile ? { ...profile } : null;
  }

  async upsertUserProfile(profile: UserProfileRecord): Promise<UserProfileRecord> {
    const clean = { ...profile };
    this.profiles.set(clean.userId, clean);
    return { ...clean };
  }

  // 3. User preferences
  async getUserPreferences(userId: string): Promise<UserPreferencesRecord | null> {
    const prefs = this.preferences.get(userId);
    return prefs ? { ...prefs } : null;
  }

  async upsertUserPreferences(prefs: UserPreferencesRecord): Promise<UserPreferencesRecord> {
    const clean = { ...prefs };
    this.preferences.set(clean.userId, clean);
    return { ...clean };
  }

  // 4. Chat history
  async listConversations(searchQuery?: string, userId?: string): Promise<Conversation[]> {
    const q = searchQuery?.trim().toLowerCase() || "";
    const items = Array.from(this.conversations.values()).filter((conv) =>
      userId ? conv.userId === userId : true,
    );

    const filtered = q
      ? items.filter((conv) => {
          if (conv.title.toLowerCase().includes(q)) return true;
          if (conv.lastMessagePreview.toLowerCase().includes(q)) return true;
          return conv.messages.some((m) => m.content.toLowerCase().includes(q));
        })
      : items;

    return filtered
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      })
      .map(stripMessages);
  }

  async getConversation(id: string): Promise<ConversationDetail | null> {
    const found = this.conversations.get(id);
    if (!found) return null;
    return {
      ...found,
      messages: found.messages.map((m) => ({ ...m })),
    };
  }

  async createConversation(input?: {
    id?: string;
    userId?: string;
    title?: string;
    mode?: ReasoningMode;
  }): Promise<ConversationDetail> {
    const now = new Date().toISOString();
    const id = input?.id || `conv_${crypto.randomUUID()}`;
    const detail: ConversationDetail = {
      id,
      ...(input?.userId ? { userId: input.userId } : {}),
      title: input?.title?.trim() || "New conversation",
      mode: input?.mode || "balanced",
      pinned: false,
      createdAt: now,
      updatedAt: now,
      messageCount: 0,
      lastMessagePreview: "",
      messages: [],
    };
    this.conversations.set(id, detail);
    return { ...detail, messages: [] };
  }

  async updateConversation(
    id: string,
    patch: Partial<Pick<Conversation, "title" | "mode" | "pinned" | "providerSessionId">>,
  ): Promise<Conversation | null> {
    const existing = this.conversations.get(id);
    if (!existing) return null;

    if (typeof patch.title === "string" && patch.title.trim()) {
      existing.title = patch.title.trim().slice(0, 120);
    }
    if (patch.mode) {
      existing.mode = patch.mode;
    }
    if (typeof patch.pinned === "boolean") {
      existing.pinned = patch.pinned;
    }
    if (patch.providerSessionId !== undefined) {
      existing.providerSessionId = patch.providerSessionId;
    }
    existing.updatedAt = new Date().toISOString();

    return stripMessages(existing);
  }

  async deleteConversation(id: string): Promise<boolean> {
    return this.conversations.delete(id);
  }

  async deleteAllConversations(userId: string): Promise<number> {
    let deleted = 0;
    for (const [convId, conv] of this.conversations.entries()) {
      if (conv.userId === userId) {
        this.conversations.delete(convId);
        deleted += 1;
      }
    }
    return deleted;
  }

  async exportConversations(userId: string): Promise<ConversationDetail[]> {
    return Array.from(this.conversations.values())
      .filter((conv) => conv.userId === userId)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .map((conv) => ({
        ...conv,
        messages: conv.messages.map((m) => ({ ...m })),
      }));
  }

  async appendMessage(
    conversationId: string,
    message: Omit<ChatMessage, "conversationId">,
  ): Promise<ChatMessage> {
    let existing = this.conversations.get(conversationId);
    if (!existing) {
      existing = await this.createConversation({ id: conversationId });
      this.conversations.set(conversationId, existing);
    }

    const stored: ChatMessage = {
      ...message,
      conversationId,
    };

    existing.messages.push(stored);
    existing.messageCount = existing.messages.length;
    existing.lastMessagePreview = stored.content.replace(/\s+/g, " ").trim().slice(0, 110);
    existing.updatedAt = stored.createdAt;
    return { ...stored };
  }

  async replaceMessagesFrom(
    conversationId: string,
    keepBeforeMessageId: string,
  ): Promise<ConversationDetail | null> {
    const existing = this.conversations.get(conversationId);
    if (!existing) return null;
    const idx = existing.messages.findIndex((m) => m.id === keepBeforeMessageId);
    if (idx === -1) return null;
    existing.messages = existing.messages.slice(0, idx);
    existing.messageCount = existing.messages.length;
    const last = existing.messages[existing.messages.length - 1];
    existing.lastMessagePreview = last
      ? last.content.replace(/\s+/g, " ").trim().slice(0, 110)
      : "";
    existing.providerSessionId = undefined;
    existing.updatedAt = new Date().toISOString();
    return {
      ...existing,
      messages: existing.messages.map((m) => ({ ...m })),
    };
  }

  async deleteMessage(
    conversationId: string,
    messageId: string,
  ): Promise<ConversationDetail | null> {
    const existing = this.conversations.get(conversationId);
    if (!existing) return null;
    const beforeCount = existing.messages.length;
    existing.messages = existing.messages.filter((m) => m.id !== messageId);
    if (existing.messages.length === beforeCount) {
      return null;
    }
    existing.messageCount = existing.messages.length;
    const last = existing.messages[existing.messages.length - 1];
    existing.lastMessagePreview = last
      ? last.content.replace(/\s+/g, " ").trim().slice(0, 110)
      : "";
    existing.providerSessionId = undefined;
    existing.updatedAt = new Date().toISOString();
    return {
      ...existing,
      messages: existing.messages.map((m) => ({ ...m })),
    };
  }

  async syncConversation(conversation: ConversationDetail): Promise<ConversationDetail> {
    const sanitizedMessages = conversation.messages.map((m) => ({
      ...m,
      conversationId: conversation.id,
    }));
    const last = sanitizedMessages[sanitizedMessages.length - 1];
    const next: ConversationDetail = {
      ...conversation,
      messages: sanitizedMessages,
      messageCount: sanitizedMessages.length,
      lastMessagePreview: last
        ? last.content.replace(/\s+/g, " ").trim().slice(0, 110)
        : "",
    };
    this.conversations.set(conversation.id, next);
    return {
      ...next,
      messages: next.messages.map((m) => ({ ...m })),
    };
  }

  // 6. Uploaded document metadata & knowledge base notes
  async listUploadedDocuments(userId?: string): Promise<UploadedDocumentMetadata[]> {
    return Array.from(this.uploadedDocuments.values())
      .filter((item) => (userId ? item.userId === userId : true))
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .map((item) => ({ ...item }));
  }

  async saveUploadedDocumentMetadata(
    meta: UploadedDocumentMetadata,
  ): Promise<UploadedDocumentMetadata> {
    const clean = { ...meta };
    this.uploadedDocuments.set(clean.id, clean);
    return { ...clean };
  }

  async deleteUploadedDocumentMetadata(id: string): Promise<boolean> {
    return this.uploadedDocuments.delete(id);
  }

  async listDocuments(userId?: string): Promise<KnowledgeDocument[]> {
    return Array.from(this.documents.values())
      .filter((doc) => !doc.userId || (userId ? doc.userId === userId : false))
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .map((doc) => ({ ...doc }));
  }

  async getDocument(id: string): Promise<KnowledgeDocument | null> {
    const doc = this.documents.get(id);
    return doc ? { ...doc } : null;
  }

  async upsertDocument(doc: KnowledgeDocument): Promise<KnowledgeDocument> {
    this.documents.set(doc.id, { ...doc });
    return { ...doc };
  }

  async deleteDocument(id: string): Promise<boolean> {
    return this.documents.delete(id);
  }
}
