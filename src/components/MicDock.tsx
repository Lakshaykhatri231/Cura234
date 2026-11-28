"use client";
// The mic dock: one big mic (the voice orb), what Cura heard and said, what needs a
// "Haan", and a few things worth saying next. Typed input goes through the same pipeline as speech.
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { Check, ChevronRight, CornerDownLeft, Mic, MicOff, Pause, Play, RotateCcw, X } from "lucide-react";
import { useSession, shownState, type Shown } from "@/voice/session";
import { CONFIRM_MS, cancelPending, chooseLasa, confirmPending, handleUtterance, micTap } from "@/voice/engine";
import { demoNext, demoReset, demoToggleAuto } from "@/voice/demo";
import { meter } from "@/voice/audio";
import { chipsFor } from "@/voice/commands";
import { DEMO } from "@/data/scenario";
import { STATE_LABEL } from "@/lib/i18n/replies";
import { db } from "@/lib/db/dexie";
import type { PendingItem } from "@/types";
import type { OrbTone } from "./fx/VoiceOrb";
import { btn } from "./ui";

const VoiceOrb = dynamic(() => import("./fx/VoiceOrb"), { ssr: false });

const ORB_TONE: Record<Shown, OrbTone> = {
  idle: "idle", listening: "listening", consulting: "listening", paused: "idle", processing: "processing",
  speaking: "listening", awaiting: "awaiting", saved: "saved", error: "error",
};

function MicButton({ state }: { state: Shown }) {
  const s = useSession();
  const ring = useRef<HTMLSpanElement>(null);
  const bars = useRef<HTMLSpanElement>(null);
  useEffect(
    () =>
      meter.subscribe((level) => {
        ring.current?.style.setProperty("--level", level.toFixed(3));
        // reduced motion: a static 5-bar meter instead of the moving orb
        bars.current?.querySelectorAll("i").forEach((el, i) => ((el as HTMLElement).style.opacity = level * 5 > i ? "1" : "0.25"));
      }),
    [],
  );
  const live = s.mic === "open" || s.mode === "consulting";
  const paused = s.mode === "paused";
  const busy = s.mode === "processing";
  const label = busy ? "Structuring notes" : paused ? "Resume consultation" : s.mode === "consulting" ? "Pause consultation" : live ? "Stop listening" : "Start listening";
  return (
    <div className="relative flex shrink-0 flex-col items-center">
      <span className="relative flex size-24 items-center justify-center md:size-[104px]">
        <span className="pointer-events-none absolute -inset-3">
          <VoiceOrb tone={ORB_TONE[state]} detail={24} className="size-full" />
        </span>
        {live && <span ref={ring} aria-hidden className="mic-ring absolute inset-1 rounded-full border-2 border-accent/60" />}
        <button
          type="button"
          onClick={() => void micTap()}
          disabled={busy}
          aria-label={label}
          aria-pressed={live}
          className={`relative flex size-16 items-center justify-center rounded-full transition-all duration-300 active:scale-95 ${live ? "bg-bg-2/30 text-white" : "bg-bg-2/45 text-white hover:bg-bg-2/25"} ring-1 ring-white/20 backdrop-blur-[2px] disabled:opacity-70`}
        >
          {paused ? <Play size={28} strokeWidth={2} /> : s.mode === "consulting" ? <Pause size={28} strokeWidth={2} /> : s.error ? <MicOff size={28} strokeWidth={2} /> : <Mic size={28} strokeWidth={2} />}
        </button>
      </span>
      <span ref={bars} aria-hidden className="mic-bars h-3 items-end gap-0.5">
        {[0, 1, 2, 3, 4].map((i) => (
          <i key={i} className="block w-1.5 rounded-sm bg-accent" style={{ height: 4 + i * 2, opacity: 0.25 }} />
        ))}
      </span>
    </div>
  );
}

function Countdown({ deadline }: { deadline?: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(t);
  }, []);
  const left = deadline ? Math.max(0, deadline - now) : CONFIRM_MS;
  const r = 22;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative flex size-14 shrink-0 items-center justify-center" role="timer" aria-label={`${Math.ceil(left / 1000)} seconds to confirm`}>
      <svg viewBox="0 0 52 52" className="absolute inset-0 -rotate-90">
        <circle cx="26" cy="26" r={r} fill="none" stroke="var(--amber-line)" strokeWidth="3" />
        <circle cx="26" cy="26" r={r} fill="none" stroke="var(--amber-ink)" strokeWidth="3" strokeDasharray={c} strokeDashoffset={c * (1 - left / CONFIRM_MS)} strokeLinecap="round" />
      </svg>
      <span className="mono text-lg font-semibold text-amber-ink">{Math.ceil(left / 1000)}</span>
    </span>
  );
}

