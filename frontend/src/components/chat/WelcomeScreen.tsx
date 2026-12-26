import { useState } from "react";
import { ArrowUpRight, Compass, Code2, FileText, Layers } from "lucide-react";
import { AivoLogo } from "../brand/AivoLogo.tsx";

interface WelcomeScreenProps {
  onSelectPrompt: (prompt: string) => void;
}

const STARTER_PROMPTS = [
  {
    title: "Explore an idea",
    description: "Break down how modern retrieval-augmented generation (RAG) improves accuracy.",
    prompt: "Explain how retrieval-augmented generation (RAG) with a vector database like Pinecone improves chatbot accuracy, with a clear step-by-step overview.",
    icon: Compass,
  },
  {
    title: "Draft clean code",
    description: "Design a TypeScript repository interface for MongoDB conversation storage.",
    prompt: "Show me a clean TypeScript repository interface and Mongoose schema blueprint for storing multi-turn AI conversations and messages in MongoDB.",
    icon: Code2,
  },
  {
    title: "Compare strategies",
    description: "Create a structured table comparing REST streaming vs WebSockets for chat.",
    prompt: "Create a concise comparison table of Server-Sent Events (SSE) versus WebSockets for building a streaming AI chatbot web app, with practical recommendations.",
    icon: Layers,
  },
  {
    title: "Summarize clearly",
    description: "Turn a complex technical brief into an executive one-page outline.",
    prompt: "Draft a crisp product launch brief outline for an independent AI platform focused on clarity, speed, and developer extensibility.",
    icon: FileText,
  },
];

const HERO_IMAGE_PATH = "/src/assets/images/aivo_hero_prism_1798264711501.jpg";

export function WelcomeScreen({ onSelectPrompt }: WelcomeScreenProps) {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <div className="flex-1 overflow-y-auto aivo-scroll px-4 md:px-8 py-8 md:py-12">
      <div className="mx-auto max-w-4xl flex flex-col items-center">
        {/* Compact editorial visual showcase */}
        <div className="w-full relative h-40 sm:h-52 md:h-60 rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 mb-8 bg-[#0E131E]">
          {!imageFailed ? (
            <img
              src={HERO_IMAGE_PATH}
              alt="Minimalist obsidian glass prism refracting light for AIVO AI"
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
              className="w-full h-full object-cover object-center"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#0F172A] via-[#121A2B] to-[#1D2C56]" />
          )}

          <div
            className="absolute inset-0 bg-gradient-to-t from-[#0B0E14]/90 via-[#0B0E14]/35 to-transparent"
            aria-hidden="true"
          />

          <div className="absolute inset-0 flex flex-col items-center justify-end pb-6 px-6 text-center">
            <AivoLogo size={40} wordmarkSize="lg" className="[&_span]:text-white [&_span>span]:text-[#86A0FF]" />
            <p className="mt-1.5 text-sm md:text-base text-slate-200/90 font-normal">
              Think Smarter. Explore Further.
            </p>
          </div>
        </div>

        {/* Crisp Display Heading */}
        <div className="text-center max-w-2xl mb-8">
          <h1 className="font-display text-3xl md:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white text-balance">
            What would you like to explore today?
          </h1>
          <p className="mt-2.5 text-[15px] text-slate-600 dark:text-slate-400 leading-relaxed">
            Ask complex questions, draft code, compare trade-offs, or ground answers in your workspace knowledge notes.
          </p>
        </div>

        {/* Clean 2x2 starter prompt grid */}
        <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-w-3xl">
          {STARTER_PROMPTS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.title}
                type="button"
                onClick={() => onSelectPrompt(item.prompt)}
                className="group text-left rounded-xl p-4 bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/8 hover:border-[#4F6EF7]/50 dark:hover:border-[#4F6EF7]/50 transition-all duration-150 cursor-pointer flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="h-8 w-8 rounded-lg bg-slate-100 dark:bg-white/6 flex items-center justify-center text-slate-600 dark:text-slate-300 group-hover:text-[#4F6EF7] transition-colors shrink-0">
                    <Icon className="h-4 w-4" />
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-slate-400 group-hover:text-[#4F6EF7] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0" />
                </div>
                <div>
                  <h2 className="font-display text-[15px] font-semibold text-slate-900 dark:text-slate-100">
                    {item.title}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {item.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
