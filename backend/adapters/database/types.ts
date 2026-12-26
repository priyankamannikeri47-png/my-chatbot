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

export interface ConversationRepository {
  readonly id: "memory" | "mongodb";

  // 1. User accounts
  getUserAccount(userId: string): Promise<UserAccount | null>;
  getUserAccountByEmail(email: string): Promise<UserAccount | null>;
  upsertUserAccount(account: UserAccount): Promise<UserAccount>;
  deleteUserAccountData(userId: string): Promise<void>;

  // 2. User profiles
  getUserProfile(userId: string): Promise<UserProfileRecord | null>;
  upsertUserProfile(profile: UserProfileRecord): Promise<UserProfileRecord>;

  // 3. User preferences
  getUserPreferences(userId: string): Promise<UserPreferencesRecord | null>;
  upsertUserPreferences(prefs: UserPreferencesRecord): Promise<UserPreferencesRecord>;

  // 4. Chat history
  listConversations(searchQuery?: string, userId?: string): Promise<Conversation[]>;
  getConversation(id: string): Promise<ConversationDetail | null>;
  createConversation(input?: {
    id?: string;
    userId?: string;
    title?: string;
    mode?: ReasoningMode;
  }): Promise<ConversationDetail>;
  updateConversation(
    id: string,
    patch: Partial<Pick<Conversation, "title" | "mode" | "pinned" | "providerSessionId">>,
  ): Promise<Conversation | null>;
  deleteConversation(id: string): Promise<boolean>;
  deleteAllConversations(userId: string): Promise<number>;
  exportConversations(userId: string): Promise<ConversationDetail[]>;
  syncConversation(conversation: ConversationDetail): Promise<ConversationDetail>;

  // 5. Messages
  appendMessage(
    conversationId: string,
    message: Omit<ChatMessage, "conversationId">,
  ): Promise<ChatMessage>;
  replaceMessagesFrom(
    conversationId: string,
    keepBeforeMessageId: string,
  ): Promise<ConversationDetail | null>;
  deleteMessage(
    conversationId: string,
    messageId: string,
  ): Promise<ConversationDetail | null>;

  // 6. Uploaded document metadata & knowledge base notes
  listUploadedDocuments(userId?: string): Promise<UploadedDocumentMetadata[]>;
  saveUploadedDocumentMetadata(
    meta: UploadedDocumentMetadata,
  ): Promise<UploadedDocumentMetadata>;
  deleteUploadedDocumentMetadata(id: string): Promise<boolean>;

  listDocuments(userId?: string): Promise<KnowledgeDocument[]>;
  getDocument(id: string): Promise<KnowledgeDocument | null>;
  upsertDocument(doc: KnowledgeDocument): Promise<KnowledgeDocument>;
  deleteDocument(id: string): Promise<boolean>;
}
