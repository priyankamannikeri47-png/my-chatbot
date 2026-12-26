import type {
  AnswerLength,
  AppSettings,
  ArchitectureInfo,
  AuthenticatedAccount,
  AuthSessionResponse,
  ChatMessage,
  CitationItem,
  ConversationDetail,
  ConversationSummary,
  IntegrationStatusResponse,
  KnowledgeDocument,
  MongoConnectionStatus,
  PineconeConnectionStatus,
  RagQueryResponse,
  ReasoningMode,
  ResponseLanguage,
  ToolsStatusResponse,
  UploadedDocumentMetadataItem,
  UserProfile,
  VectorSearchMatch,
} from "../types/index.ts";

export class ApiError extends Error {
  code?: string;
  status?: number;

  constructor(message: string, code?: string, status?: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

// Held strictly in JS memory (never written to localStorage or sessionStorage)
let inMemoryAuthToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setAuthToken(token: string | null) {
  inMemoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

function buildAuthHeaders(existing?: HeadersInit): Headers {
  const headers = new Headers(existing);
  if (inMemoryAuthToken) {
    headers.set("Authorization", `Bearer ${inMemoryAuthToken}`);
  }
  return headers;
}

async function authFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const res = await fetch(input, {
    ...init,
    headers: buildAuthHeaders(init?.headers),
  });
  if (res.status === 401 && inMemoryAuthToken && unauthorizedHandler) {
    unauthorizedHandler();
  }
  return res;
}

async function parseJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const obj = data as { error?: string; code?: string };
    const message =
      typeof obj?.error === "string"
        ? obj.error
        : `Request failed with status ${res.status}`;
    throw new ApiError(message, typeof obj?.code === "string" ? obj.code : undefined, res.status);
  }
  return data as T;
}

