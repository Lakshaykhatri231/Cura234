"use client";
// Entry screen and product story. First screen: what Cura is, the voice orb, and sign-in
// (pick a role, any 4-digit PIN works) or a one-tap guided demo.
import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { SplitText } from "gsap/SplitText";
import { ArrowRight, ClipboardList, Delete, Play, Stethoscope } from "lucide-react";
import { useSession } from "@/voice/session";
import { login } from "@/voice/engine";
import { demoReset } from "@/voice/demo";
import { USERS } from "@/data/seed";
import type { Lang } from "@/types";
import { Wordmark } from "./Brand";
import { FreqGlyph } from "./Dose";
import { Showcase } from "./Showcase";
import { btn } from "./ui";

const VoiceOrb = dynamic(() => import("./fx/VoiceOrb"), { ssr: false });

gsap.registerPlugin(useGSAP, SplitText);

const LANGS: { key: Lang; label: string }[] = [
  { key: "en", label: "EN" },
  { key: "hinglish", label: "Hinglish" },
  { key: "hi", label: "हिन्दी" },
];

/** Small proof cards around the orb: a spoken line and what it became. */
function OrbCards() {
  return (
    <>
      <div data-float className="panel absolute top-[8%] left-0 w-[min(16rem,66%)] p-3">
        <p className="label !text-saffron">Patient · L2</p>
        <p className="mt-1 text-sm leading-snug">
          Doctor sahab, <span className="w-term">bukhar</span> <span className="w-dose">teen din</span> se hai, <span className="w-term">body ache</span> bhi hai.
        </p>
      </div>
      <div data-float className="panel absolute top-[44%] right-0 p-3">
        <p className="label">Structured</p>
        <div className="mt-1.5 flex flex-wrap gap-1">
          <span className="inline-flex items-center gap-1 rounded-full border border-accent-line bg-accent-soft py-0.5 pr-1 pl-2 text-xs font-semibold">
            Fever <span className="mono rounded-full bg-surface px-1.5">3 days</span>
          </span>
          <span className="rounded-full border border-accent-line bg-accent-soft px-2 py-0.5 text-xs font-semibold">Myalgia</span>
        </div>
      </div>
      <div data-float className="panel absolute bottom-[6%] left-[6%] p-3">
        <p className="flex items-baseline gap-2">
          <span className="font-bold">Dolo</span>
          <span className="mono text-xs font-semibold text-ink-2">650 mg</span>
        </p>
        <div className="mt-1.5">
          <FreqGlyph freq="TDS" />
        </div>
      </div>
    </>
  );
}

