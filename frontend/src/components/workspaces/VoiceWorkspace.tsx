import { useCallback, useEffect, useRef, useState } from "react";
import {
  Globe,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import { aivoApi } from "../../services/api.ts";
import type { ResponseLanguage } from "../../types/index.ts";
import { AlertBanner } from "../common/AlertBanner.tsx";
import { Button } from "../common/Button.tsx";
import { MarkdownView } from "../chat/MarkdownView.tsx";

interface VoiceEntry {
  id: string;
  role: "user" | "assistant";
  text: string;
  language: ResponseLanguage;
  timestamp: string;
}

interface SpeechRecognitionResultLike {
  isFinal?: boolean;
  0: { transcript: string };
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

interface VoiceWorkspaceProps {
  autoSpeak?: boolean;
  voiceRate?: number;
  voicePitch?: number;
  language?: ResponseLanguage;
  onLanguageChange?: (lang: ResponseLanguage) => void;
}

const VOICE_LANG_CONFIG: Record<
  ResponseLanguage,
  {
    label: string;
    bcp47: string;
    placeholder: string;
    samples: string[];
    voicePrefixes: string[];
  }
> = {
  en: {
    label: "English",
    bcp47: "en-IN",
    placeholder: "Or type a question to hear AIVO AI respond...",
    samples: [
      "Give me a quick summary of quantum computing.",
      "Suggest three healthy evening meals.",
      "Explain async and await in JavaScript simply.",
    ],
    voicePrefixes: ["en-IN", "en-US", "en-GB", "en"],
  },
  kn: {
    label: "ಕನ್ನಡ",
    bcp47: "kn-IN",
    placeholder: "ಅಥವಾ ನಿಮ್ಮ ಪ್ರಶ್ನೆಯನ್ನು ಇಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ...",
    samples: [
      "ಕರ್ನಾಟಕದ ಪ್ರಮುಖ ಪ್ರವಾಸಿ ಸ್ಥಳಗಳನ್ನು ತಿಳಿಸಿ.",
      "ಆರೋಗ್ಯಕರ ಜೀವನಶೈಲಿಗೆ ಮೂರು ಸಲಹೆಗಳು ನೀಡಿ.",
      "ಕೃತಕ ಬುದ್ಧಿಮತ್ತೆ ಎಂದರೇನು? ಸರಳವಾಗಿ ವಿವರಿಸಿ.",
    ],
    voicePrefixes: ["kn-IN", "kn"],
  },
  hi: {
    label: "हिन्दी",
    bcp47: "hi-IN",
    placeholder: "या अपना प्रश्न यहाँ लिखें...",
    samples: [
      "कृत्रिम बुद्धिमत्ता के तीन उपयोग बताइए।",
      "एक अच्छे सुबह के रूटीन के सुझाव दीजिए।",
      "क्लाउड कंप्यूटिंग को सरल शब्दों में समझाइए।",
    ],
    voicePrefixes: ["hi-IN", "hi"],
  },
};

function mapRecognitionError(code: string): string {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone permission was denied. Click the lock or camera icon in your browser address bar, allow Microphone access, and try again.";
    case "audio-capture":
      return "No microphone was detected on this device. Connect a microphone or type your question below.";
    case "no-speech":
      return "No speech was detected. Tap the microphone and speak clearly closer to your mic.";
    case "network":
      return "Browser speech service had a network hiccup. Check your connection or type your question below.";
    case "language-not-supported":
      return "Your browser does not natively support speech recognition for this language. You can still type your question below and get responses in this language.";
    default:
      return "Unable to listen right now. You can retry with the microphone or type your question below.";
  }
}

export function VoiceWorkspace({
  autoSpeak = true,
  voiceRate = 1.0,
  voicePitch = 1.0,
  language = "en",
  onLanguageChange,
}: VoiceWorkspaceProps) {
  const [localLang, setLocalLang] = useState<ResponseLanguage>(language);
  const activeLang = onLanguageChange ? language : localLang;
  const setLang = (next: ResponseLanguage) => {
    if (onLanguageChange) {
      onLanguageChange(next);
    } else {
      setLocalLang(next);
    }
  };

  const [entries, setEntries] = useState<VoiceEntry[]>([]);
  const [listening, setListening] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(!autoSpeak);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [streamingReply, setStreamingReply] = useState("");
  const [manualText, setManualText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [barLevels, setBarLevels] = useState<number[]>(() => Array(19).fill(0.18));

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const abortStreamRef = useRef<AbortController | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const synthTimerRef = useRef<number | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  const langConfig = VOICE_LANG_CONFIG[activeLang];

  useEffect(() => {
    setMuted(!autoSpeak);
  }, [autoSpeak]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [entries.length, streamingReply]);

  const stopVisualizer = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (synthTimerRef.current !== null) {
      window.clearInterval(synthTimerRef.current);
      synthTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setBarLevels(Array(19).fill(0.16));
  }, []);

  const startMicVisualizer = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.78;
      source.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteFrequencyData(data);
        const next = Array.from({ length: 19 }, (_, idx) => {
          const mirrorIdx = Math.abs(idx - 9);
          const sample = data[mirrorIdx % data.length] || 0;
          return Math.max(0.18, Math.min(1, sample / 180));
        });
        setBarLevels(next);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      // Fallback gracefully if analyser cannot attach (SpeechRecognition may handle error messaging)
    }
  }, []);

  const startWaveAnimation = useCallback((intensity = 0.75) => {
    if (synthTimerRef.current !== null) window.clearInterval(synthTimerRef.current);
    let phase = 0;
    synthTimerRef.current = window.setInterval(() => {
      phase += 0.35;
      setBarLevels(
        Array.from({ length: 19 }, (_, idx) => {
          const distance = Math.abs(idx - 9) / 9;
          const wave = Math.sin(phase + idx * 0.65) * 0.5 + 0.5;
          return Math.max(0.18, (1 - distance * 0.55) * wave * intensity + 0.14);
        }),
      );
    }, 65);
  }, []);

  const stopSpeech = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
    if (!listening && !thinking) {
      stopVisualizer();
    }
  }, [listening, thinking, stopVisualizer]);

  const stopAll = useCallback(() => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setListening(false);
    abortStreamRef.current?.abort();
    abortStreamRef.current = null;
    setThinking(false);
    setStreamingReply("");
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
    stopVisualizer();
  }, [stopVisualizer]);

  useEffect(() => {
    return () => {
      stopAll();
    };
  }, [stopAll]);

  const speakText = useCallback(
    (text: string, lang: ResponseLanguage) => {
      setVoiceNotice(null);
      if (muted || typeof window === "undefined" || !("speechSynthesis" in window)) return;

      const synth = window.speechSynthesis;
      synth.cancel();

      const cleaned = text
        .replace(/```[\s\S]*?```/g, " Code snippet omitted. ")
        .replace(/[`*_#>\[\]]+/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 900);

      if (!cleaned) return;

      const cfg = VOICE_LANG_CONFIG[lang];
      const utterance = new SpeechSynthesisUtterance(cleaned);
      utterance.lang = cfg.bcp47;
      utterance.rate = Math.min(2.0, Math.max(0.5, voiceRate));
      utterance.pitch = Math.min(1.6, Math.max(0.6, voicePitch));

      const voices = synth.getVoices();
      const matchedVoice = cfg.voicePrefixes
        .map((prefix) =>
          voices.find((v) => v.lang.toLowerCase().startsWith(prefix.toLowerCase())),
        )
        .find(Boolean);

      if (matchedVoice) {
        utterance.voice = matchedVoice;
      } else if (lang !== "en") {
        setVoiceNotice(
          `No native ${cfg.label} voice is installed in this browser, so playback may use a default voice.`,
        );
      }

      utterance.onstart = () => {
        setSpeaking(true);
        startWaveAnimation(0.9);
      };
      utterance.onend = () => {
        setSpeaking(false);
        stopVisualizer();
      };
      utterance.onerror = () => {
        setSpeaking(false);
        stopVisualizer();
      };

      synth.speak(utterance);
    },
    [muted, voiceRate, voicePitch, startWaveAnimation, stopVisualizer],
  );

  const submitVoicePrompt = useCallback(
    async (prompt: string) => {
      const trimmed = prompt.trim();
      if (!trimmed) return;

      setError(null);
      setVoiceNotice(null);
      setLiveTranscript("");
      setManualText("");
      setStreamingReply("");

      const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      setEntries((prev) => [
        ...prev,
        { id: `u_${Date.now()}`, role: "user", text: trimmed, language: activeLang, timestamp: nowTime },
      ]);

      setThinking(true);
      startWaveAnimation(0.45);

      const controller = new AbortController();
      abortStreamRef.current = controller;

      let fullReply = "";
      try {
        await aivoApi.streamChat(
          {
            prompt: trimmed,
            mode: "fast",
            language: activeLang,
            answerLength: "short",
            useKnowledge: false,
            history: entries.slice(-6).map((e) => ({ role: e.role, content: e.text })),
          },
          {
            onDelta: (chunk) => {
              fullReply += chunk;
              setStreamingReply(fullReply);
            },
            onDone: () => {
              const cleaned = fullReply.trim();
              if (cleaned) {
                setEntries((prev) => [
                  ...prev,
                  {
                    id: `a_${Date.now()}`,
                    role: "assistant",
                    text: cleaned,
                    language: activeLang,
                    timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
                  },
                ]);
                setStreamingReply("");
                speakText(cleaned, activeLang);
              }
            },
            onError: (msg) => {
              setError(msg);
              setStreamingReply("");
            },
          },
          controller.signal,
        );
      } catch (err) {
        if ((err as Error)?.name !== "AbortError") {
          setError(err instanceof Error ? err.message : "Could not complete voice request.");
        }
        setStreamingReply("");
      } finally {
        abortStreamRef.current = null;
        setThinking(false);
        if (!speaking) {
          stopVisualizer();
        }
      }
    },
    [activeLang, entries, speakText, speaking, startWaveAnimation, stopVisualizer],
  );

  const toggleListening = () => {
    setError(null);
    setVoiceNotice(null);

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      stopVisualizer();
      return;
    }

    stopSpeech();

    const SpeechCtor =
      (
        window as unknown as {
          SpeechRecognition?: new () => SpeechRecognitionInstance;
          webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
        }
      ).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionInstance })
        .webkitSpeechRecognition;

    if (!SpeechCtor) {
      setError(
        "Speech recognition is not supported in this browser. Try Chrome or Edge, or type your question below to hear spoken replies.",
      );
      return;
    }

    const recognition = new SpeechCtor();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = langConfig.bcp47;

    let finalTranscript = "";
    let errored = false;

    recognition.onresult = (event) => {
      const results = Array.from(event.results);
      finalTranscript = results.map((r) => r[0].transcript).join(" ").trim();
      setLiveTranscript(finalTranscript);
    };

    recognition.onerror = (event) => {
      errored = true;
      setListening(false);
      stopVisualizer();
      setError(mapRecognitionError(event.error));
    };

    recognition.onend = () => {
      setListening(false);
      stopVisualizer();
      if (!errored && finalTranscript) {
        void submitVoicePrompt(finalTranscript);
      }
    };

    recognitionRef.current = recognition;
    setLiveTranscript("");
    setListening(true);

    try {
      recognition.start();
      void startMicVisualizer();
    } catch {
      setListening(false);
      stopVisualizer();
      setError("Could not start the microphone. Please check browser permissions and try again.");
    }
  };

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      if (next && typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        setSpeaking(false);
        if (!listening && !thinking) stopVisualizer();
      }
      return next;
    });
  };

  const stateLabel = listening
    ? "Listening"
    : thinking
      ? "Thinking"
      : speaking
        ? "Speaking"
        : "Ready";

  const isActive = listening || thinking || speaking;

  return (
    <div className="flex-1 overflow-y-auto aivo-scroll px-4 md:px-8 py-6 md:py-8">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Header & Language Selector */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
              AI Voice Assistant
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Speak naturally and hear AIVO AI respond aloud in your chosen language.
            </p>
          </div>

          <div
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-white/6 max-w-full overflow-x-auto aivo-scroll self-start sm:self-auto"
            role="group"
            aria-label="Voice language"
          >
            <Globe className="h-3.5 w-3.5 text-[#4F6EF7] ml-2 shrink-0" />
            {(["en", "kn", "hi"] as ResponseLanguage[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => {
                  if (listening) stopAll();
                  setLang(code);
                }}
                className={`px-3 min-h-[38px] sm:min-h-0 sm:py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeLang === code
                    ? "bg-white dark:bg-[#1B2336] text-slate-950 dark:text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {VOICE_LANG_CONFIG[code].label}
              </button>
            ))}
          </div>
        </div>

        {/* Main Animated Microphone & Audio Visualizer Stage */}
        <div className="relative overflow-hidden rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#101520] px-4 sm:px-6 py-8 md:py-12 flex flex-col items-center justify-center gap-6 sm:gap-7">
          {/* Subtle ambient radial gradient behind orb */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
              isActive ? "opacity-100" : "opacity-40"
            }`}
            style={{
              background: listening
                ? "radial-gradient(circle at 50% 42%, rgba(14,165,233,0.18), transparent 62%)"
                : speaking
                  ? "radial-gradient(circle at 50% 42%, rgba(79,110,247,0.22), transparent 62%)"
                  : thinking
                    ? "radial-gradient(circle at 50% 42%, rgba(99,102,241,0.18), transparent 62%)"
                    : "radial-gradient(circle at 50% 42%, rgba(79,110,247,0.10), transparent 62%)",
            }}
          />

          {/* Status label */}
          <div className="relative z-10 text-xs font-medium tracking-wide text-slate-500 dark:text-slate-400">
            {stateLabel} · {langConfig.label}
          </div>

          {/* Animated Microphone Orb with concentric ripple rings */}
          <div className="relative z-10 flex items-center justify-center h-36 w-36">
            {isActive && (
              <>
                <span
                  aria-hidden="true"
                  className={`absolute inset-2 rounded-full border aivo-voice-ripple ${
                    listening
                      ? "border-sky-400/60"
                      : speaking
                        ? "border-[#4F6EF7]/60"
                        : "border-indigo-400/50"
                  }`}
                />
                <span
                  aria-hidden="true"
                  style={{ animationDelay: "650ms" }}
                  className={`absolute inset-2 rounded-full border aivo-voice-ripple ${
                    listening
                      ? "border-sky-400/45"
                      : speaking
                        ? "border-[#4F6EF7]/45"
                        : "border-indigo-400/35"
                  }`}
                />
              </>
            )}

            <button
              type="button"
              onClick={toggleListening}
              disabled={thinking}
              aria-label={listening ? "Stop listening" : "Start speaking"}
              className={`relative h-24 w-24 rounded-full inline-flex items-center justify-center text-white shadow-xl transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#4F6EF7]/40 disabled:opacity-60 ${
                listening
                  ? "bg-gradient-to-br from-sky-500 to-blue-600 scale-105"
                  : speaking
                    ? "bg-gradient-to-br from-[#4F6EF7] to-indigo-600 aivo-voice-breath"
                    : thinking
                      ? "bg-gradient-to-br from-indigo-500 to-violet-600 aivo-voice-breath"
                      : "bg-gradient-to-br from-[#4F6EF7] to-[#0EA5E9] hover:scale-105 active:scale-95"
              }`}
            >
              {listening ? <MicOff className="h-9 w-9" /> : <Mic className="h-9 w-9" />}
            </button>
          </div>

          {/* 19-Bar Real-Time Audio Visualizer */}
          <div
            className="relative z-10 h-14 flex items-center justify-center gap-1.5"
            aria-hidden="true"
          >
            {barLevels.map((level, idx) => (
              <span
                key={idx}
                style={{
                  height: `${Math.round(level * 52)}px`,
                }}
                className={`w-1.5 rounded-full transition-[height,background-color] duration-75 ${
                  listening
                    ? "bg-sky-500"
                    : speaking
                      ? "bg-[#4F6EF7]"
                      : thinking
                        ? "bg-indigo-400"
                        : "bg-slate-300 dark:bg-white/15"
                }`}
              />
            ))}
          </div>

          {/* Live Transcript / Prompt Guidance */}
          <p className="relative z-10 text-sm sm:text-[15px] font-medium text-slate-800 dark:text-slate-100 min-h-[1.6rem] text-center max-w-xl leading-relaxed">
            {listening
              ? liveTranscript || "Speak now — your words appear here live..."
              : thinking
                ? "Generating your response..."
                : speaking
                  ? "Reading response aloud..."
                  : "Tap the microphone to ask a question by voice."}
          </p>

          {/* Primary Voice Controls: Mic, Mute, Stop */}
          <div className="relative z-10 flex flex-wrap items-center justify-center gap-2.5">
            <Button
              variant={listening ? "danger" : "primary"}
              onClick={toggleListening}
              disabled={thinking}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              <span>{listening ? "Stop listening" : "Tap to speak"}</span>
            </Button>

            <Button
              variant="secondary"
              onClick={toggleMute}
              aria-pressed={muted}
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              <span>{muted ? "Unmute" : "Mute"}</span>
            </Button>

            <Button
              variant="secondary"
              onClick={stopAll}
              disabled={!isActive}
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              <span>Stop</span>
            </Button>

            {entries.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  stopAll();
                  setEntries([]);
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Clear</span>
              </Button>
            )}
          </div>

          {/* Permission / Speech Error Banner */}
          {error && (
            <AlertBanner
              tone="error"
              message={error}
              onDismiss={() => setError(null)}
              className="relative z-10 max-w-lg w-full"
            />
          )}

          {voiceNotice && !error && (
            <AlertBanner
              tone="warning"
              message={voiceNotice}
              onDismiss={() => setVoiceNotice(null)}
              className="relative z-10 max-w-lg w-full"
            />
          )}
        </div>

        {/* Manual Input Fallback */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitVoicePrompt(manualText);
          }}
          className="flex gap-2.5"
        >
          <input
            type="text"
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
            placeholder={langConfig.placeholder}
            aria-label="Type a voice assistant question"
            className="flex-1 min-w-0 h-11 px-4 rounded-xl text-sm bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#4F6EF7]"
          />
          <Button variant="primary" type="submit" disabled={!manualText.trim() || thinking}>
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Send</span>
          </Button>
        </form>

        {/* Localized Sample Voice Questions */}
        {entries.length === 0 && (
          <div className="flex flex-wrap justify-center gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
            {langConfig.samples.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => void submitVoicePrompt(sample)}
                className="min-h-[34px] sm:min-h-0 max-w-full aivo-break-anywhere text-center hover:text-[#3B5BDB] dark:hover:text-[#8BA4FF] hover:underline underline-offset-4 cursor-pointer"
              >
                “{sample}”
              </button>
            ))}
          </div>
        )}

        {/* Voice Conversation Transcript */}
        {(entries.length > 0 || streamingReply) && (
          <div className="space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Conversation transcript
            </h2>
            <div className="space-y-3">
              {entries.map((entry) => (
                <div
                  key={entry.id}
                  className={`rounded-2xl px-4 py-3 text-sm min-w-0 aivo-break-anywhere ${
                    entry.role === "user"
                      ? "bg-[#4F6EF7]/12 border border-[#4F6EF7]/25 text-slate-900 dark:text-slate-100 ml-3 sm:ml-12"
                      : "bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/8 mr-3 sm:mr-12"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 mb-1 tabular-nums">
                    <span>
                      {entry.role === "user" ? "You" : "AIVO AI"} · {VOICE_LANG_CONFIG[entry.language].label} · {entry.timestamp}
                    </span>
                    {entry.role === "assistant" && (
                      <button
                        type="button"
                        onClick={() => speakText(entry.text, entry.language)}
                        className="inline-flex items-center gap-1 min-h-[32px] sm:min-h-0 text-[#3B5BDB] dark:text-[#8BA4FF] hover:underline cursor-pointer"
                      >
                        <Volume2 className="h-3 w-3" />
                        <span>Replay</span>
                      </button>
                    )}
                  </div>
                  {entry.role === "assistant" ? (
                    <MarkdownView content={entry.text} />
                  ) : (
                    <p>{entry.text}</p>
                  )}
                </div>
              ))}

              {streamingReply && (
                <div className="rounded-2xl px-4 py-3 text-sm bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/8 mr-3 sm:mr-12 min-w-0 aivo-break-anywhere">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                    AIVO AI · {langConfig.label}
                  </div>
                  <MarkdownView content={streamingReply} isStreaming />
                </div>
              )}
              <div ref={transcriptEndRef} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
