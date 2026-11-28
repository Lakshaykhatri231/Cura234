"use client";
// The pipeline, drawn. What happens between a spoken sentence and a saved record:
// Hear → Clean → Structure → Ground → Safety → Read-back → Store. Each stage shows the
// real technology behind it and a live number computed from this consultation, so the
// "how" is visible instead of buried in a paragraph.
import { useEffect, useRef, useState, type ComponentType } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { AudioLines, Check, Cpu, Database, Languages, Link2, MessageSquareQuote, ShieldAlert, ShieldCheck } from "lucide-react";
import type { ConsultNote, Encounter, PendingItem, TranscriptLine } from "@/types";
import { isRed } from "@/lib/safety/policy";

gsap.registerPlugin(useGSAP);

export type StageId = "hear" | "clean" | "structure" | "ground" | "safety" | "readback" | "store";
export type StageState = "wait" | "run" | "done" | "flag";

type Icon = ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;

export const STAGES: { id: StageId; title: string; tech: string; icon: Icon }[] = [
  { id: "hear", title: "Hear", tech: "Web Speech · en-IN, hi-IN", icon: AudioLines },
  { id: "clean", title: "Clean", tech: "Fillers out · Hinglish → English", icon: Languages },
  { id: "structure", title: "Structure", tech: "LLM or rule parser · zod", icon: Cpu },
  { id: "ground", title: "Ground", tech: "Every field cites a line", icon: Link2 },
  { id: "safety", title: "Safety", tech: "Sound-alikes · dose gaps", icon: ShieldCheck },
  { id: "readback", title: "Read-back", tech: "Waits for “Haan”", icon: MessageSquareQuote },
  { id: "store", title: "Store", tech: "IndexedDB · audit log", icon: Database },
];

/** Cached /api/status: which model structures the notes. */
let engineCache: { keySet: boolean; model: string | null } | null = null;
export function useEngine() {
  const [st, setSt] = useState(engineCache);
  useEffect(() => {
    if (engineCache) return;
    fetch("/api/status")
      .then((r) => r.json())
      .then((d: { keySet: boolean; model: string | null }) => setSt((engineCache = d)))
      .catch(() => setSt({ keySet: false, model: null }));
  }, []);
  return st;
}

export function engineLabel(st: { keySet: boolean; model: string | null } | null, used?: "llm" | "simulated") {
  if (used === "simulated" || (!used && st && !st.keySet)) return "Simulated rule parser";
  if (used === "llm" || st?.keySet) return st?.model ? `LLM · ${st.model.split("/").pop()}` : "LLM";
  return "Checking model…";
}

interface Input {
  mode: string;
  procStep: number;
  lines: TranscriptLine[];
  note: ConsultNote | null;
  enc?: Encounter | null;
  pending?: PendingItem | null;
}

/** Where a consultation is in the pipeline, and a real number for every stage. */
export function pipelineFrom({ mode, procStep, lines, note, enc, pending }: Input): { state: Record<StageId, StageState>; stats: Partial<Record<StageId, string>> } {
  const consult = lines.filter((l) => l.channel === "consult");
  const words = consult.reduce((n, l) => n + l.words.length, 0);
  const fillers = lines.reduce((n, l) => n + (l.raw ? Math.max(0, l.raw.split(/\s+/).length - l.text.split(/\s+/).length) : 0), 0);
  const side = lines.length - consult.length;
  const fields = note ? note.chiefComplaint.length + note.symptoms.length + note.history.length + note.examination.length + note.vitals.length + note.diagnosisAsStated.length + note.investigations.length + note.medications.length + note.advice.length + (note.followUp ? 1 : 0) : 0;
  const meds = enc?.medications ?? note?.medications ?? [];
  const flags = meds.reduce((n, m) => n + m.flags.length + (m.pendingChange ? 1 : 0), 0);
  const red = meds.some((m) => m.flags.some(isRed) || m.pendingChange);

  const stats: Partial<Record<StageId, string>> = {
    hear: lines.length ? `${consult.length} lines · ${words} words` : undefined,
    clean: lines.length ? `${fillers} filler${fillers === 1 ? "" : "s"} removed${side ? ` · ${side} side` : ""}` : undefined,
    structure: note ? `${fields} fields drafted` : undefined,
    ground: note ? `${fields} cited · ${note.unclear.length} dropped` : undefined,
    safety: note ? (flags ? `${flags} check${flags === 1 ? "" : "s"} open` : "No open checks") : undefined,
    readback: enc?.status === "approved" ? "Confirmed" : pending ? "Awaiting “Haan”" : note ? "Waiting for review" : undefined,
    store: enc?.status === "approved" ? `v${enc.version} · locked` : note ? "Draft · not approved" : undefined,
  };

  const order: StageId[] = STAGES.map((s) => s.id);
  const upTo = (i: number, at: StageState = "run") => Object.fromEntries(order.map((id, k) => [id, k < i ? "done" : k === i ? at : "wait"])) as Record<StageId, StageState>;
  let state: Record<StageId, StageState>;
  if (mode === "consulting" || mode === "paused") {
    state = upTo(0);
    state.clean = lines.length ? "run" : "wait";
  } else if (mode === "processing") {
    state = procStep <= 0 ? upTo(1) : procStep === 1 ? { ...upTo(2), ground: "run" } : procStep === 2 ? upTo(4) : upTo(5);
  } else if (enc?.status === "approved") {
    state = upTo(7);
  } else if (note) {
    state = upTo(5);
    if (red) state.safety = "flag";
  } else {
    state = upTo(-1);
  }
  return { state, stats };
}

