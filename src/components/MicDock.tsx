"use client";

import { useEffect, useState, type FormEvent } from "react";
import { answerChoice, answerNo, answerYes, handleUtterance, toggleMic } from "@/voice/engine";
import { STATUS_LABELS, useSession, voiceStatus, type VoiceStatus } from "@/voice/session";

const TONE: Record<VoiceStatus, { mic: string; text: string }> = {
  off: { mic: "bg-sheet text-graphite border-graphite", text: "text-muted" },
  listening: { mic: "bg-ink text-white border-ink", text: "text-ink" },
  processing: { mic: "bg-ink text-white border-ink", text: "text-ink" },
  confirm: { mic: "bg-amber text-white border-amber animate-pulse-ring", text: "text-amber" },
  awaiting: { mic: "bg-amber text-white border-amber", text: "text-amber" },
  saved: { mic: "bg-register text-white border-register", text: "text-register" },
  paused: { mic: "bg-sheet text-muted border-muted", text: "text-muted" },
};

function hint(s: { hasPatient: boolean; consulting: boolean; encStatus?: string; role: string }): string {
  if (s.consulting) return "Speak normally. To finish, say “Cura, end consultation”.";
  if (s.encStatus === "review") return "Say “Haan” to confirm, “change dose to 500 mg”, or “approve”.";
  if (s.encStatus === "approved") return "Say “next patient”, or “print prescription”.";
  if (s.hasPatient && s.role === "nurse") return "Say “Record BP 130 over 85, temperature 99, pulse 82”.";
  if (s.hasPatient) return "Say “start consultation”, or ask “How has BP changed over six months?”";
  return "Say “Cura, open Ramesh Sharma”.";
}

/** The one control that is always on screen: the mic, Cura's reply, and a typed fallback. */
export function MicDock() {
  const s = useSession();
  const [typed, setTyped] = useState("");
  const status = voiceStatus(s);
  const tone = TONE[status];

  // Saving is the moment that matters most: a short tick on phones, on the same frame the dock turns green.
  useEffect(() => {
    if (s.savedFlash && window.matchMedia("(pointer: coarse)").matches) navigator.vibrate?.(12);
  }, [s.savedFlash]);

  function submit(e: FormEvent) {
    e.preventDefault();
    const text = typed.trim();
    if (!text) return;
    setTyped("");
    // Typed words take exactly the same path as spoken ones.
    void handleUtterance(text, 1, "typed");
  }

  return (
    <div data-mic-dock className="no-print dock-material fixed inset-x-0 bottom-0 z-20 border-t border-rule shadow-[0_-8px_24px_-18px_rgb(29_37_48/0.5)]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 sm:gap-x-5 sm:py-3">
        <button
          type="button"
          onClick={toggleMic}
          aria-pressed={s.micOn}
          aria-label={s.micOn ? "Turn microphone off" : "Turn microphone on"}
          className={`mic-press grid h-16 w-16 shrink-0 sm:h-[72px] sm:w-[72px] place-items-center rounded-full border-2 ${tone.mic}`}
          // The ring follows the live input level: silence leaves it still, speech widens it.
          style={status === "listening" ? { boxShadow: `0 0 0 ${3 + Math.round((s.level ?? 0) * 14)}px color-mix(in srgb, var(--color-ink) 22%, transparent)`, transition: "box-shadow 90ms linear" } : undefined}
        >
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <rect x="9" y="3" width="6" height="11" rx="3" />
            <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
          </svg>
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <span key={status} className={`display fade-in text-2xl font-semibold ${tone.text}`} data-testid="voice-status">
              {STATUS_LABELS[status]}
            </span>
            {status === "awaiting" && <span className="fade-in text-sm text-amber">Not saved until you answer.</span>}
            {s.demo && <span className="text-sm font-semibold text-muted">Demo mode · scripted voice</span>}
            {s.interim && <span className="truncate text-muted italic">{s.interim}</span>}
          </div>

          {/* Cura's reply: read out by screen readers as it changes. */}
          <p aria-live="polite" className="mt-0.5 text-[1.05rem] font-medium text-graphite" data-testid="cura-reply">
            {/* The live region stays mounted so it is announced; only the words inside re-mount and fade in. */}
            <span key={s.error ?? s.reply?.text ?? "hint"} className="fade-in">
              {s.error ?? s.reply?.text ?? hint({ hasPatient: Boolean(s.patient), consulting: s.consulting, encStatus: s.enc?.status, role: s.role })}
            </span>
          </p>

          {s.pending ? (
            <div key={s.pending.prompt} className="rise-in mt-2 flex flex-wrap gap-2">
              {s.pending.kind === "yesno" && (
                <>
                  <button type="button" onClick={() => void answerYes("tap")} className="rounded bg-register px-5 py-2.5 font-semibold text-white">
                    Haan, confirm
                  </button>
                  <button type="button" onClick={() => void answerNo()} className="rounded border border-graphite px-5 py-2.5 font-semibold">
                    Nahi
                  </button>
                </>
              )}
              {s.pending.kind === "choice" &&
                s.pending.options?.map((o) => (
                  <button key={o} type="button" onClick={() => void answerChoice(o)} className="rounded border-2 border-stamp px-5 py-2.5 font-semibold text-stamp">
                    {o}
                  </button>
                ))}
              {s.pending.kind === "value" && s.pending.options && (
                <span className="self-center text-sm text-muted">{s.pending.options.join("  /  ")}</span>
              )}
              {s.pending.kind !== "yesno" && (
                <button type="button" onClick={() => void answerNo()} className="rounded border border-rule px-4 py-2.5">
                  Cancel
                </button>
              )}
            </div>
          ) : (
            (s.reply || s.error) && (
              <p className="mt-0.5 text-sm text-muted">{hint({ hasPatient: Boolean(s.patient), consulting: s.consulting, encStatus: s.enc?.status, role: s.role })}</p>
            )
          )}
        </div>

        <form onSubmit={submit} className="flex w-full gap-2 sm:w-80">
          <label htmlFor="typed" className="sr-only">
            Type instead of speaking
          </label>
          <input
            id="typed"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Type instead of speaking"
            autoComplete="off"
            className="min-w-0 flex-1 rounded border border-rule bg-white px-3 py-2.5 placeholder:text-muted"
          />
          <button type="submit" className="rounded bg-graphite px-4 py-2.5 font-semibold text-white">
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
