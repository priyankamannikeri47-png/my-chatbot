import { useState } from "react";
import { Check, Copy, Download, ImagePlus, RefreshCw, RotateCcw } from "lucide-react";
import { aivoApi } from "../../services/api.ts";
import { useToolsStatus } from "../../hooks/useToolsStatus.ts";
import type { WorkspaceView } from "../../types/index.ts";
import { AlertBanner } from "../common/AlertBanner.tsx";
import { Button } from "../common/Button.tsx";
import { EmptyState } from "../common/EmptyState.tsx";
import { LoadingSkeleton } from "../common/LoadingSkeleton.tsx";
import { ToolWorkspaceShell } from "./ToolWorkspaceShell.tsx";

interface ImageGenWorkspaceProps {
  onNavigate?: (view: WorkspaceView) => void;
}

interface GeneratedItem {
  id: string;
  imageUrl: string;
  prompt: string;
  aspectRatio: string;
  style: string;
  lighting: string;
}

const ASPECT_RATIOS = ["1:1", "16:9", "4:3", "3:4", "9:16"];
const STYLES = ["Architectural", "Photoreal", "Minimalist", "Editorial", "Isometric"];
const LIGHTINGS = ["Natural Daylight", "Studio Softbox", "Twilight", "Warm Golden Hour", "High Contrast"];

const SAMPLE_PROMPTS = [
  "A minimalist glass pavilion perched above calm northern waters at twilight",
  "Isometric studio rendering of a clean modular desktop audio interface on brushed slate",
];

