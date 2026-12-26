import { useRef, useState, type DragEvent } from "react";
import {
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Upload,
} from "lucide-react";
import { aivoApi } from "../../services/api.ts";
import { useToolsStatus } from "../../hooks/useToolsStatus.ts";
import type { WorkspaceView } from "../../types/index.ts";
import { AlertBanner } from "../common/AlertBanner.tsx";
import { Button } from "../common/Button.tsx";
import { EmptyState } from "../common/EmptyState.tsx";
import { LoadingSkeleton } from "../common/LoadingSkeleton.tsx";
import { MarkdownView } from "../chat/MarkdownView.tsx";
import { ToolWorkspaceShell } from "./ToolWorkspaceShell.tsx";

interface DocumentWorkspaceProps {
  onNavigate?: (view: WorkspaceView) => void;
}

const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_EXTENSIONS = [".pdf", ".docx", ".txt"];

interface UploadedDocMeta {
  fileName: string;
  fileType: "pdf" | "docx" | "txt";
  sizeBytes: number;
  pageCount?: number;
  wordCount: number;
  charCount: number;
  extractedText: string;
  previewText: string;
}

interface QAEntry {
  id: string;
  role: "user" | "assistant";
  content: string;
}

const ANALYSIS_PRESETS = [
  "Provide a clear executive summary and 5 key takeaways.",
  "Extract all action items, owners, and deadlines.",
  "List risks, open questions, or contradictions.",
  "Explain this document in simple, everyday language.",
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DocumentWorkspace({ onNavigate }: DocumentWorkspaceProps) {
  const { status } = useToolsStatus();
  const [docMeta, setDocMeta] = useState<UploadedDocMeta | null>(null);
  const [manualText, setManualText] = useState("");
  const [showManualInput, setShowManualInput] = useState(false);
  const [showPreviewText, setShowPreviewText] = useState(false);

  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadStage, setUploadStage] = useState<string>("");
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [summary, setSummary] = useState("");
  const [question, setQuestion] = useState("");
  const [qaEntries, setQaEntries] = useState<QAEntry[]>([]);

  const inputRef = useRef<HTMLInputElement | null>(null);

  const activeContent = docMeta?.extractedText || manualText.trim();
  const activeFileName = docMeta?.fileName || "Pasted text";

  const validateFile = (file: File): string | null => {
    const lower = file.name.toLowerCase();
    const validExt = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
    if (!validExt) {
      return `Unsupported file "${file.name}". Please upload a PDF, DOCX, or TXT file.`;
    }
    if (file.size === 0) {
      return `"${file.name}" is empty.`;
    }
    if (file.size > MAX_DOCUMENT_BYTES) {
      return `"${file.name}" (${formatBytes(file.size)}) exceeds the 10 MB limit.`;
    }
    return null;
  };

  const handleUploadFile = async (file: File | undefined) => {
    if (!file) return;
    const validationError = validateFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    setSummary("");
    setQaEntries([]);
    setUploadProgress(5);
    setUploadStage(`Uploading ${file.name}...`);

    try {
      const response = await aivoApi.uploadDocumentWithProgress(
        file,
        {
          autoAnalyze: true,
          task: ANALYSIS_PRESETS[0],
        },
        (percent) => {
          setUploadProgress(percent);
          if (percent >= 100) {
            setUploadStage("Extracting text and generating summary...");
          }
        },
      );

      setDocMeta(response.document);
      setManualText("");
      setShowManualInput(false);
      setSummary(response.analysis);
      setShowPreviewText(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to process uploaded document.");
    } finally {
      setUploadProgress(null);
      setUploadStage("");
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    void handleUploadFile(file);
  };

  const handleGenerateSummary = async () => {
    if (!activeContent || isSummarizing) return;
    setError(null);
    setIsSummarizing(true);
    try {
      const result = await aivoApi.analyzeDocument({
        fileName: activeFileName,
        content: activeContent,
        task: ANALYSIS_PRESETS[0],
      });
      setSummary(result.analysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Document summary failed.");
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleAsk = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || !activeContent || isAsking) return;

    setError(null);
    setQuestion("");

    const userMsg: QAEntry = { id: `dq_u_${Date.now()}`, role: "user", content: trimmed };
    const nextHistory = [...qaEntries, userMsg];
    setQaEntries(nextHistory);
    setIsAsking(true);

    try {
      const result = await aivoApi.analyzeDocument({
        fileName: activeFileName,
        content: activeContent,
        task: trimmed,
        history: qaEntries.slice(-6).map((q) => ({ role: q.role, content: q.content })),
      });
      setQaEntries((prev) => [
        ...prev,
        { id: `dq_a_${Date.now()}`, role: "assistant", content: result.analysis },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to answer document question.");
    } finally {
      setIsAsking(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const clearAll = () => {
    setDocMeta(null);
    setManualText("");
    setSummary("");
    setQuestion("");
    setQaEntries([]);
    setError(null);
    setShowPreviewText(false);
    if (inputRef.current) inputRef.current.value = "";
  };

  const serviceNotice =
    status && !status.documentParser.ready
      ? {
          tone: "warning" as const,
          title: "AI document analysis requires an AI API key",
          detail: status.documentParser.note,
        }
      : null;

  return (
    <ToolWorkspaceShell
      activeToolId="document"
      title="AI Document Assistant"
      description="Upload a PDF, DOCX, or TXT file (up to 10 MB) or paste text for extraction, AI summaries, and interactive Q&A."
      serviceTag={status?.documentParser.ready ? "PDF, DOCX, TXT ready" : undefined}
      serviceNotice={serviceNotice}
      onNavigate={onNavigate}
      maxWidthClass="max-w-6xl"
      headerActions={
        <Button variant="ghost" size="sm" onClick={clearAll}>
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset</span>
        </Button>
      }
    >
      {error && (
        <AlertBanner tone="error" message={error} onDismiss={() => setError(null)} />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Drag-and-Drop Upload + File Preview */}
        <div className="lg:col-span-5 space-y-4">
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
            className="hidden"
            onChange={(e) => void handleUploadFile(e.target.files?.[0])}
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`rounded-2xl border-2 border-dashed p-6 text-center transition-all ${
              isDragging
                ? "border-[#4F6EF7] bg-[#4F6EF7]/10 scale-[1.01]"
                : "border-slate-300 dark:border-white/15 bg-white dark:bg-[#121722] hover:border-[#4F6EF7]/60"
            }`}
          >
            <div className="mx-auto h-12 w-12 rounded-2xl bg-teal-500/12 text-teal-600 dark:text-teal-400 flex items-center justify-center mb-3">
              <Upload className="h-5 w-5" />
            </div>
            <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              {isDragging ? "Drop your document here" : "Drag & drop a document"}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Supports PDF, DOCX, and TXT · Max 10 MB
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={() => inputRef.current?.click()}
                disabled={uploadProgress !== null}
              >
                Choose file
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowManualInput((prev) => !prev)}
              >
                {showManualInput ? "Hide text box" : "Paste text instead"}
              </Button>
            </div>
          </div>

          {uploadProgress !== null && (
            <div className="rounded-xl p-4 bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-200">
                <span className="truncate">{uploadStage || "Processing..."}</span>
                <span className="tabular-nums shrink-0">{uploadProgress}%</span>
              </div>
              <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                <div
                  style={{ width: `${uploadProgress}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-teal-500 to-[#4F6EF7] transition-all duration-200"
                />
              </div>
            </div>
          )}

          {docMeta && (
            <div className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 overflow-hidden">
              <div className="p-4 flex items-start gap-3">
                <div className="h-10 w-10 rounded-xl bg-teal-500/12 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                  <FileText className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {docMeta.fileName}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span className="uppercase">{docMeta.fileType}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatBytes(docMeta.sizeBytes)}</span>
                    {docMeta.pageCount && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          {docMeta.pageCount} {docMeta.pageCount === 1 ? "page" : "pages"}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{docMeta.wordCount.toLocaleString()} words</span>
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-200 dark:border-white/8">
                <button
                  type="button"
                  onClick={() => setShowPreviewText((prev) => !prev)}
                  className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/4 cursor-pointer"
                >
                  <span>Extracted text preview</span>
                  {showPreviewText ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
                {showPreviewText && (
                  <pre className="px-4 pb-4 max-h-60 overflow-y-auto aivo-scroll text-xs leading-relaxed text-slate-600 dark:text-slate-400 whitespace-pre-wrap font-sans">
                    {docMeta.previewText}
                    {docMeta.charCount > docMeta.previewText.length ? "\n\n..." : ""}
                  </pre>
                )}
              </div>
            </div>
          )}

          {showManualInput && (
            <div className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 p-4 space-y-3">
              <textarea
                rows={7}
                value={manualText}
                onChange={(e) => {
                  setDocMeta(null);
                  setManualText(e.target.value);
                }}
                placeholder="Paste text, notes, or report sections here..."
                className="w-full rounded-xl p-3 text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-white/8 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-teal-500 resize-y aivo-scroll"
              />
              <div className="flex justify-end gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setManualText("")}
                  disabled={!manualText}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Clear</span>
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => void handleGenerateSummary()}
                  disabled={!manualText.trim() || isSummarizing}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{isSummarizing ? "Generating..." : "Generate summary"}</span>
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: AI Summary & Interactive Document Q&A */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 p-6 min-h-[220px]">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-slate-100 dark:border-white/6">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  AI Document Summary
                </h2>
                {docMeta && (
                  <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {docMeta.fileName}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={!activeContent || isSummarizing || uploadProgress !== null}
                  onClick={() => void handleGenerateSummary()}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isSummarizing ? "animate-spin" : ""}`} />
                  <span>{summary ? "Regenerate" : "Generate"}</span>
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={!summary}
                  onClick={() => void handleCopy("doc_summary", summary)}
                >
                  {copiedId === "doc_summary" ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedId === "doc_summary" ? "Copied" : "Copy"}</span>
                </Button>
              </div>
            </div>

            {uploadProgress !== null || isSummarizing ? (
              <LoadingSkeleton variant="lines" count={4} />
            ) : summary ? (
              <div className="min-w-0 aivo-break-anywhere">
                <MarkdownView content={summary} />
              </div>
            ) : (
              <EmptyState
                compact
                icon={<FileText className="h-5 w-5" />}
                title="Ready for document analysis"
                description="Upload a PDF, DOCX, or TXT document to automatically extract its text and generate a structured summary."
              />
            )}
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 p-5 space-y-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Ask questions about this document
              </h2>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {ANALYSIS_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    disabled={!activeContent || isAsking}
                    onClick={() => void handleAsk(preset)}
                    className="text-xs px-2.5 min-h-[34px] sm:min-h-0 sm:py-1 rounded-lg bg-slate-100 dark:bg-white/6 text-slate-600 dark:text-slate-300 hover:text-teal-600 dark:hover:text-teal-300 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed transition-colors"
                  >
                    {preset.split(" ").slice(0, 4).join(" ")}...
                  </button>
                ))}
              </div>
            </div>

            {qaEntries.length > 0 && (
              <div className="space-y-3 max-h-96 overflow-y-auto aivo-scroll pr-1">
                {qaEntries.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-xl px-4 py-3 text-sm min-w-0 aivo-break-anywhere ${
                      item.role === "user"
                        ? "bg-[#4F6EF7]/12 border border-[#4F6EF7]/25 text-slate-900 dark:text-slate-100 ml-3 sm:ml-6"
                        : "bg-slate-50 dark:bg-[#0E131D] border border-slate-200 dark:border-white/8 mr-3 sm:mr-6"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {item.role === "user" ? "Question" : "AIVO AI"}
                      </span>
                      {item.role === "assistant" && (
                        <button
                          type="button"
                          onClick={() => void handleCopy(item.id, item.content)}
                          className="inline-flex items-center gap-1 min-h-[32px] sm:min-h-0 text-[11px] text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                        >
                          {copiedId === item.id ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          <span>{copiedId === item.id ? "Copied" : "Copy"}</span>
                        </button>
                      )}
                    </div>
                    {item.role === "assistant" ? (
                      <MarkdownView content={item.content} />
                    ) : (
                      <p>{item.content}</p>
                    )}
                  </div>
                ))}

                {isAsking && (
                  <div className="text-xs text-slate-500 dark:text-slate-400 px-2">
                    Analyzing document...
                  </div>
                )}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleAsk(question);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                disabled={!activeContent || isAsking}
                placeholder={
                  activeContent
                    ? `Ask a question about ${activeFileName}...`
                    : "Upload a document first to ask questions..."
                }
                className="flex-1 min-w-0 h-11 sm:h-10 px-3.5 rounded-xl text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-teal-500 disabled:opacity-50"
              />
              <Button
                variant="primary"
                type="submit"
                disabled={!activeContent || !question.trim() || isAsking}
              >
                <ArrowUp className="h-4 w-4" />
                <span className="hidden sm:inline">Ask</span>
              </Button>
            </form>
          </div>
        </div>
      </div>
    </ToolWorkspaceShell>
  );
}
