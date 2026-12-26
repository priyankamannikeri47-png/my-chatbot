import { useEffect, useState } from "react";
import { BookOpen, Plus, Search, Trash2 } from "lucide-react";
import { aivoApi } from "../../services/api.ts";
import type { KnowledgeDocument, VectorSearchMatch } from "../../types/index.ts";
import { AlertBanner } from "../common/AlertBanner.tsx";
import { Button } from "../common/Button.tsx";
import { EmptyState } from "../common/EmptyState.tsx";
import { LoadingSkeleton } from "../common/LoadingSkeleton.tsx";
import { Modal } from "../common/Modal.tsx";

const KNOWLEDGE_IMAGE_PATH = "/src/assets/images/aivo_knowledge_abstract_1798264712579.jpg";

export function KnowledgeView() {
  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);

  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<VectorSearchMatch[] | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Product");
  const [content, setContent] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const loadDocuments = async () => {
    setLoadError(null);
    try {
      const docs = await aivoApi.listKnowledge();
      setDocuments(docs);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Could not load knowledge documents.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadDocuments();
  }, []);

  const handleRunSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setMatches(null);
      return;
    }
    setIsSearching(true);
    try {
      const result = await aivoApi.searchKnowledge(trimmed);
      setMatches(result);
    } finally {
      setIsSearching(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!title.trim() || !content.trim()) {
      setFormError("Please enter both a title and content.");
      return;
    }
    setIsSaving(true);
    try {
      const created = await aivoApi.addKnowledge({
        title: title.trim(),
        category: category.trim() || "General",
        content: content.trim(),
      });
      setDocuments((prev) => [created, ...prev]);
      setTitle("");
      setCategory("Product");
      setContent("");
      setIsAddOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save note.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    await aivoApi.deleteKnowledge(id);
    setDocuments((prev) => prev.filter((doc) => doc.id !== id));
    setMatches((prev) => (prev ? prev.filter((m) => m.documentId !== id) : null));
  };

  return (
    <div className="flex-1 overflow-y-auto aivo-scroll px-4 md:px-8 py-8">
      <div className="mx-auto max-w-5xl space-y-8">
        {/* Editorial Header Banner */}
        <div className="grid grid-cols-1 md:grid-cols-12 rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121722] items-stretch">
          <div className="md:col-span-7 p-6 md:p-8 flex flex-col justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl md:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white text-balance">
                Workspace Knowledge Base
              </h1>
              <p className="mt-2 text-sm md:text-[15px] leading-relaxed text-slate-600 dark:text-slate-400">
                Store notes, specs, and brand context that AIVO AI retrieves during conversations when Context mode is active. Backed by a pluggable vector store adapter ready for Pinecone.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary" onClick={() => setIsAddOpen(true)}>
                <Plus className="h-4 w-4" />
                <span>Add context note</span>
              </Button>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {documents.length} {documents.length === 1 ? "document" : "documents"} indexed
              </span>
            </div>
          </div>

          <div className="md:col-span-5 relative min-h-[160px] bg-[#0D111A]">
            {!imageFailed ? (
              <img
                src={KNOWLEDGE_IMAGE_PATH}
                alt="Layered translucent glass plates symbolizing structured knowledge retrieval"
                referrerPolicy="no-referrer"
                onError={() => setImageFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#0F172A] to-[#1E293B]" />
            )}
          </div>
        </div>

        {loadError && (
          <AlertBanner
            tone="error"
            message={loadError}
            onDismiss={() => setLoadError(null)}
          />
        )}

        {/* Retrieval Test Bar */}
        <form onSubmit={handleRunSearch} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (!e.target.value.trim()) setMatches(null);
              }}
              placeholder="Test context retrieval (e.g. brand voice, MongoDB, Pinecone)..."
              aria-label="Test knowledge retrieval"
              className="w-full h-10 pl-10 pr-4 rounded-xl text-sm bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#4F6EF7]"
            />
          </div>
          <Button variant="secondary" type="submit" disabled={isSearching || !query.trim()}>
            {isSearching ? "Searching..." : "Test retrieval"}
          </Button>
        </form>

        {/* Retrieval Results */}
        {matches !== null && (
          <div className="space-y-3 pb-4 border-b border-slate-200 dark:border-white/8">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Retrieved matches ({matches.length})
              </h2>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setMatches(null);
                }}
                className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
              >
                Clear search
              </button>
            </div>
            {matches.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No indexed chunks matched that query. Try broader keywords or add a note below.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {matches.map((match, idx) => (
                  <div
                    key={`${match.documentId}-${idx}`}
                    className="rounded-xl p-4 bg-white dark:bg-[#121722] border border-[#4F6EF7]/30 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {match.title}
                      </span>
                      <span className="tabular-nums shrink-0">{match.category}</span>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {match.excerpt}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Documents List */}
        <section className="space-y-4">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Indexed notes
          </h2>

          {isLoading ? (
            <LoadingSkeleton variant="cards" count={4} />
          ) : documents.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="h-5 w-5" />}
              title="No knowledge notes yet"
              description="Add product docs, brand guidelines, or research notes to give AIVO AI grounded workspace context."
              action={
                <Button variant="primary" size="sm" onClick={() => setIsAddOpen(true)}>
                  Add first note
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {documents.map((doc) => (
                <article
                  key={doc.id}
                  className="rounded-xl p-5 bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/8 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 min-w-0 aivo-break-anywhere">
                        {doc.title}
                      </h3>
                      <button
                        type="button"
                        onClick={() => void handleDelete(doc.id)}
                        aria-label={`Delete ${doc.title}`}
                        className="h-9 w-9 sm:h-7 sm:w-7 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors shrink-0 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                      </button>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400 line-clamp-3">
                      {doc.content}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-500 tabular-nums pt-2 border-t border-slate-100 dark:border-white/6">
                    <span>{doc.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {doc.chunkCount} {doc.chunkCount === 1 ? "chunk" : "chunks"}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{new Date(doc.updatedAt).toLocaleDateString()}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Add Note Modal */}
        <Modal
          open={isAddOpen}
          title="Add knowledge context"
          description="Text is automatically chunked and indexed for conversation retrieval."
          onClose={() => setIsAddOpen(false)}
        >
          <form onSubmit={handleAdd} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Onboarding FAQ"
                maxLength={120}
                className="w-full h-10 px-3 rounded-lg text-sm bg-slate-50 dark:bg-[#0D111A] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4F6EF7]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Category
              </label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Product, Brand, Engineering..."
                maxLength={40}
                className="w-full h-10 px-3 rounded-lg text-sm bg-slate-50 dark:bg-[#0D111A] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4F6EF7]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Content
              </label>
              <textarea
                rows={5}
                required
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Paste reference notes, guidelines, or product details..."
                maxLength={16000}
                className="w-full px-3 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#0D111A] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4F6EF7] resize-y aivo-scroll"
              />
            </div>

            {formError && (
              <AlertBanner tone="error" message={formError} onDismiss={() => setFormError(null)} />
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" size="sm" onClick={() => setIsAddOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" type="submit" disabled={isSaving}>
                {isSaving ? "Indexing..." : "Save note"}
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    </div>
  );
}
