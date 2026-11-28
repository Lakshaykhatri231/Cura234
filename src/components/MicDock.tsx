"use client";
// The mic dock: one big mic, what Cura heard and said, what needs a "Haan", and a few
// things worth saying next. Typed input goes through the same pipeline as speech.
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { Check, ChevronRight, Mic, MicOff, Pause, Play, RotateCcw, Send } from "lucide-react";
import { useSession, shownState } from "@/voice/session";
import { CONFIRM_MS, cancelPending, chooseLasa, confirmPending, handleUtterance, micTap } from "@/voice/engine";
import { demoNext, demoReset, demoToggleAuto } from "@/voice/demo";
import { meter } from "@/voice/audio";
import { chipsFor } from "@/voice/commands";
import { DEMO } from "@/data/scenario";
import { STATE_LABEL } from "@/lib/i18n/replies";
import { db } from "@/lib/db/dexie";
import type { PendingItem } from "@/types";
import { btn } from "./ui";

function MicButton() {
  const s = useSession();
  const ring = useRef<HTMLSpanElement>(null);
  const bars = useRef<HTMLSpanElement>(null);
  useEffect(
    () =>
      meter.subscribe((level) => {
        ring.current?.style.setProperty("--level", level.toFixed(3));
        // reduced motion: a static 5-bar meter instead of the moving ring
        bars.current?.querySelectorAll("i").forEach((el, i) => ((el as HTMLElement).style.opacity = level * 5 > i ? "1" : "0.25"));
      }),
    [],
  );
  const live = s.mic === "open" || s.mode === "consulting";
  const paused = s.mode === "paused";
  const busy = s.mode === "processing";
  const label = busy ? "Structuring notes" : paused ? "Resume consultation" : s.mode === "consulting" ? "Pause consultation" : live ? "Stop listening" : "Start listening";
  return (
    <div className="relative flex shrink-0 flex-col items-center gap-1">
      <span className="relative flex size-24 items-center justify-center md:size-28 xl:size-[88px]">
        {live && <span ref={ring} aria-hidden className="mic-ring absolute inset-0 rounded-full border-4 border-accent" />}
        <button
          type="button"
          onClick={() => void micTap()}
          disabled={busy}
          aria-label={label}
          aria-pressed={live}
          className={`relative flex size-[84%] items-center justify-center rounded-full border-2 border-accent transition-colors duration-150 ${live ? "bg-accent text-on-accent" : "bg-surface text-accent"} disabled:border-line disabled:text-ink-2`}
        >
          {paused ? <Play size={34} strokeWidth={1.75} /> : s.mode === "consulting" ? <Pause size={34} strokeWidth={1.75} /> : s.error ? <MicOff size={34} strokeWidth={1.75} /> : <Mic size={34} strokeWidth={1.75} />}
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
  const r = 20;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative flex size-12 shrink-0 items-center justify-center" role="timer" aria-label={`${Math.ceil(left / 1000)} seconds to confirm`}>
      <svg viewBox="0 0 48 48" className="absolute inset-0 -rotate-90">
        <circle cx="24" cy="24" r={r} fill="none" stroke="var(--line)" strokeWidth="4" />
        <circle cx="24" cy="24" r={r} fill="none" stroke="var(--amber-ink)" strokeWidth="4" strokeDasharray={c} strokeDashoffset={c * (1 - left / CONFIRM_MS)} strokeLinecap="round" />
      </svg>
      <span className="mono text-base font-semibold">{Math.ceil(left / 1000)}</span>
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
    <div className="rise flex flex-wrap items-center gap-3 border-b border-amber-ink bg-amber-bg px-4 py-3" role="alertdialog" aria-label="Awaiting confirmation">
      {!pending.transient && <Countdown deadline={pending.deadline} />}
      <div className="min-w-0 flex-1 basis-64">
        <p className="label !text-amber-ink">Awaiting confirmation · nothing saved yet</p>
        <p className="text-xl font-medium text-ink">{pending.readback}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {pending.kind === "lasa" ? (
          pending.options!.map((o) => (
            <button key={o} type="button" className={`${btn.primary} min-h-14 px-6 text-xl`} onClick={() => void chooseLasa(o, "touch")}>
              {o}
            </button>
          ))
        ) : (
          <button type="button" className={btn.primary} onClick={() => void confirmPending("touch")}>
            <Check size={20} strokeWidth={1.75} />
            {yes}
          </button>
        )}
        <button type="button" className={btn.secondary} onClick={() => void cancelPending("touch")}>
          {no}
        </button>
      </div>
    </div>
  );
}