const CONFIRM_LABEL: Record<PendingItem["kind"], [string, string]> = {
  open_patient: ["Yes, open", "Not this patient"],
  review_now: ["Review notes", "Not now"],
  vitals: ["Confirm vitals", "Discard"],
  observation: ["Confirm note", "Discard"],
  med_edit: ["Confirm medicine", "Discard change"],
  med_add: ["Add medicine", "Discard"],
  med_remove: ["Remove medicine", "Keep it"],
  followup: ["Confirm follow-up", "Discard"],
  investigation: ["Add tests", "Discard"],
  approve: ["Approve prescription", "Not yet"],
  revise: ["Create version 2", "Keep as is"],
  lasa: ["", "Neither"],
};

/** Read-back, then Confirm or Change, with the 10 s countdown. Never confirms by itself. */
function ConfirmBar({ pending }: { pending: PendingItem }) {
  const [yes, no] = CONFIRM_LABEL[pending.kind];
  return (
    <div className="rise flex flex-wrap items-center gap-4 border-b border-amber-line bg-amber-bg px-5 py-4" role="alertdialog" aria-label="Awaiting confirmation">
      {!pending.transient && <Countdown deadline={pending.deadline} />}
      <div className="min-w-0 flex-1 basis-64">
        <p className="label !text-amber-ink">{pending.kind === "lasa" ? "Sound-alike check · which one did you say?" : "Read-back · nothing saved until you confirm"}</p>
        <p className="mt-0.5 text-xl font-semibold text-ink md:text-2xl">{pending.readback}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {pending.kind === "lasa" ? (
          pending.options!.map((o) => (
            <button key={o} type="button" className={`${btn.primary} min-h-14 px-7 text-xl`} onClick={() => void chooseLasa(o, "touch")}>
              {o}
            </button>
          ))
        ) : (
          <button type="button" className={btn.primary} onClick={() => void confirmPending("touch")}>
            <Check size={20} strokeWidth={2} />
            {yes}
            <span className="rounded-md bg-on-accent/15 px-1.5 font-mono text-xs">Haan</span>
          </button>
        )}
        <button type="button" className={btn.secondary} onClick={() => void cancelPending("touch")}>
          <X size={18} strokeWidth={1.75} />
          {no}
        </button>
      </div>
    </div>
  );
}

function DemoBar() {
  const s = useSession();
  const step = DEMO[s.demoIndex];
  const pct = Math.min(1, s.demoIndex / DEMO.length);
  return (
    <div className="relative flex flex-wrap items-center gap-2 border-b border-line px-4 py-2 text-base">
      <span aria-hidden className="absolute top-0 left-0 h-px bg-saffron transition-[width] duration-500" style={{ width: `${pct * 100}%` }} />
      <span className="inline-flex items-center gap-1.5 rounded-full border border-saffron/40 px-2.5 py-0.5 font-mono text-xs font-semibold text-saffron">
        <span className="live-dot size-1.5 rounded-full bg-saffron" /> DEMO
      </span>
      {step ? (
        <button type="button" className="flex min-h-10 min-w-0 flex-1 basis-56 items-center gap-2 rounded-full px-2 text-left hover:bg-surface-2" disabled={s.demoBusy} onClick={() => void demoNext()}>
          <ChevronRight size={18} strokeWidth={1.75} className="shrink-0 text-saffron" />
          <span className="truncate">{step.say ? <>Say: <span className="font-semibold">“{step.say}”</span></> : step.label}</span>
        </button>
      ) : (
        <span className="flex-1 text-ink-2">Script finished.</span>
      )}
      <button type="button" className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line-2 px-3 text-sm font-medium hover:border-accent-line" aria-pressed={s.demoAuto} onClick={demoToggleAuto}>
        {s.demoAuto ? <Pause size={15} strokeWidth={1.75} /> : <Play size={15} strokeWidth={1.75} />}
        {s.demoAuto ? "Stop auto-play" : "Auto-play"}
      </button>
      <button type="button" className="flex size-10 items-center justify-center rounded-full border border-line-2 hover:border-accent-line" onClick={demoReset} aria-label="Restart demo script">
        <RotateCcw size={15} strokeWidth={1.75} />
      </button>
      <span className="mono text-sm text-ink-3">
        {Math.min(s.demoIndex, DEMO.length)}/{DEMO.length}
      </span>
    </div>
  );
}

/** A small level waveform next to the caption, driven by the meter. */
function Wave() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const bars = () => ref.current?.querySelectorAll("i") ?? [];
    let lvl = 0;
    let raf = 0;
    const off = meter.subscribe((l) => (lvl = Math.max(lvl, l)));
    const loop = () => {
      raf = requestAnimationFrame(loop);
      bars().forEach((el, i) => {
        const h = 0.15 + lvl * (0.6 + 0.4 * Math.sin(performance.now() / 120 + i * 1.7));
        (el as HTMLElement).style.transform = `scaleY(${Math.min(1, Math.max(0.12, h))})`;
      });
      lvl *= 0.9;
    };
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      off();
    };
  }, []);
  return (
    <span ref={ref} aria-hidden className="inline-flex h-4 items-center gap-[2px]">
      {Array.from({ length: 12 }, (_, i) => (
        <i key={i} className="block h-4 w-[3px] origin-center scale-y-[0.15] rounded-full bg-accent" />
      ))}
    </span>
  );
}

