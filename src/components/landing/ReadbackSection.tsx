"use client";
// Homepage: nothing is saved until "Haan". A read-back card plays the real flow on a loop:
// Cura reads the medicine back, the 10 s ring runs, the doctor says "Haan", it is saved.
// A second card shows the sound-alike question ("Losar or Lasix?").
import { useEffect, useState } from "react";
import { BadgeCheck, Ban, Check, Lock, Mic, ShieldQuestion, Volume2 } from "lucide-react";

const PHASES = 4; // 0 read-back, 1 counting, 2 "Haan", 3 saved
const STEP_MS = 1900;

function useCycle(n: number, ms: number) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((x) => (x + 1) % n), ms);
    return () => clearInterval(t);
  }, [n, ms]);
  return i;
}

export function ReadbackSection() {
  const phase = useCycle(PHASES, STEP_MS);
  const lasa = useCycle(2, 2600);
  const saved = phase === 3;
  const r = 20;
  const c = 2 * Math.PI * r;

  return (
    <section id="safety" className="scroll-mt-16 bg-[oklch(0.96_0.04_111)]">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-[1fr_1fr] lg:gap-16">
        <div data-reveal>
          <p className="text-sm font-semibold tracking-wide text-[var(--accent)] uppercase">Careful by design</p>
          <h2 className="serif mt-4 text-5xl leading-[1.02] sm:text-6xl">
            Nothing is saved until you say <span className="text-[var(--accent)] italic">“Haan”.</span>
          </h2>
          <p className="mt-5 max-w-md text-base leading-7 text-[var(--ink-2)]">Every medicine, dose and vital is read back. Silence never confirms.</p>
          <ul className="mt-8 grid gap-px border border-[var(--line)] bg-[var(--line)] sm:grid-cols-3">
            {[
              { i: Ban, t: "Never diagnoses" },
              { i: ShieldQuestion, t: "Asks on sound-alikes" },
              { i: BadgeCheck, t: "Locks when approved" },
            ].map(({ i: I, t }) => (
              <li key={t} className="flex items-center gap-2.5 bg-[var(--surface)] px-4 py-3.5 text-sm font-semibold">
                <I size={16} strokeWidth={1.75} className="shrink-0 text-[var(--accent)]" />
                {t}
              </li>
            ))}
          </ul>
        </div>

        <div data-reveal className="relative space-y-4">
          <div className="border border-[var(--line)] bg-[var(--surface)] shadow-[var(--editorial)]" aria-live="off">
            <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-3 text-xs font-semibold tracking-wider text-[var(--ink-3)] uppercase">
              <span className="flex items-center gap-2">
                <Volume2 size={14} strokeWidth={2} className="text-[var(--accent)]" /> Read-back
              </span>
              <span className={`flex items-center gap-1.5 transition-colors duration-500 ${saved ? "text-[oklch(0.5_0.12_155)]" : "text-[oklch(0.55_0.13_65)]"}`}>
                {saved ? <Lock size={12} strokeWidth={2.25} /> : <span className="live-dot size-1.5 rounded-full bg-current" />}
                {saved ? "Saved" : "Not saved yet"}
              </span>
            </div>
            <div className="flex items-center gap-5 px-5 py-6">
              <span className="relative flex size-14 shrink-0 items-center justify-center">
                <svg viewBox="0 0 48 48" className="absolute inset-0 -rotate-90">
                  <circle cx="24" cy="24" r={r} fill="none" stroke="var(--line)" strokeWidth="3" />
                  <circle
                    cx="24"
                    cy="24"
                    r={r}
                    fill="none"
                    stroke={saved ? "oklch(0.5 0.12 155)" : "var(--accent)"}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray={c}
                    strokeDashoffset={phase === 0 ? 0 : phase === 1 ? c * 0.45 : phase === 2 ? c * 0.62 : 0}
                    style={{ transition: "stroke-dashoffset 1.8s linear, stroke 0.4s" }}
                  />
                </svg>
                {saved ? <Check size={20} strokeWidth={2.5} className="text-[oklch(0.5_0.12_155)]" /> : <span className="mono text-sm font-semibold">{phase === 0 ? 10 : phase === 1 ? 6 : 4}</span>}
              </span>
              <p className="serif text-2xl leading-snug sm:text-[1.7rem]">Augmentin 625 mg, twice daily, five days. Confirm?</p>
            </div>
            <div className="flex min-h-16 items-center gap-3 border-t border-[var(--line)] bg-[var(--bg-2)] px-5 py-3">
              <span className={`flex items-center gap-2.5 transition-all duration-500 ${phase >= 2 ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"}`}>
                <span className="flex size-8 items-center justify-center rounded-full bg-[var(--accent)] text-white">
                  <Mic size={15} strokeWidth={2} />
                </span>
                <span className="serif text-xl italic">“Haan”</span>
                <span aria-hidden className="flex h-4 items-center gap-[2px]">
                  {[8, 14, 10, 16, 9, 12].map((h, i) => (
                    <i key={i} className="eq block w-[2px] rounded-full bg-[var(--accent)]" style={{ height: h, animationDuration: `${0.6 + i * 0.1}s` }} />
                  ))}
                </span>
              </span>
              <span className={`ml-auto flex items-center gap-1.5 text-sm font-semibold text-[oklch(0.5_0.12_155)] transition-all duration-500 ${saved ? "opacity-100" : "opacity-0"}`}>
                <Check size={15} strokeWidth={2.5} /> Confirmed by voice · audit logged
              </span>
            </div>
          </div>

          <div className="ml-auto flex max-w-md flex-wrap items-center gap-3 border border-[var(--line)] bg-[var(--surface)] px-5 py-4 shadow-[var(--editorial)] sm:-mt-2 sm:mr-6">
            <ShieldQuestion size={18} strokeWidth={1.75} className="text-[oklch(0.55_0.2_27)]" />
            <span className="font-semibold">Did you say</span>
            {["Losar", "Lasix"].map((o, i) => (
              <span key={o} className={`border px-3 py-1 text-sm font-semibold transition-colors duration-500 ${lasa === i ? "border-[var(--accent)] bg-[var(--accent)] text-white" : "border-[var(--line-2)]"}`}>
                {o}
              </span>
            ))}
            <span className="font-semibold">?</span>
          </div>
        </div>
      </div>
    </section>
  );
}