function DemoBar() {
  const s = useSession();
  const step = DEMO[s.demoIndex];
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface-2 px-4 py-2 text-base">
      <span className="label">Demo mode · scripted speech</span>
      {step ? (
        <button type="button" className={`${btn.secondary} min-w-0 flex-1 basis-56 justify-start`} disabled={s.demoBusy} onClick={() => void demoNext()}>
          <ChevronRight size={20} strokeWidth={1.75} className="shrink-0" />
          <span className="truncate">{step.say ? `Say: “${step.say}”` : step.label}</span>
        </button>
      ) : (
        <span className="flex-1 text-ink-2">Script finished.</span>
      )}
      <button type="button" className={btn.secondary} aria-pressed={s.demoAuto} onClick={demoToggleAuto}>
        {s.demoAuto ? <Pause size={18} strokeWidth={1.75} /> : <Play size={18} strokeWidth={1.75} />}
        {s.demoAuto ? "Stop auto-play" : "Auto-play"}
      </button>
      <button type="button" className={btn.secondary} onClick={demoReset} aria-label="Restart demo script">
        <RotateCcw size={18} strokeWidth={1.75} />
      </button>
      <span className="mono text-sm text-ink-2">
        {Math.min(s.demoIndex, DEMO.length)}/{DEMO.length}
      </span>
    </div>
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
  const idleHint = s.mic === "wake" ? "Say “Hey Cura”" : s.mic === "open" || s.mode === "consulting" ? "Listening…" : "Tap the mic or say “Hey Cura”";

  function send() {
    const text = typed.trim();
    if (!text) return;
    setTyped("");
    void handleUtterance({ text, method: "touch" });
  }

  return (
    <div className="fixed inset-x-0 bottom-0 z-[60] border-t border-line bg-surface print:hidden">
      {s.pending && <ConfirmBar pending={s.pending} />}
      {s.settings.demo && <DemoBar />}
      {/* phone: caption + mic, then chips, then the type box. Wider: mic on the right of both rows. */}
      <div className="mx-auto grid max-w-[1500px] grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-4 py-3">
          <div aria-live="polite" className={`min-h-14 min-w-0 ${s.settings.whisper ? "text-2xl" : "text-xl"}`}>
            <p className="label">{STATE_LABEL[state][s.settings.lang]}{s.noisy ? " · Noisy room" : ""}{s.mic === "wake" ? " · Wake on" : ""}</p>
            {s.interim ? (
              <p className="truncate text-interim">{s.interim}</p>
            ) : s.pending ? (
              <p className="truncate text-ink-2">{s.pending.kind === "lasa" ? "Say the name, or tap it." : "Say “Haan” to confirm, “Nahi” to cancel, or say the correction."}</p>
            ) : captionFresh && s.caption ? (
              <p className={`line-clamp-2 ${s.caption.from === "cura" ? "font-medium text-ink" : "text-ink-2"}`}>
                {s.caption.from === "heard" && <span className="label mr-2">Heard</span>}
                {s.caption.text}
              </p>
            ) : (
              <p className="truncate text-ink-2">{s.error ?? idleHint}</p>
            )}
          </div>
          <div className="md:row-span-2">
            <MicButton />
          </div>
          <div className="col-span-2 flex min-w-0 flex-col gap-2 md:col-span-1 md:flex-row md:flex-wrap md:items-center">
            <div className="flex gap-2 overflow-x-auto md:flex-wrap md:overflow-visible">
            {chips.map((c) => (
              <button
                key={c.label}
                type="button"
                className="min-h-12 shrink-0 rounded-md border border-line bg-bg px-3 text-base font-medium whitespace-nowrap text-ink hover:border-accent md:min-h-10"
                onClick={() => (c.run ? void handleUtterance({ text: c.run, method: "touch" }) : s.set({ prefill: c.fill ?? "" }))}
              >
                {c.label}
              </button>
            ))}
            </div>
            <form
              className="flex min-w-0 flex-1 items-center gap-2 md:basis-64"
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
            >
              <label htmlFor="type-box" className="sr-only">
                Type instead of speaking
              </label>
              <input
                id="type-box"
                ref={input}
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder="Type instead of speaking"
                autoComplete="off"
                className="min-h-12 min-w-0 flex-1 rounded-md border border-line bg-bg px-3 text-base placeholder:text-ink-2 md:min-h-10"
              />
              <button type="submit" className="flex size-12 shrink-0 items-center justify-center rounded-md border border-line text-accent md:size-10" aria-label="Send typed command">
                <Send size={20} strokeWidth={1.75} />
              </button>
            </form>
          </div>
      </div>
    </div>
  );
}