export function MicDock() {
  const s = useSession();
  const path = usePathname();
  const input = useRef<HTMLInputElement>(null);
  const enc = useLiveQuery(() => (s.encounterId ? db.encounters.get(s.encounterId) : undefined), [s.encounterId]);
  const [now, setNow] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);

  // The type box lives in the store so a chip or a tapped medicine can start a command in it.
  const typed = s.prefill;
  const setTyped = (prefill: string) => s.set({ prefill });
  useEffect(() => {
    if (typed.endsWith(" ")) input.current?.focus();
  }, [typed]);

  const state = shownState(s, now);
  const chips = chipsFor({ path, role: s.user?.role ?? null, mode: s.mode, pending: !!s.pending, approved: enc?.status === "approved", hasPatient: !!s.patientId });
  const captionFresh = s.caption && (s.settings.whisper || s.speaking || now - s.caption.at < 6000 || !!s.pending);
  const idleHint = s.mic === "wake" ? "Say “Hey Cura”" : s.mic === "open" || s.mode === "consulting" ? "Listening…" : "Tap the orb or say “Hey Cura”";
  const live = s.mic === "open" || s.mode === "consulting";

  function send() {
    const text = typed.trim();
    if (!text) return;
    setTyped("");
    void handleUtterance({ text, method: "touch" });
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] px-2 pb-2 md:px-4 md:pb-4 print:hidden">
      <div className="glass pointer-events-auto mx-auto max-w-[1180px] overflow-hidden rounded-[28px] shadow-[0_30px_80px_-30px_rgba(0,0,0,0.8)]">
        {s.pending && <ConfirmBar pending={s.pending} />}
        {s.settings.demo && <DemoBar />}
        <div className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 px-3 py-2.5 md:grid-cols-[auto_minmax(0,1fr)_minmax(0,1.15fr)] md:px-4">
          <MicButton state={state} />
          <div aria-live="polite" className={`min-w-0 ${s.settings.whisper ? "text-2xl" : "text-xl"}`}>
            <p className="label flex items-center gap-2">
              {live ? <Wave /> : <span className={`size-1.5 rounded-full ${state === "awaiting" ? "bg-amber-ink" : state === "saved" ? "bg-ok" : state === "error" ? "bg-danger" : "bg-ink-3"}`} />}
              {STATE_LABEL[state][s.settings.lang]}
              {s.noisy ? " · Noisy room" : ""}
              {s.mic === "wake" ? " · Wake on" : ""}
            </p>
            {s.interim ? (
              <p className="truncate text-interim">{s.interim}</p>
            ) : s.pending ? (
              <p className="truncate text-ink-2">{s.pending.kind === "lasa" ? "Say the name, or tap it." : "Say “Haan” to confirm, “Nahi” to cancel, or say the correction."}</p>
            ) : captionFresh && s.caption ? (
              <p className={`line-clamp-2 ${s.caption.from === "cura" ? "font-medium text-ink" : "text-ink-2"}`}>
                {s.caption.from === "heard" ? <span className="label mr-2">Heard</span> : <span className="mr-2 font-display text-2xl text-accent">Cura</span>}
                {s.caption.text}
              </p>
            ) : (
              <p className="truncate text-ink-2">{s.error ?? idleHint}</p>
            )}
          </div>
          <div className="col-span-2 flex min-w-0 flex-col gap-2 md:col-span-1">
            <div className="flex gap-1.5 overflow-x-auto pb-0.5 md:flex-wrap md:overflow-visible">
              {chips.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  className="min-h-11 shrink-0 rounded-full border border-line-2 bg-surface-2/60 px-3.5 text-sm font-medium whitespace-nowrap text-ink transition-all hover:-translate-y-px hover:border-accent-line hover:text-accent active:translate-y-0 md:min-h-9"
                  onClick={() => (c.run ? void handleUtterance({ text: c.run, method: "touch" }) : s.set({ prefill: c.fill ?? "" }))}
                >
                  “{c.label}”
                </button>
              ))}
            </div>
            <form
              className="field flex min-w-0 items-center gap-2 !pr-1.5"
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
            >
              <label htmlFor="type-box" className="sr-only">
                Type instead of speaking
              </label>
              <span aria-hidden className="font-mono text-sm text-ink-3">/</span>
              <input
                id="type-box"
                ref={input}
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder="Type instead of speaking"
                autoComplete="off"
                className="min-h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-ink-3"
              />
              <button type="submit" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent transition-transform active:scale-95" aria-label="Send typed command">
                <CornerDownLeft size={17} strokeWidth={2} />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