export function ImageGenWorkspace({ onNavigate }: ImageGenWorkspaceProps) {
  const { status } = useToolsStatus();
  const [prompt, setPrompt] = useState("");
  const [aspectRatio, setAspectRatio] = useState("16:9");
  const [style, setStyle] = useState("Architectural");
  const [lighting, setLighting] = useState("Natural Daylight");
  const [gallery, setGallery] = useState<GeneratedItem[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runGenerate = async (
    targetPrompt: string,
    targetAspect = aspectRatio,
    targetStyle = style,
    targetLighting = lighting,
  ) => {
    const trimmed = targetPrompt.trim();
    if (!trimmed || isLoading) return;
    setError(null);
    setIsLoading(true);
    try {
      const result = await aivoApi.generateImage({
        prompt: trimmed,
        aspectRatio: targetAspect,
        style: targetStyle,
        lighting: targetLighting,
      });
      setGallery((prev) => [
        {
          id: `img_${Date.now()}`,
          imageUrl: result.imageUrl,
          prompt: result.prompt,
          aspectRatio: result.aspectRatio,
          style: targetStyle,
          lighting: targetLighting,
        },
        ...prev,
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image generation failed.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setPrompt("");
    setAspectRatio("16:9");
    setStyle("Architectural");
    setLighting("Natural Daylight");
    setGallery([]);
    setError(null);
  };

  const handleCopyPrompt = async (item: GeneratedItem) => {
    try {
      await navigator.clipboard.writeText(`${item.prompt} (${item.style}, ${item.lighting}, ${item.aspectRatio})`);
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const serviceNotice = status
    ? {
        tone: "warning" as const,
        title: status.imageGeneration.ready
          ? "External billing-enabled Gemini API key required for live rendering"
          : "Gemini Image Studio requires configuration",
        detail: status.imageGeneration.note,
      }
    : null;

  return (
    <ToolWorkspaceShell
      activeToolId="image-gen"
      title="AI Image Generation"
      description="Describe a scene, product concept, or architectural study to render studio visuals."
      serviceTag="Gemini Image Studio"
      serviceNotice={serviceNotice}
      onNavigate={onNavigate}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runGenerate(prompt);
        }}
        className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 p-5 md:p-6 space-y-5"
      >
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor="img-prompt"
              className="text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Image prompt
            </label>
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              {SAMPLE_PROMPTS.map((sample, idx) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => setPrompt(sample)}
                  className="min-h-[36px] sm:min-h-0 inline-flex items-center px-1.5 text-[#3B5BDB] dark:text-[#8BA4FF] hover:underline cursor-pointer"
                >
                  Sample {idx + 1}
                </button>
              ))}
            </div>
          </div>
          <textarea
            id="img-prompt"
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="A minimalist glass pavilion perched above calm northern waters at twilight, soft architectural lighting..."
            className="w-full rounded-xl p-3.5 text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-violet-500 resize-none"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">Aspect ratio</div>
            <div className="flex flex-wrap gap-1.5">
              {ASPECT_RATIOS.map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  onClick={() => setAspectRatio(ratio)}
                  className={`px-3 min-h-[36px] sm:min-h-0 sm:py-1.5 rounded-lg text-xs font-medium tabular-nums cursor-pointer transition-colors ${
                    aspectRatio === ratio
                      ? "bg-violet-600 text-white"
                      : "bg-slate-100 dark:bg-white/6 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10"
                  }`}
                >
                  {ratio}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">Style</div>
            <div className="flex flex-wrap gap-1.5">
              {STYLES.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setStyle(preset)}
                  className={`px-3 min-h-[36px] sm:min-h-0 sm:py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    style === preset
                      ? "bg-slate-900 dark:bg-white text-white dark:text-slate-950"
                      : "bg-slate-100 dark:bg-white/6 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="img-lighting"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Lighting & mood
            </label>
            <select
              id="img-lighting"
              value={lighting}
              onChange={(e) => setLighting(e.target.value)}
              className="w-full h-10 sm:h-9 px-3 rounded-lg text-xs font-medium bg-slate-50 dark:bg-[#0D111A] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-violet-500"
            >
              {LIGHTINGS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <AlertBanner tone="warning" message={error} onDismiss={() => setError(null)} />
        )}

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-white/6">
          <Button type="button" variant="ghost" size="sm" onClick={handleReset}>
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </Button>

          <Button variant="primary" type="submit" disabled={isLoading || !prompt.trim()}>
            <ImagePlus className="h-4 w-4" />
            <span>{isLoading ? "Generating visual..." : "Generate image"}</span>
          </Button>
        </div>
      </form>

      {isLoading && gallery.length === 0 ? (
        <LoadingSkeleton variant="cards" count={2} />
      ) : gallery.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {gallery.map((item) => (
            <figure
              key={item.id}
              className="rounded-2xl overflow-hidden bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10"
            >
              <img
                src={item.imageUrl}
                alt={item.prompt}
                className="w-full max-h-96 object-cover bg-[#0D111A]"
              />
              <figcaption className="p-4 space-y-3">
                <div>
                  <p className="text-sm text-slate-800 dark:text-slate-100 line-clamp-2 aivo-break-anywhere">
                    {item.prompt}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {item.style} · {item.lighting} · {item.aspectRatio}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-1.5 pt-2 border-t border-slate-100 dark:border-white/6">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={isLoading}
                    onClick={() =>
                      void runGenerate(item.prompt, item.aspectRatio, item.style, item.lighting)
                    }
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
                    <span>Regenerate</span>
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleCopyPrompt(item)}
                  >
                    {copiedId === item.id ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedId === item.id ? "Copied" : "Copy prompt"}</span>
                  </Button>
                  <a
                    href={item.imageUrl}
                    download={`aivo-ai-${item.id}.png`}
                    aria-label="Download image"
                    className="min-h-[40px] sm:min-h-0 sm:h-9 px-3 rounded-lg border border-slate-200 dark:border-white/10 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/8"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Save</span>
                  </a>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10">
          <EmptyState
            icon={<ImagePlus className="h-5 w-5" />}
            title="No generated visuals yet"
            description="Generated visuals will appear here with copyable prompt specs, regeneration, and PNG download."
          />
        </div>
      )}
    </ToolWorkspaceShell>
  );
}