export function RoleEntry() {
  const s = useSession();
  const root = useRef<HTMLDivElement>(null);
  const [role, setRole] = useState<"doctor" | "nurse" | null>(null);
  const [pin, setPin] = useState("");

  function press(d: string) {
    const next = (pin + d).slice(0, 4);
    setPin(next);
    if (next.length === 4 && role) setTimeout(() => void login(role), 180);
  }
  async function guidedDemo() {
    s.setSettings({ demo: true });
    demoReset();
    await login("doctor");
  }

  useGSAP(
    () => {
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
        SplitText.create("[data-split]", {
          type: "words,lines",
          mask: "lines",
          autoSplit: true,
          onSplit: (self) => gsap.from(self.words, { yPercent: 110, duration: 1, ease: "expo.out", stagger: 0.045 }),
        });
        gsap.from("[data-enter]", { y: 14, opacity: 0, duration: 0.9, ease: "expo.out", stagger: 0.07, delay: 0.35 });
        gsap.from("[data-orb]", { scale: 0.75, opacity: 0, duration: 1.4, ease: "expo.out", delay: 0.15 });
        gsap.from("[data-float]", { y: 16, opacity: 0, duration: 0.9, ease: "expo.out", stagger: 0.12, delay: 0.7 });
        gsap.utils.toArray<HTMLElement>("[data-float]").forEach((el, i) => {
          gsap.to(el, { y: i % 2 ? 6 : -6, duration: 3.2 + i * 0.5, ease: "sine.inOut", yoyo: true, repeat: -1, delay: 1.6 });
        });
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} className="min-h-dvh overflow-x-clip">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 pt-5 md:px-8">
        <Wordmark size={26} />
        <div className="flex rounded-full border border-line-2 bg-surface p-0.5" role="group" aria-label="Cura replies in">
          {LANGS.map((l) => (
            <button key={l.key} type="button" aria-pressed={s.settings.lang === l.key} onClick={() => s.setSettings({ lang: l.key })} className={`min-h-8 rounded-full px-3 text-sm font-medium transition-colors ${s.settings.lang === l.key ? "bg-ink text-bg" : "text-ink-2 hover:text-ink"}`}>
              {l.label}
            </button>
          ))}
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-x-8 gap-y-4 px-5 pt-10 pb-12 md:px-8 lg:min-h-[calc(100dvh-4.5rem)] lg:grid-cols-[1.1fr_1fr] lg:pt-0">
          <div className="relative z-10 min-w-0">
            <p data-enter className="inline-flex items-center gap-2 rounded-full border border-line-2 bg-surface px-2.5 py-0.5 text-sm text-ink-2">
              <span className="live-dot size-1.5 rounded-full bg-accent" />
              Voice-first notes for Indian OPDs
            </p>
            <h1 data-split className="mt-4 max-w-xl text-[clamp(2.2rem,4.6vw,3.7rem)] leading-[1.02] font-semibold tracking-[-0.04em]">
              Talk to the patient. <span className="display text-accent italic">Cura writes the note.</span>
            </h1>
            <p data-enter className="mt-4 max-w-md text-lg text-ink-2">
              Hinglish in. A sourced note and prescription out. Nothing saved without <span className="font-semibold text-ink">“Haan”</span>.
            </p>

            <div data-enter className="mt-6 flex flex-wrap items-center gap-2">
              <button type="button" className={btn.primary} onClick={() => void guidedDemo()}>
                <Play size={15} strokeWidth={2.25} />
                Play the demo
              </button>
              <span className="text-sm text-ink-3">No mic needed</span>
            </div>

            <div data-enter className="mt-8 max-w-md">
              {!role ? (
                <>
                  <p className="label mb-2">Or sign in</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(["doctor", "nurse"] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          setRole(r);
                          setPin("");
                        }}
                        className="group flex min-h-12 items-center gap-2.5 rounded-xl border border-line-2 bg-surface px-3 text-left transition-all hover:-translate-y-px hover:border-accent-line"
                      >
                        <span className="flex size-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
                          {r === "doctor" ? <Stethoscope size={16} strokeWidth={1.75} /> : <ClipboardList size={16} strokeWidth={1.75} />}
                        </span>
                        <span className="min-w-0 leading-tight">
                          <span className="block text-sm font-semibold">{USERS[r].name}</span>
                          <span className="block truncate text-xs text-ink-3">{USERS[r].unit}</span>
                        </span>
                        <ArrowRight size={15} strokeWidth={1.75} className="ml-auto text-ink-3 transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <div className="rise panel flex flex-wrap items-center gap-5 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="label">PIN · {USERS[role].name}</p>
                    <p className="mt-2.5 flex h-6 items-center gap-2.5" aria-live="polite" aria-label={`${pin.length} of 4 digits entered`}>
                      {[0, 1, 2, 3].map((i) => (
                        <span key={i} className={`size-3 rounded-full border-2 transition-all duration-200 ${i < pin.length ? "border-accent bg-accent" : "border-line-2"}`} />
                      ))}
                    </p>
                    <p className="mt-1 text-xs text-ink-3">Any four digits.</p>
                    <div className="mt-2 flex gap-1">
                      <button type="button" className={`${btn.secondary} !min-h-8 !px-3 !text-xs`} onClick={() => void login(role)}>
                        Use demo PIN
                      </button>
                      <button type="button" className={`${btn.quiet} !min-h-8 !text-xs`} onClick={() => setRole(null)}>
                        Back
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                      <button key={d} type="button" onClick={() => press(d)} className="mono size-11 rounded-lg border border-line-2 bg-surface font-semibold transition-all hover:border-accent-line hover:text-accent active:scale-95">
                        {d}
                      </button>
                    ))}
                    <span />
                    <button type="button" onClick={() => press("0")} className="mono size-11 rounded-lg border border-line-2 bg-surface font-semibold transition-all hover:border-accent-line hover:text-accent active:scale-95">
                      0
                    </button>
                    <button type="button" onClick={() => setPin(pin.slice(0, -1))} className="flex size-11 items-center justify-center rounded-lg border border-line-2 bg-surface transition-all hover:border-accent-line active:scale-95" aria-label="Delete last digit">
                      <Delete size={16} strokeWidth={1.75} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="relative mx-auto aspect-square w-full max-w-[520px]">
            <div data-orb className="absolute inset-[10%]">
              <VoiceOrb reactive={false} interactive detail={40} className="size-full" />
            </div>
            <OrbCards />
          </div>
        </section>

        <Showcase />
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-6 text-sm text-ink-3 md:px-8">
        <Wordmark size={20} />
        <p>Prototype · synthetic patients · Chrome or Edge for live voice</p>
      </footer>
    </div>
  );
}
