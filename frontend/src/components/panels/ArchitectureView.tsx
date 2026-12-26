import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Compass,
  Cpu,
  Database,
  FileText,
  FolderTree,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
} from "lucide-react";
import { aivoApi } from "../../services/api.ts";
import type {
  AdapterItem,
  ArchitectureInfo,
  IntegrationConnectionState,
  IntegrationStatusResponse,
  RagQueryResponse,
  UploadedDocumentMetadataItem,
} from "../../types/index.ts";
import { MarkdownView } from "../chat/MarkdownView.tsx";
import { AlertBanner } from "../common/AlertBanner.tsx";
import { EmptyState } from "../common/EmptyState.tsx";
import { LoadingSkeleton } from "../common/LoadingSkeleton.tsx";

function formatStatusLabel(state: IntegrationConnectionState): string {
  switch (state) {
    case "connected":
      return "Connected";
    case "configured_untested":
      return "Configured · Untested";
    case "error":
      return "Connection Error";
    default:
      return "Not Configured";
  }
}

function formatStatusTone(state: IntegrationConnectionState): string {
  switch (state) {
    case "connected":
      return "text-emerald-700 dark:text-emerald-300";
    case "configured_untested":
      return "text-amber-700 dark:text-amber-300";
    case "error":
      return "text-red-700 dark:text-red-300";
    default:
      return "text-slate-500 dark:text-slate-400";
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function AdapterSection({
  title,
  subtitle,
  icon: Icon,
  items,
}: {
  title: string;
  subtitle: string;
  icon: typeof Cpu;
  items: AdapterItem[];
}) {
  return (
    <section className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/8 overflow-hidden">
      <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-white/8 flex items-start gap-3">
        <div className="h-9 w-9 rounded-lg bg-slate-100 dark:bg-white/6 flex items-center justify-center text-[#4F6EF7] shrink-0">
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            {title}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
        </div>
      </div>

      <div className="divide-y divide-slate-200 dark:divide-white/6">
        {items.map((adapter) => (
          <div
            key={adapter.id}
            className="px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                <span>{adapter.name}</span>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span
                  className={
                    adapter.active
                      ? "text-xs font-medium text-emerald-700 dark:text-emerald-300"
                      : adapter.configured
                        ? "text-xs font-medium text-amber-700 dark:text-amber-300"
                        : "text-xs font-normal text-slate-500 dark:text-slate-400"
                  }
                >
                  {adapter.active
                    ? "Active"
                    : adapter.configured
                      ? "Configured (Needs Verification)"
                      : "Not Configured"}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {adapter.role}
              </p>
            </div>

            {adapter.envVars.length > 0 && (
              <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 min-w-0 aivo-break-anywhere sm:shrink-0">
                {adapter.envVars.join(" · ")}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

export function ArchitectureView() {
  const [info, setInfo] = useState<ArchitectureInfo | null>(null);
  const [integrations, setIntegrations] = useState<IntegrationStatusResponse | null>(null);
  const [docMetadata, setDocMetadata] = useState<UploadedDocumentMetadataItem[]>([]);
  const [metadataStore, setMetadataStore] = useState<"memory" | "mongodb">("memory");
  const [error, setError] = useState<string | null>(null);

  const [testingMongo, setTestingMongo] = useState(false);
  const [testingPinecone, setTestingPinecone] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [ragQuery, setRagQuery] = useState("");
  const [ragLoading, setRagLoading] = useState(false);
  const [ragError, setRagError] = useState<string | null>(null);
  const [ragResult, setRagResult] = useState<RagQueryResponse | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [archData, integrationData, docMetaData] = await Promise.all([
        aivoApi.getArchitecture(),
        aivoApi.getIntegrationsStatus(),
        aivoApi.listUploadedDocumentMetadata(),
      ]);
      setInfo(archData);
      setIntegrations(integrationData);
      setDocMetadata(docMetaData.documents);
      setMetadataStore(docMetaData.store);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load architecture and integration status.");
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleRefreshAll = async () => {
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  };

  const handleTestMongo = async () => {
    setTestingMongo(true);
    try {
      const mongoStatus = await aivoApi.testMongoConnection();
      setIntegrations((prev) => (prev ? { ...prev, mongodb: mongoStatus } : prev));
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "MongoDB connection test failed.");
    } finally {
      setTestingMongo(false);
    }
  };

  const handleTestPinecone = async () => {
    setTestingPinecone(true);
    try {
      const pineconeStatus = await aivoApi.testPineconeConnection();
      setIntegrations((prev) => (prev ? { ...prev, pinecone: pineconeStatus } : prev));
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pinecone connection test failed.");
    } finally {
      setTestingPinecone(false);
    }
  };

  const handleRunRagQuery = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = ragQuery.trim();
    if (!trimmed) return;

    setRagLoading(true);
    setRagError(null);
    try {
      const res = await aivoApi.runRagQuery(trimmed, 4);
      setRagResult(res);
    } catch (err) {
      setRagError(err instanceof Error ? err.message : "Failed to execute RAG query.");
    } finally {
      setRagLoading(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto aivo-scroll px-4 md:px-8 py-8">
      <div className="mx-auto max-w-5xl space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl md:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Database, Vector Search &amp; Architecture
            </h1>
            <p className="mt-2 text-sm md:text-[15px] text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
              Live connection verification for MongoDB persistence and Pinecone RAG indexing. Both adapters run cleanly on in-memory development stores until server-side credentials are configured and verified.
            </p>
          </div>

          <button
            type="button"
            onClick={handleRefreshAll}
            disabled={refreshing}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121722] px-3.5 min-h-[40px] sm:min-h-0 sm:py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/6 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh Status
          </button>
        </div>

        {error && (
          <AlertBanner tone="error" message={error} onDismiss={() => setError(null)} />
        )}

        {integrations?.developmentModeActive && (
          <AlertBanner
            tone="warning"
            title="Development Mode Active"
            message={
              !integrations.mongodb.connected && !integrations.pinecone.connected
                ? "MongoDB and Pinecone are not yet verified. AIVO AI is safely using in-memory repositories and local vector search so all chats, preferences, and document uploads continue working without database errors."
                : !integrations.mongodb.connected
                  ? "MongoDB is not yet verified; persistence is using the in-memory repository fallback."
                  : "Pinecone is not yet verified; semantic retrieval is using the local vector store fallback."
            }
          />
        )}

        {!info || !integrations ? (
          <LoadingSkeleton variant="panel" count={3} />
        ) : (
          <div className="space-y-6">
            {/* Live MongoDB & Pinecone Verification Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* MongoDB Card */}
              <section className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/8 p-4 sm:p-6 flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="h-10 w-10 rounded-xl bg-slate-100 dark:bg-white/6 flex items-center justify-center text-[#4F6EF7] shrink-0">
                        <Database className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                          MongoDB Persistence
                        </h2>
                        <div className={`text-xs font-medium mt-0.5 flex items-center gap-1.5 ${formatStatusTone(integrations.mongodb.status)}`}>
                          {integrations.mongodb.connected ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                          )}
                          <span>{formatStatusLabel(integrations.mongodb.status)}</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleTestMongo}
                      disabled={testingMongo}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#4F6EF7] hover:bg-[#3B5BDB] text-white px-3 min-h-[38px] sm:min-h-0 sm:py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
                    >
                      {testingMongo && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Test MongoDB
                    </button>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {integrations.mongodb.message}
                  </p>

                  {integrations.mongodb.error && (
                    <div className="rounded-xl p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-500/30 text-xs text-red-700 dark:text-red-200 font-mono break-words">
                      {integrations.mongodb.error}
                    </div>
                  )}

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                    <div className="rounded-xl bg-slate-50 dark:bg-white/3 p-3 border border-slate-200/70 dark:border-white/6 min-w-0">
                      <dt className="text-slate-500 dark:text-slate-400">Active Store</dt>
                      <dd className="mt-1 font-mono font-medium text-slate-900 dark:text-slate-100 aivo-break-anywhere">
                        {integrations.mongodb.activeRuntimeStore}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-slate-50 dark:bg-white/3 p-3 border border-slate-200/70 dark:border-white/6 min-w-0">
                      <dt className="text-slate-500 dark:text-slate-400">Database &amp; Ping</dt>
                      <dd className="mt-1 font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums aivo-break-anywhere">
                        {integrations.mongodb.databaseName}
                        {integrations.mongodb.latencyMs !== null ? ` · ${integrations.mongodb.latencyMs} ms` : ""}
                      </dd>
                    </div>
                  </dl>

                  <div>
                    <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                      Collections Schema
                    </div>
                    <div className="font-mono text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {integrations.mongodb.collections.join(" · ")}
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-200 dark:border-white/8 pt-4">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                    Setup Instructions (.env / Server Secrets)
                  </div>
                  <ol className="space-y-1 text-xs text-slate-600 dark:text-slate-400 list-decimal list-inside">
                    {integrations.setupInstructions.mongodb.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                </div>
              </section>

              {/* Pinecone Card */}
              <section className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/8 p-4 sm:p-6 flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="h-10 w-10 rounded-xl bg-slate-100 dark:bg-white/6 flex items-center justify-center text-[#4F6EF7] shrink-0">
                        <Compass className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                          Pinecone Vector RAG
                        </h2>
                        <div className={`text-xs font-medium mt-0.5 flex items-center gap-1.5 ${formatStatusTone(integrations.pinecone.status)}`}>
                          {integrations.pinecone.connected ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                          )}
                          <span>{formatStatusLabel(integrations.pinecone.status)}</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleTestPinecone}
                      disabled={testingPinecone}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#4F6EF7] hover:bg-[#3B5BDB] text-white px-3 min-h-[38px] sm:min-h-0 sm:py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
                    >
                      {testingPinecone && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Test Pinecone
                    </button>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {integrations.pinecone.message}
                  </p>

                  {integrations.pinecone.error && (
                    <div className="rounded-xl p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-500/30 text-xs text-red-700 dark:text-red-200 font-mono break-words">
                      {integrations.pinecone.error}
                    </div>
                  )}

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                    <div className="rounded-xl bg-slate-50 dark:bg-white/3 p-3 border border-slate-200/70 dark:border-white/6 min-w-0">
                      <dt className="text-slate-500 dark:text-slate-400">Active Vector Store</dt>
                      <dd className="mt-1 font-mono font-medium text-slate-900 dark:text-slate-100 aivo-break-anywhere">
                        {integrations.pinecone.activeRuntimeStore}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-slate-50 dark:bg-white/3 p-3 border border-slate-200/70 dark:border-white/6 min-w-0">
                      <dt className="text-slate-500 dark:text-slate-400">Index · Vectors</dt>
                      <dd className="mt-1 font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums aivo-break-anywhere">
                        {integrations.pinecone.indexName}
                        {integrations.pinecone.totalVectorCount !== null
                          ? ` · ${integrations.pinecone.totalVectorCount} vecs`
                          : ""}
                      </dd>
                    </div>
                  </dl>

                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono aivo-break-anywhere">
                    Namespace: {integrations.pinecone.namespace} · Embedding: {integrations.pinecone.embeddingProvider}
                    {integrations.pinecone.dimension !== null ? ` (${integrations.pinecone.dimension}d)` : ""}
                  </div>
                </div>

                <div className="border-t border-slate-200 dark:border-white/8 pt-4">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                    Setup Instructions (.env / Server Secrets)
                  </div>
                  <ol className="space-y-1 text-xs text-slate-600 dark:text-slate-400 list-decimal list-inside">
                    {integrations.setupInstructions.pinecone.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                </div>
              </section>
            </div>

            {/* Interactive RAG Retrieval Tester */}
            <section className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/8 p-6 space-y-4">
              <div className="flex items-start gap-3">
                <div className="h-9 w-9 rounded-lg bg-slate-100 dark:bg-white/6 flex items-center justify-center text-[#4F6EF7] shrink-0">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    Retrieval-Augmented Generation (RAG) Tester
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Query indexed knowledge and uploaded documents via {integrations.pinecone.connected ? "Pinecone semantic vectors" : "the local development vector fallback"}.
                  </p>
                </div>
              </div>

              <form onSubmit={handleRunRagQuery} className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={ragQuery}
                    onChange={(e) => setRagQuery(e.target.value)}
                    placeholder="Ask a question across your uploaded documents and knowledge library..."
                    className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/4 pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#4F6EF7]/40"
                  />
                </div>
                <button
                  type="submit"
                  disabled={ragLoading || !ragQuery.trim()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#4F6EF7] hover:bg-[#3B5BDB] text-white px-4 min-h-[42px] sm:min-h-0 sm:py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
                >
                  {ragLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Run RAG Query
                </button>
              </form>

              {ragError && (
                <AlertBanner tone="error" message={ragError} onDismiss={() => setRagError(null)} />
              )}

              {ragResult && (
                <div className="rounded-xl border border-slate-200 dark:border-white/8 bg-slate-50/70 dark:bg-white/3 p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      Vector backend:{" "}
                      <strong className="font-mono text-slate-800 dark:text-slate-200">
                        {ragResult.vectorBackend}
                      </strong>{" "}
                      · Model provider:{" "}
                      <strong className="font-mono text-slate-800 dark:text-slate-200">
                        {ragResult.provider}
                      </strong>
                    </span>
                    <span className="tabular-nums">{ragResult.matches.length} matched chunks</span>
                  </div>

                  <div className="text-sm text-slate-800 dark:text-slate-100">
                    <MarkdownView content={ragResult.answer} />
                  </div>

                  {ragResult.matches.length > 0 && (
                    <div className="space-y-2 border-t border-slate-200 dark:border-white/8 pt-3">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Retrieved Context Chunks
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {ragResult.matches.map((match, idx) => (
                          <div
                            key={`${match.documentId}-${idx}`}
                            className="rounded-lg bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/8 p-3 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2 font-medium text-slate-900 dark:text-slate-100">
                              <span className="truncate">{match.title}</span>
                              <span className="font-mono text-[11px] text-[#4F6EF7] tabular-nums shrink-0">
                                {match.score.toFixed(3)}
                              </span>
                            </div>
                            <p className="text-slate-600 dark:text-slate-400 line-clamp-3 leading-relaxed">
                              {match.excerpt}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Uploaded Document Metadata Registry */}
            <section className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/8 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 dark:border-white/8 flex items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="h-9 w-9 rounded-lg bg-slate-100 dark:bg-white/6 flex items-center justify-center text-[#4F6EF7] shrink-0">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                      Uploaded Document Metadata
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Tracked PDF, DOCX, and TXT uploads stored in{" "}
                      <span className="font-mono">{metadataStore}</span> and indexed for RAG.
                    </p>
                  </div>
                </div>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                  {docMetadata.length} {docMetadata.length === 1 ? "file" : "files"}
                </span>
              </div>

              {docMetadata.length === 0 ? (
                <EmptyState
                  compact
                  icon={<FileText className="h-5 w-5" />}
                  title="No uploaded documents recorded yet"
                  description="Upload a PDF, DOCX, or TXT file in Document Analysis to persist its metadata and vector chunks automatically."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left border-collapse">
                    <thead className="bg-slate-50 dark:bg-white/3 text-xs text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="px-6 py-2.5 font-medium border-b border-slate-200 dark:border-white/6">File</th>
                        <th className="px-6 py-2.5 font-medium border-b border-slate-200 dark:border-white/6">Size &amp; Words</th>
                        <th className="px-6 py-2.5 font-medium border-b border-slate-200 dark:border-white/6">RAG Index</th>
                        <th className="px-6 py-2.5 font-medium border-b border-slate-200 dark:border-white/6">SHA-256</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/6">
                      {docMetadata.map((doc) => (
                        <tr key={doc.id} className="hover:bg-slate-50/70 dark:hover:bg-white/2">
                          <td className="px-6 py-3 text-xs font-medium text-slate-900 dark:text-slate-100">
                            <div>{doc.fileName}</div>
                            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 uppercase">
                              {doc.fileType}
                            </div>
                          </td>
                          <td className="px-6 py-3 text-xs text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                            {formatBytes(doc.sizeBytes)} · {doc.wordCount.toLocaleString()} words
                          </td>
                          <td className="px-6 py-3 text-xs whitespace-nowrap tabular-nums">
                            <span className={doc.pineconeIndexed ? "text-emerald-700 dark:text-emerald-300" : "text-slate-500 dark:text-slate-400"}>
                              {doc.pineconeIndexed ? `Pinecone (${doc.chunkCount} chunks)` : `Local RAG (${doc.chunkCount} chunks)`}
                            </span>
                          </td>
                          <td className="px-6 py-3 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {doc.sha256.slice(0, 12)}…
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <AdapterSection
              title="Language Model Layer"
              subtitle="Streaming response providers under backend/adapters/llm/"
              icon={Cpu}
              items={info.adapters.llm.adapters}
            />

            <AdapterSection
              title="Database Repository Layer"
              subtitle="User accounts, profiles, preferences, chat history, messages, and document metadata"
              icon={Database}
              items={info.adapters.database.adapters}
            />

            <AdapterSection
              title="Vector Store Layer"
              subtitle="Semantic retrieval and chunk indexing under backend/adapters/vector/"
              icon={Compass}
              items={info.adapters.vectorStore.adapters}
            />

            {/* Express Route Reference */}
            <section className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/8 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 dark:border-white/8 flex items-start gap-3">
                <div className="h-9 w-9 rounded-lg bg-slate-100 dark:bg-white/6 flex items-center justify-center text-[#4F6EF7] shrink-0">
                  <FolderTree className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    Backend API Endpoints
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Modular Express routers exposed by backend/app.ts
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead className="bg-slate-50 dark:bg-white/3 text-xs text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="px-6 py-2.5 font-medium border-b border-slate-200 dark:border-white/6">Method</th>
                      <th className="px-6 py-2.5 font-medium border-b border-slate-200 dark:border-white/6">Route</th>
                      <th className="px-6 py-2.5 font-medium border-b border-slate-200 dark:border-white/6">Purpose</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/6">
                    {info.endpoints.map((ep) => (
                      <tr key={`${ep.method}-${ep.path}`} className="hover:bg-slate-50/70 dark:hover:bg-white/2">
                        <td className="px-6 py-3 font-mono text-xs font-medium text-[#3B5BDB] dark:text-[#7A95FF] whitespace-nowrap">
                          {ep.method}
                        </td>
                        <td className="px-6 py-3 font-mono text-xs text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {ep.path}
                        </td>
                        <td className="px-6 py-3 text-xs text-slate-600 dark:text-slate-400">
                          {ep.description}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Clean Folder Layout Summary */}
            <section className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/8 p-6">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
                Repository Structure
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs font-mono text-slate-600 dark:text-slate-300 leading-6">
                <div>
                  <div className="font-sans font-semibold text-slate-900 dark:text-slate-100 mb-1.5">
                    Frontend (/frontend/src)
                  </div>
                  <div>components/brand/AivoLogo.tsx</div>
                  <div>components/layout/Sidebar.tsx, TopBar.tsx</div>
                  <div>components/chat/WelcomeScreen, ChatThread, Composer</div>
                  <div>components/panels/KnowledgeView, ArchitectureView</div>
                  <div>hooks/useTheme, useConversations, useUserPreferences</div>
                  <div>services/api.ts</div>
                </div>
                <div>
                  <div className="font-sans font-semibold text-slate-900 dark:text-slate-100 mb-1.5">
                    Backend (/backend)
                  </div>
                  <div>config/env.ts</div>
                  <div>adapters/llm/geminiProvider.ts, openaiProvider.ts</div>
                  <div>adapters/database/mongoClient.ts, mongoRepository.ts, memoryRepository.ts</div>
                  <div>adapters/vector/pineconeClient.ts, pineconeVectorStore.ts, memoryVectorStore.ts</div>
                  <div>services/databaseService.ts, embeddingService.ts, ragService.ts</div>
                  <div>routes/chat, conversations, knowledge, tools, integrations, health</div>
                </div>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