function Node({ state, icon: I, size = 42 }: { state: StageState; icon: Icon; size?: number }) {
  const tone =
    state === "done" ? "border-accent-line bg-accent-soft text-accent" : state === "run" ? "border-accent bg-accent text-on-accent" : state === "flag" ? "border-danger/50 bg-danger-soft text-danger" : "border-line-2 bg-surface-2 text-ink-3";
  return (
    <span className={`relative flex shrink-0 items-center justify-center rounded-xl border transition-colors duration-500 ${tone}`} style={{ width: size, height: size }}>
      {state === "flag" ? <ShieldAlert size={size * 0.42} strokeWidth={1.75} /> : <I size={size * 0.42} strokeWidth={1.75} />}
      {state === "done" && (
        <span className="absolute -right-1 -bottom-1 flex size-4 items-center justify-center rounded-full bg-accent text-on-accent ring-2 ring-surface">
          <Check size={10} strokeWidth={3} />
        </span>
      )}
      {state === "run" && <span aria-hidden className="spin absolute -inset-1 rounded-[14px] border-2 border-transparent border-t-accent" />}
    </span>
  );
}

const STATE_WORD: Record<StageState, string> = { wait: "waiting", run: "running", done: "done", flag: "needs a decision" };

/** The full pipeline: seven stages with their technology and live numbers. */
export function Pipeline({ state, stats, engine, className = "" }: { state: Record<StageId, StageState>; stats?: Partial<Record<StageId, string>>; engine?: string; className?: string }) {
  const root = useRef<HTMLOListElement>(null);
  useGSAP(
    () => {
      gsap.from("[data-node]", { y: 18, opacity: 0, duration: 0.7, ease: "expo.out", stagger: 0.07 });
      gsap.from("[data-wire]", { scaleX: 0, scaleY: 0, transformOrigin: "left top", duration: 0.8, ease: "expo.out", stagger: 0.07, delay: 0.15 });
    },
    { scope: root },
  );
  return (
    <div className={`@container ${className}`}>
    <ol ref={root} className="grid gap-0 @4xl:grid-cols-7" aria-label="Cura pipeline">
      {STAGES.map((st, i) => {
        const s = state[st.id];
        const next = STAGES[i + 1] ? state[STAGES[i + 1].id] : undefined;
        const flowing = next === "run" || (s === "run" && i < 1);
        return (
          <li key={st.id} data-node className="relative flex gap-3 pb-5 @4xl:flex-col @4xl:items-center @4xl:px-1 @4xl:pb-0 @4xl:text-center">
            {i < STAGES.length - 1 && (
              <span data-wire aria-hidden className="absolute top-[50px] bottom-1 left-[20px] w-px bg-line-2 @4xl:top-[21px] @4xl:right-[calc(-50%+28px)] @4xl:bottom-auto @4xl:left-[calc(50%+28px)] @4xl:h-px @4xl:w-auto">
                {(s === "done" || flowing) && <span className={`absolute inset-0 rounded-full ${flowing ? "wire-flow @4xl:wire-flow-x" : "bg-accent"}`} />}
              </span>
            )}
            <Node state={s} icon={st.icon} />
            <div className="min-w-0 pt-0.5 @4xl:pt-2.5">
              <p className="flex items-baseline gap-2 @4xl:justify-center">
                <span className="font-mono text-[0.65rem] text-ink-3">{String(i + 1).padStart(2, "0")}</span>
                <span className="text-[0.95rem] font-semibold">{st.title}</span>
                <span className="sr-only">, {STATE_WORD[s]}</span>
              </p>
              <p className="mt-0.5 text-xs leading-snug text-ink-3">{st.id === "structure" && engine ? engine : st.tech}</p>
              {stats?.[st.id] && (
                <p className={`mt-1.5 inline-block rounded-full border px-2 py-px font-mono text-[0.65rem] font-semibold ${s === "flag" ? "border-danger/45 text-danger" : s === "wait" ? "border-line-2 text-ink-3" : "border-accent-line text-accent"}`}>
                  {stats[st.id]}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
    </div>
  );
}

/** One-line pipeline for a header: where we are right now. */
export function PipelineStrip({ state, className = "" }: { state: Record<StageId, StageState>; className?: string }) {
  return (
    <ol className={`flex flex-wrap items-center gap-x-1 gap-y-1.5 ${className}`} aria-label="Pipeline progress">
      {STAGES.map((st, i) => {
        const s = state[st.id];
        const I = st.icon;
        return (
          <li key={st.id} className="flex shrink-0 items-center gap-1">
            <span
              title={st.tech}
              className={`inline-flex h-7 items-center gap-1 rounded-full border px-2 text-[0.72rem] font-semibold transition-colors duration-500 ${
                s === "run" ? "border-accent bg-accent text-on-accent" : s === "done" ? "border-accent-line text-accent" : s === "flag" ? "border-danger/50 bg-danger-soft text-danger" : "border-line text-ink-3"
              }`}
            >
              {s === "done" ? <Check size={13} strokeWidth={2.5} /> : s === "flag" ? <ShieldAlert size={13} strokeWidth={2} /> : <I size={13} strokeWidth={2} className={s === "run" ? "live-dot" : ""} />}
              {st.title}
              <span className="sr-only">, {STATE_WORD[s]}</span>
            </span>
            {i < STAGES.length - 1 && <span aria-hidden className={`h-px w-2 ${s === "done" ? "bg-accent" : "bg-line-2"}`} />}
          </li>
        );
      })}
    </ol>
  );
}
