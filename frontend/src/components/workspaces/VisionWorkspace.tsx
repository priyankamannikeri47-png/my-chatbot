import { useRef, useState, type DragEvent } from "react";
import { ArrowUp, Eye, Image as ImageIcon, Upload, X } from "lucide-react";
import { aivoApi } from "../../services/api.ts";
import { AlertBanner } from "../common/AlertBanner.tsx";
import { Button } from "../common/Button.tsx";
import { EmptyState } from "../common/EmptyState.tsx";
import { LoadingSkeleton } from "../common/LoadingSkeleton.tsx";
import { MarkdownView } from "../chat/MarkdownView.tsx";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const ALLOWED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];

interface ImageMeta {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  width?: number;
  height?: number;
}

interface VisionQA {
  id: string;
  role: "user" | "assistant";
  content: string;
}

const VISION_PRESETS = [
  "Describe this image clearly and highlight key details.",
  "Extract and transcribe any visible text in this image.",
  "Analyze this chart, diagram, or UI screenshot for key insights.",
  "Suggest practical visual, layout, or design improvements.",
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function VisionWorkspace() {
  const [previewUrl, setPreviewUrl] = useState("");
  const [imageMeta, setImageMeta] = useState<ImageMeta | null>(null);
  const [prompt, setPrompt] = useState(VISION_PRESETS[0]);
  const [analysis, setAnalysis] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [qaEntries, setQaEntries] = useState<VisionQA[]>([]);

  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadStage, setUploadStage] = useState("");
  const [isAsking, setIsAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement | null>(null);

  const validateImageFile = (file: File): string | null => {
    const lower = file.name.toLowerCase();
    const validExt = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
    const validMime = ALLOWED_MIME_TYPES.has(file.type);
    if (!validExt && !validMime) {
      return `Unsupported image "${file.name}". Please upload JPG, JPEG, PNG, or WEBP.`;
    }
    if (file.size === 0) {
      return `"${file.name}" is empty.`;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      return `"${file.name}" (${formatBytes(file.size)}) exceeds the 8 MB limit.`;
    }
    return null;
  };

  const handleUploadImage = async (file: File | undefined) => {
    if (!file) return;
    const validationErr = validateImageFile(file);
    if (validationErr) {
      setError(validationErr);
      return;
    }

    setError(null);
    setAnalysis("");
    setQaEntries([]);
    setUploadProgress(5);
    setUploadStage(`Uploading ${file.name}...`);

    // Show immediate local preview while uploading
    const reader = new FileReader();
    reader.onload = () => {
      const localUrl = String(reader.result || "");
      setPreviewUrl(localUrl);
      const img = new window.Image();
      img.onload = () => {
        setImageMeta({
          fileName: file.name,
          mimeType: file.type || "image/jpeg",
          sizeBytes: file.size,
          width: img.naturalWidth,
          height: img.naturalHeight,
        });
      };
      img.src = localUrl;
    };
    reader.readAsDataURL(file);

    try {
      const result = await aivoApi.uploadImageWithProgress(
        file,
        prompt.trim() || VISION_PRESETS[0],
        (percent) => {
          setUploadProgress(percent);
          if (percent >= 100) {
            setUploadStage("Inspecting visual details...");
          }
        },
      );

      setPreviewUrl(result.file.imageDataUrl);
      setImageMeta((prev) => ({
        fileName: result.file.fileName,
        mimeType: result.file.mimeType,
        sizeBytes: result.file.sizeBytes,
        width: prev?.width,
        height: prev?.height,
      }));
      setAnalysis(result.analysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image analysis failed.");
    } finally {
      setUploadProgress(null);
      setUploadStage("");
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    void handleUploadImage(file);
  };

  const handleAskQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || !previewUrl || !imageMeta || isAsking) return;

    setError(null);
    setFollowUp("");

    const userMsg: VisionQA = { id: `vq_u_${Date.now()}`, role: "user", content: trimmed };
    const nextHistory = [...qaEntries, userMsg];
    setQaEntries(nextHistory);
    setIsAsking(true);

    try {
      const result = await aivoApi.analyzeImage({
        mimeType: imageMeta.mimeType,
        imageBase64: previewUrl,
        prompt: trimmed,
        history: [
          ...(analysis ? [{ role: "assistant" as const, content: analysis }] : []),
          ...qaEntries.slice(-6).map((q) => ({ role: q.role, content: q.content })),
        ],
      });
      setQaEntries((prev) => [
        ...prev,
        { id: `vq_a_${Date.now()}`, role: "assistant", content: result.analysis },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to answer visual question.");
    } finally {
      setIsAsking(false);
    }
  };

  const clearImage = () => {
    setPreviewUrl("");
    setImageMeta(null);
    setAnalysis("");
    setQaEntries([]);
    setError(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <div className="flex-1 overflow-y-auto aivo-scroll px-4 md:px-8 py-6 sm:py-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
              Image Understanding
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Drag and drop a JPG, JPEG, PNG, or WEBP image (up to 8 MB) to inspect visuals, extract text, or ask follow-up questions.
            </p>
          </div>
          {previewUrl && (
            <Button variant="ghost" size="sm" onClick={clearImage}>
              <X className="h-4 w-4" />
              <span>Clear image</span>
            </Button>
          )}
        </div>

        {error && (
          <AlertBanner tone="error" message={error} onDismiss={() => setError(null)} />
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Drag-and-Drop + Preview */}
          <div className="lg:col-span-5 space-y-4">
            <input
              ref={fileRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => void handleUploadImage(e.target.files?.[0])}
            />

            {!previewUrl ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`rounded-2xl border-2 border-dashed p-8 text-center transition-all ${
                  isDragging
                    ? "border-[#4F6EF7] bg-[#4F6EF7]/10 scale-[1.01]"
                    : "border-slate-300 dark:border-white/15 bg-white dark:bg-[#121722] hover:border-[#4F6EF7]/60"
                }`}
              >
                <div className="mx-auto h-12 w-12 rounded-2xl bg-indigo-500/12 text-indigo-500 flex items-center justify-center mb-3">
                  <Upload className="h-5 w-5" />
                </div>
                <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  {isDragging ? "Drop your image here" : "Drag & drop an image"}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Supports JPG, JPEG, PNG, and WEBP · Max 8 MB
                </p>
                <div className="mt-4">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => fileRef.current?.click()}
                    disabled={uploadProgress !== null}
                  >
                    Choose image
                  </Button>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121722]">
                <div className="relative bg-[#0D111A]">
                  <img
                    src={previewUrl}
                    alt={imageMeta?.fileName || "Uploaded image preview"}
                    className="w-full max-h-80 object-contain mx-auto"
                  />
                  <button
                    type="button"
                    onClick={clearImage}
                    aria-label="Remove image"
                    className="absolute top-3 right-3 h-10 w-10 sm:h-8 sm:w-8 rounded-lg bg-slate-950/75 text-white inline-flex items-center justify-center hover:bg-slate-950 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                {imageMeta && (
                  <div className="px-4 py-3 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-white/8 tabular-nums">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200 truncate">
                      <ImageIcon className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                      <span className="truncate">{imageMeta.fileName}</span>
                    </span>
                    <span className="shrink-0">
                      {imageMeta.width && imageMeta.height
                        ? `${imageMeta.width}×${imageMeta.height} · `
                        : ""}
                      {formatBytes(imageMeta.sizeBytes)}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Real Upload Progress Bar */}
            {uploadProgress !== null && (
              <div className="rounded-xl p-4 bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 space-y-2">
                <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-200">
                  <span className="truncate">{uploadStage || "Uploading..."}</span>
                  <span className="tabular-nums shrink-0">{uploadProgress}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                  <div
                    style={{ width: `${uploadProgress}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-[#4F6EF7] transition-all duration-200"
                  />
                </div>
              </div>
            )}

            {/* Prompt selector for initial/re-analysis */}
            <div className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 p-4 space-y-3">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Analysis instruction
              </label>
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4F6EF7]"
              />
              <div className="flex flex-wrap gap-1.5">
                {VISION_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPrompt(preset)}
                    className="text-xs px-2.5 min-h-[34px] sm:min-h-0 sm:py-1 rounded-lg bg-slate-100 dark:bg-white/6 text-slate-600 dark:text-slate-300 hover:text-[#4F6EF7] transition-colors cursor-pointer"
                  >
                    {preset.split(" ").slice(0, 3).join(" ")}...
                  </button>
                ))}
              </div>
              {previewUrl && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => void handleAskQuestion(prompt)}
                  disabled={isAsking || uploadProgress !== null}
                >
                  <Eye className="h-4 w-4" />
                  <span>{isAsking ? "Inspecting..." : "Re-analyze image"}</span>
                </Button>
              )}
            </div>
          </div>

          {/* Right Column: Visual Explanation & Q&A */}
          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 p-6 min-h-[220px]">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-3">
                Visual Explanation
              </h2>
              {uploadProgress !== null ? (
                <LoadingSkeleton variant="lines" count={4} />
              ) : analysis ? (
                <div className="min-w-0 aivo-break-anywhere">
                  <MarkdownView content={analysis} />
                </div>
              ) : (
                <EmptyState
                  compact
                  icon={<Eye className="h-5 w-5" />}
                  title="Ready for visual analysis"
                  description="Upload a JPG, JPEG, PNG, or WEBP image to receive a detailed visual summary, extracted text, and diagram insights."
                />
              )}
            </div>

            <div className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 p-5 space-y-4">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Ask follow-up questions about this image
              </h2>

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
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                        {item.role === "user" ? "Question" : "AIVO AI"}
                      </div>
                      {item.role === "assistant" ? (
                        <MarkdownView content={item.content} />
                      ) : (
                        <p>{item.content}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleAskQuestion(followUp);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={followUp}
                  onChange={(e) => setFollowUp(e.target.value)}
                  disabled={!previewUrl || isAsking || uploadProgress !== null}
                  placeholder={
                    previewUrl
                      ? "Ask a follow-up question about this image..."
                      : "Upload an image first to ask questions..."
                  }
                  className="flex-1 min-w-0 h-11 sm:h-10 px-3.5 rounded-xl text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#4F6EF7] disabled:opacity-50"
                />
                <Button
                  variant="primary"
                  type="submit"
                  disabled={!previewUrl || !followUp.trim() || isAsking || uploadProgress !== null}
                >
                  <ArrowUp className="h-4 w-4" />
                  <span className="hidden sm:inline">Ask</span>
                </Button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
