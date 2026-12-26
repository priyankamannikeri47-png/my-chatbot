# AIVO AI — MongoDB & Pinecone Setup Guide

AIVO AI runs out of the box in **development mode** using an in-memory repository and local keyword chunk index, while keeping full **MongoDB** and **Pinecone (RAG)** adapters ready to activate with environment variables.

The backend **never reports MongoDB or Pinecone as connected** until valid credentials are configured in server secrets and a live connection test passes.

---

## 1. MongoDB Configuration

### Collections & Indexes Prepared
When MongoDB is activated (`DB_PROVIDER=mongodb`) and verified, `backend/adapters/database/mongoClient.ts` automatically creates unique and query indexes on:

1. `users` — User accounts (`id`, unique `email`, `authProvider`, `status`, `lastLoginAt`)
2. `user_profiles` — Display profiles (`userId`, `name`, `role`, `bio`, `accentColor`)
3. `user_preferences` — Workspace preferences (`userId`, `theme`, `defaultMode`, `defaultLanguage`, `defaultAnswerLength`, `defaultUseKnowledge`, `voiceAutoSpeak`, `compactMessages`)
4. `conversations` — Chat history (`id`, `userId`, `title`, `mode`, `pinned`, `messageCount`, `lastMessagePreview`)
5. `messages` — Individual chat messages (`id`, `conversationId`, `role`, `content`, `citations`, `createdAt`)
6. `uploaded_documents` — Metadata for uploaded PDF, DOCX, and TXT files (`id`, `userId`, `fileName`, `fileType`, `sizeBytes`, `sha256`, `pineconeIndexed`, `chunkCount`, `embeddingModel`)
7. `knowledge_documents` — Document Library notes indexed for RAG

### Environment Variables (Server-Side Only)
Add these to your server secrets (never expose `MONGODB_URI` to the frontend):

```env
DB_PROVIDER=mongodb
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/?retryWrites=true&w=majority
MONGODB_DB_NAME=aivo_ai
```

### Testing MongoDB
- Start the app and navigate to **Architecture** in the sidebar (or call `POST /api/integrations/mongodb/test`).
- Click **Test MongoDB Connection** to verify `ping`, inspect latency, and ensure collection indexes.

---

## 2. Pinecone Vector Store & RAG Configuration

### How the RAG Pipeline Works
1. **Chunking:** Documents uploaded via AI Document Assistant (`POST /api/tools/document/upload`) or added to Document Library (`POST /api/knowledge`) are split into overlapping text chunks (`backend/adapters/vector/pineconeVectorStore.ts`).
2. **Embeddings:** `backend/services/embeddingService.ts` generates dense embeddings using `gemini-embedding-2` (default) or OpenAI `text-embedding-3-small`.
3. **Storage & Semantic Search:** Vectors and chunk metadata are upserted into your Pinecone namespace and queried on chat turns or via `POST /api/integrations/rag/query`.
4. **Grounded Generation:** `backend/services/ragService.ts` augments prompts with matching passages and attaches source citations.

### Environment Variables (Server-Side Only)
Create a Pinecone serverless index matching your embedding vector dimensions (default `3072` for `gemini-embedding-2`, or set `EMBEDDING_DIMENSIONS=1536` to match a `1536`-dimension index):

```env
VECTOR_PROVIDER=pinecone
PINECONE_API_KEY=your-pinecone-api-key
PINECONE_INDEX=aivo-knowledge
PINECONE_NAMESPACE=aivo-default
EMBEDDING_PROVIDER=auto
EMBEDDING_DIMENSIONS=
```

Also ensure `GEMINI_API_KEY` or `OPENAI_API_KEY` is configured so the backend can generate embeddings.

### Testing Pinecone & RAG
- Open **Architecture** in AIVO AI and click **Test Pinecone Index** (`POST /api/integrations/pinecone/test`).
- Use the **Test RAG Retrieval** panel (`POST /api/integrations/rag/query`) to verify chunk retrieval and cited answers.