export const aivoApi = {
  setAuthToken,
  getAuthToken,
  setUnauthorizedHandler,

  // Authentication & Private Account Endpoints
  async register(input: {
    name: string;
    email: string;
    password: string;
  }): Promise<AuthSessionResponse> {
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const session = await parseJson<AuthSessionResponse>(res);
    setAuthToken(session.token);
    return session;
  },

  async login(input: { email: string; password: string }): Promise<AuthSessionResponse> {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const session = await parseJson<AuthSessionResponse>(res);
    setAuthToken(session.token);
    return session;
  },

  async logout(): Promise<void> {
    if (inMemoryAuthToken) {
      await authFetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    }
    setAuthToken(null);
  },

  async getMe(): Promise<{
    account: AuthenticatedAccount;
    profile: UserProfile & { userId: string; updatedAt: string };
    preferences: AppSettings & { userId: string; updatedAt: string };
  }> {
    const res = await authFetch("/api/auth/me");
    return parseJson(res);
  },

  async updateProfile(patch: Partial<UserProfile>): Promise<{
    profile: UserProfile & { userId: string; updatedAt: string };
  }> {
    const res = await authFetch("/api/auth/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    return parseJson(res);
  },

  async updatePreferences(patch: Partial<AppSettings>): Promise<{
    preferences: AppSettings & { userId: string; updatedAt: string };
  }> {
    const res = await authFetch("/api/auth/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    return parseJson(res);
  },

  async updateAccount(input: {
    currentPassword: string;
    email?: string;
    newPassword?: string;
  }): Promise<{
    account: AuthenticatedAccount;
    token: string;
    expiresAt: string;
  }> {
    const res = await authFetch("/api/auth/account", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const data = await parseJson<{
      account: AuthenticatedAccount;
      token: string;
      expiresAt: string;
    }>(res);
    setAuthToken(data.token);
    return data;
  },

  async deleteAccount(password: string): Promise<void> {
    const res = await authFetch("/api/auth/account", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    await parseJson<{ deleted: boolean }>(res);
    setAuthToken(null);
  },

  // Conversations (Strictly Private to Authenticated User)
  async listConversations(query?: string): Promise<ConversationSummary[]> {
    const url = query
      ? `/api/conversations?q=${encodeURIComponent(query)}`
      : "/api/conversations";
    const res = await authFetch(url);
    const data = await parseJson<{ conversations: ConversationSummary[] }>(res);
    return data.conversations;
  },

  async exportConversations(): Promise<{
    exportedAt: string;
    conversations: ConversationDetail[];
  }> {
    const res = await authFetch("/api/conversations/export");
    return parseJson(res);
  },

  async clearAllConversations(): Promise<{ deletedCount: number }> {
    const res = await authFetch("/api/conversations", { method: "DELETE" });
    return parseJson(res);
  },

  async getConversation(id: string): Promise<ConversationDetail> {
    const res = await authFetch(`/api/conversations/${encodeURIComponent(id)}`);
    const data = await parseJson<{ conversation: ConversationDetail }>(res);
    return data.conversation;
  },

  async createConversation(mode: ReasoningMode = "balanced"): Promise<ConversationDetail> {
    const res = await authFetch("/api/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode }),
    });
    const data = await parseJson<{ conversation: ConversationDetail }>(res);
    return data.conversation;
  },

  async updateConversation(
    id: string,
    patch: Partial<Pick<ConversationSummary, "title" | "mode" | "pinned">>,
  ): Promise<ConversationSummary> {
    const res = await authFetch(`/api/conversations/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = await parseJson<{ conversation: ConversationSummary }>(res);
    return data.conversation;
  },

  async deleteConversation(id: string): Promise<void> {
    const res = await authFetch(`/api/conversations/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    await parseJson<{ deleted: boolean }>(res);
  },

  async deleteMessage(conversationId: string, messageId: string): Promise<ConversationDetail> {
    const res = await authFetch(
      `/api/conversations/${encodeURIComponent(conversationId)}/messages/${encodeURIComponent(messageId)}`,
      { method: "DELETE" },
    );
    const data = await parseJson<{ conversation: ConversationDetail }>(res);
    return data.conversation;
  },

  async syncConversations(conversations: ConversationDetail[]): Promise<ConversationSummary[]> {
    const res = await authFetch("/api/conversations/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversations }),
    });
    const data = await parseJson<{ conversations: ConversationSummary[] }>(res);
    return data.conversations;
  },

  // Knowledge Library
  async listKnowledge(query?: string): Promise<KnowledgeDocument[]> {
    const url = query ? `/api/knowledge?q=${encodeURIComponent(query)}` : "/api/knowledge";
    const res = await authFetch(url);
    const data = await parseJson<{ documents: KnowledgeDocument[] }>(res);
    return data.documents;
  },

  async addKnowledge(input: {
    title: string;
    category: string;
    content: string;
  }): Promise<KnowledgeDocument> {
    const res = await authFetch("/api/knowledge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const data = await parseJson<{ document: KnowledgeDocument }>(res);
    return data.document;
  },

  async deleteKnowledge(id: string): Promise<void> {
    const res = await authFetch(`/api/knowledge/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    await parseJson<{ deleted: boolean }>(res);
  },

  async searchKnowledge(query: string): Promise<VectorSearchMatch[]> {
    const res = await authFetch("/api/knowledge/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
    });
    const data = await parseJson<{ matches: VectorSearchMatch[] }>(res);
    return data.matches;
  },

  // Architecture & Integrations
  async getArchitecture(): Promise<ArchitectureInfo> {
    const res = await authFetch("/api/architecture");
    return parseJson<ArchitectureInfo>(res);
  },

  async getIntegrationsStatus(): Promise<IntegrationStatusResponse> {
    const res = await authFetch("/api/integrations/status");
    return parseJson<IntegrationStatusResponse>(res);
  },

  async testMongoConnection(): Promise<MongoConnectionStatus> {
    const res = await authFetch("/api/integrations/mongodb/test", { method: "POST" });
    return parseJson<MongoConnectionStatus>(res);
  },

  async testPineconeConnection(): Promise<PineconeConnectionStatus> {
    const res = await authFetch("/api/integrations/pinecone/test", { method: "POST" });
    return parseJson<PineconeConnectionStatus>(res);
  },

  async runRagQuery(query: string, topK = 4): Promise<RagQueryResponse> {
    const res = await authFetch("/api/integrations/rag/query", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, topK }),
    });
    return parseJson<RagQueryResponse>(res);
  },

  async listUploadedDocumentMetadata(): Promise<{
    store: "memory" | "mongodb";
    documents: UploadedDocumentMetadataItem[];
  }> {
    const res = await authFetch("/api/integrations/documents/metadata");
    return parseJson(res);
  },

  async syncUserRecord(
    userId: string,
    payload: {
      account?: { email: string; authProvider?: "local" | "oauth" };
      profile?: { name: string; role: string; bio: string; accentColor: string };
      preferences?: Partial<AppSettings>;
    },
  ): Promise<void> {
    await authFetch(`/api/integrations/user/${encodeURIComponent(userId)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  },

  // AI Tools
  async getToolsStatus(): Promise<ToolsStatusResponse> {
    const res = await authFetch("/api/tools/status");
    return parseJson<ToolsStatusResponse>(res);
  },

  async runWritingTool(input: {
    topic: string;
    format: string;
    tone: string;
    length: string;
    audience?: string;
    language: string;
    variation?: number;
  }): Promise<{ result: string; wordCount: number; provider: string }> {
    const res = await authFetch("/api/tools/write", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    return parseJson(res);
  },

  async runCodingTool(input: {
    prompt: string;
    task: string;
    language: string;
    codeContext?: string;
    detailLevel?: "concise" | "detailed";
    variation?: number;
  }): Promise<{ result: string; provider: string }> {
    const res = await authFetch("/api/tools/code", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    return parseJson(res);
  },

  async runSummarizerTool(input: {
    text: string;
    format: string;
    length: string;
    language: string;
    focus?: string;
    variation?: number;
  }): Promise<{
    summary: string;
    originalWords: number;
    summaryWords: number;
    reductionPercent: number;
    provider: string;
  }> {
    const res = await authFetch("/api/tools/summarize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    return parseJson(res);
  },

  async runStudyTool(input: {
    topic: string;
    mode: string;
    level: string;
    language: string;
    itemCount?: number;
    variation?: number;
  }): Promise<{ result: string; provider: string }> {
    const res = await authFetch("/api/tools/study", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    return parseJson(res);
  },

  async runWebSearch(
    query: string,
    format = "Direct Synthesis",
  ): Promise<{ answer: string; sources: Array<{ url: string; title: string }> }> {
    const res = await authFetch("/api/tools/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, format }),
    });
    return parseJson(res);
  },

  async uploadImageWithProgress(
    file: File,
    prompt: string,
    onProgress: (percent: number) => void,
  ): Promise<{
    file: { fileName: string; mimeType: string; sizeBytes: number; imageDataUrl: string };
    analysis: string;
    provider: string;
  }> {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("prompt", prompt);

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/tools/vision/upload");
      if (inMemoryAuthToken) {
        xhr.setRequestHeader("Authorization", `Bearer ${inMemoryAuthToken}`);
      }

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      };

      xhr.onload = () => {
        try {
          const parsed = JSON.parse(xhr.responseText || "{}");
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(parsed);
          } else {
            if (xhr.status === 401 && inMemoryAuthToken && unauthorizedHandler) {
              unauthorizedHandler();
            }
            reject(new Error(parsed?.error || `Image upload failed (${xhr.status})`));
          }
        } catch {
          reject(new Error("Unexpected response from image analysis server."));
        }
      };

      xhr.onerror = () => reject(new Error("Network error while uploading image."));
      xhr.send(formData);
    });
  },

  async analyzeImage(input: {
    mimeType: string;
    imageBase64: string;
    prompt: string;
    history?: Array<{ role: "user" | "assistant"; content: string }>;
  }): Promise<{ analysis: string; provider?: string }> {
    const res = await authFetch("/api/tools/vision", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    return parseJson(res);
  },

  async uploadDocumentWithProgress(
    file: File,
    options: { autoAnalyze?: boolean; task?: string },
    onProgress: (percent: number) => void,
  ): Promise<{
    document: {
      fileName: string;
      fileType: "pdf" | "docx" | "txt";
      sizeBytes: number;
      pageCount?: number;
      wordCount: number;
      charCount: number;
      extractedText: string;
      previewText: string;
    };
    analysis: string;
    provider: string;
  }> {
    const formData = new FormData();
    formData.append("file", file);
    if (options.autoAnalyze) formData.append("autoAnalyze", "true");
    if (options.task) formData.append("task", options.task);

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/tools/document/upload");
      if (inMemoryAuthToken) {
        xhr.setRequestHeader("Authorization", `Bearer ${inMemoryAuthToken}`);
      }

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      };

      xhr.onload = () => {
        try {
          const parsed = JSON.parse(xhr.responseText || "{}");
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(parsed);
          } else {
            if (xhr.status === 401 && inMemoryAuthToken && unauthorizedHandler) {
              unauthorizedHandler();
            }
            reject(new Error(parsed?.error || `Document upload failed (${xhr.status})`));
          }
        } catch {
          reject(new Error("Unexpected response from document analysis server."));
        }
      };

      xhr.onerror = () => reject(new Error("Network error while uploading document."));
      xhr.send(formData);
    });
  },

  async analyzeDocument(input: {
    fileName: string;
    content: string;
    task: string;
    history?: Array<{ role: "user" | "assistant"; content: string }>;
  }): Promise<{ analysis: string; provider?: string }> {
    const res = await authFetch("/api/tools/document", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    return parseJson(res);
  },

  async translateText(input: {
    text: string;
    sourceLang: string;
    targetLang: string;
    tone: string;
    variation?: number;
  }): Promise<{ translation: string; provider?: string }> {
    const res = await authFetch("/api/tools/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    return parseJson(res);
  },

  async generateImage(input: {
    prompt: string;
    aspectRatio: string;
    style: string;
    lighting?: string;
  }): Promise<{ imageUrl: string; mimeType: string; aspectRatio: string; prompt: string }> {
    const res = await authFetch("/api/tools/generate-image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    return parseJson(res);
  },

  async streamChat(
    payload: {
      conversationId?: string;
      prompt: string;
      mode: ReasoningMode;
      language?: ResponseLanguage;
      answerLength?: AnswerLength;
      useKnowledge: boolean;
      replaceFromMessageId?: string;
      skipUserAppend?: boolean;
      history?: Array<{ role: "user" | "assistant"; content: string }>;
    },
    handlers: {
      onMeta?: (meta: {
        conversationId: string;
        userMessage: ChatMessage;
        title: string;
        mode: ReasoningMode;
        provider: string;
        ephemeral?: boolean;
      }) => void;
      onCitations?: (citations: CitationItem[]) => void;
      onDelta?: (text: string) => void;
      onDone?: (done: {
        assistantMessage: ChatMessage;
        conversation: ConversationDetail;
        ephemeral?: boolean;
      }) => void;
      onError?: (errorMessage: string) => void;
    },
    signal?: AbortSignal,
  ): Promise<void> {
    const response = await authFetch("/api/chat/stream", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal,
    });

    if (!response.ok) {
      const errBody = await response.json().catch(() => ({}));
      throw new Error(
        typeof errBody?.error === "string"
          ? errBody.error
          : `Chat request failed (${response.status})`,
      );
    }

    if (!response.body) {
      throw new Error("Streaming response body is unavailable.");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    const dispatchBlock = (block: string) => {
      const lines = block.split("\n");
      let eventName = "message";
      let dataLine = "";

      for (const line of lines) {
        if (line.startsWith("event:")) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith("data:")) {
          dataLine += line.slice(5).trim();
        }
      }

      if (!dataLine) return;

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(dataLine) as Record<string, unknown>;
      } catch {
        return;
      }

      if (eventName === "meta") {
        handlers.onMeta?.(
          parsed as {
            conversationId: string;
            userMessage: ChatMessage;
            title: string;
            mode: ReasoningMode;
            provider: string;
            ephemeral?: boolean;
          },
        );
      } else if (eventName === "citations") {
        handlers.onCitations?.((parsed.citations as CitationItem[]) || []);
      } else if (eventName === "delta" && typeof parsed.text === "string") {
        handlers.onDelta?.(parsed.text);
      } else if (eventName === "done") {
        handlers.onDone?.(
          parsed as {
            assistantMessage: ChatMessage;
            conversation: ConversationDetail;
            ephemeral?: boolean;
          },
        );
      } else if (eventName === "error") {
        const message =
          typeof parsed.error === "string"
            ? parsed.error
            : "An error occurred while generating the response.";
        handlers.onError?.(message);
      }
    };

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const parts = buffer.split("\n\n");
      buffer = parts.pop() || "";
      for (const part of parts) {
        if (part.trim()) {
          dispatchBlock(part);
        }
      }
    }

    if (buffer.trim()) {
      dispatchBlock(buffer);
    }
  },
};
