"use client";
// Entry screen and product story. First screen: what Cura is, the voice orb, and sign-in
// (pick a role, any 4-digit PIN works) or a one-tap guided demo. Below: the Hinglish-to-note
// transformation, the pipeline, what is real vs simulated, and the safety promises.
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
  { key: "en", label: "English" },
  { key: "hinglish", label: "Hinglish" },
  { key: "hi", label: "हिन्दी" },
];
const SOON = ["தமிழ்", "తెలుగు", "বাংলা", "मराठी"];

/** The small proof cards floating around the orb: a spoken line and what it became. */
function OrbCards() {
  return (
    <>
      <div data-float className="glass absolute top-[6%] left-[-4%] w-[min(19rem,70%)] rounded-2xl p-3.5 shadow-2xl">
        <p className="flex items-center gap-2">
          <span className="rounded-full border border-saffron/50 px-2 py-0.5 font-mono text-[0.65rem] font-semibold text-saffron">PATIENT · L2</span>
          <span className="live-dot size-1.5 rounded-full bg-accent" />
        </p>
        <p className="mt-1.5 text-base leading-snug">
          Doctor sahab, <span className="w-term">bukhar</span> <span className="w-dose">teen din</span> se hai, <span className="w-term">body ache</span> bhi hai.
        </p>
      </div>
      <div data-float className="glass absolute top-[38%] right-[-6%] w-[min(15rem,60%)] rounded-2xl p-3.5 shadow-2xl">
        <p className="label">Structured</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-line bg-accent-soft py-0.5 pr-1 pl-2.5 text-sm font-semibold">
            Fever <span className="mono rounded-full bg-bg-2 px-1.5 text-xs">3 days</span>
          </span>
          <span className="rounded-full border border-accent-line bg-accent-soft px-2.5 py-0.5 text-sm font-semibold">Myalgia</span>
          <span className="rounded-full border border-line-2 px-2.5 py-0.5 text-sm text-ink-2 line-through">Cough</span>
        </div>
      </div>
      <div data-float className="glass absolute bottom-[8%] left-[2%] w-[min(20rem,74%)] rounded-2xl p-3.5 shadow-2xl">
        <p className="flex items-baseline gap-2">
          <span className="text-lg font-bold">Dolo</span>
          <span className="rounded-md border border-line-2 px-1.5 font-mono text-xs font-semibold">650 mg</span>
          <span className="ml-auto font-mono text-[0.65rem] text-ink-3">paracetamol</span>
        </p>
        <div className="mt-2">
          <FreqGlyph freq="TDS" />
        </div>
      </div>
      <div data-float className="absolute right-[4%] bottom-[22%] hidden rounded-full border border-amber-line bg-amber-bg px-3.5 py-2 text-sm font-semibold text-amber-ink shadow-xl backdrop-blur sm:block">
        Did you say Losar or Lasix?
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
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        SplitText.create("[data-split]", {
          type: "words,lines",
          mask: "lines",
          autoSplit: true,
          onSplit: (self) => gsap.from(self.words, { yPercent: 115, duration: 1.1, ease: "expo.out", stagger: 0.05, delay: 0.1 }),
        });
        gsap.from("[data-enter]", { y: 24, opacity: 0, duration: 1, ease: "expo.out", stagger: 0.08, delay: 0.45 });
        gsap.from("[data-orb]", { scale: 0.6, opacity: 0, duration: 1.6, ease: "expo.out", delay: 0.2 });
        gsap.from("[data-float]", { y: 30, opacity: 0, duration: 1, ease: "expo.out", stagger: 0.15, delay: 0.9 });
        gsap.utils.toArray<HTMLElement>("[data-float]").forEach((el, i) => {
          gsap.to(el, { y: i % 2 ? 10 : -10, duration: 3 + i * 0.6, ease: "sine.inOut", yoyo: true, repeat: -1, delay: 1.9 });
        });
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} className="min-h-dvh overflow-x-clip">
      <header className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 px-5 pt-5 md:px-8">
        <Wordmark size={32} />
        <div className="flex flex-wrap items-center gap-2">
          <span className="label hidden sm:inline">Cura replies in</span>
          <div className="flex rounded-full border border-line-2 bg-bg-2/60 p-1" role="group" aria-label="Reply language">
            {LANGS.map((l) => (
              <button key={l.key} type="button" aria-pressed={s.settings.lang === l.key} onClick={() => s.setSettings({ lang: l.key })} className={`min-h-10 rounded-full px-3.5 text-sm font-medium transition-colors ${s.settings.lang === l.key ? "bg-surface-3 text-ink" : "text-ink-2 hover:text-ink"}`}>
                {l.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-[1400px] items-center gap-x-10 gap-y-6 px-5 pt-8 pb-16 md:px-8 lg:min-h-[calc(100dvh-5rem)] lg:grid-cols-[1.08fr_1fr] lg:pt-4">
          <div className="relative z-10 min-w-0">
            <p data-enter className="inline-flex items-center gap-2 rounded-full border border-line-2 bg-bg-2/60 px-3 py-1 font-mono text-xs font-semibold tracking-wider text-ink-2">
              <span className="live-dot size-1.5 rounded-full bg-accent" />
              VOICE-FIRST NOTES FOR INDIAN OPDs · EN · हिन्दी · HINGLISH
            </p>
            <h1 data-split className="mt-5 text-[clamp(2.6rem,6.2vw,5.6rem)] leading-[0.98] font-semibold tracking-[-0.045em]">
              Talk to the patient. <span className="display text-accent italic">Cura writes the note.</span>
            </h1>
            <p data-enter className="mt-5 max-w-xl text-xl text-ink-2">
              A doctor speaks Hinglish for three minutes. Cura returns a structured note and a prescription draft, reads every medicine back, and saves only after a spoken <span className="font-semibold text-ink">“Haan”</span>.
            </p>

            <div data-enter className="mt-7 flex flex-wrap items-center gap-3">
              <button type="button" className={`${btn.primary} min-h-14 px-7 text-lg`} onClick={() => void guidedDemo()}>
                <Play size={19} strokeWidth={2} />
                Play the guided demo
              </button>
              <span className="text-base text-ink-3">Scripted speech, real pipeline. No mic needed.</span>
            </div>

            <div data-enter className="panel mt-8 max-w-xl p-4">
              {!role ? (
                <>
                  <p className="label mb-3">Or sign in on this device</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(["doctor", "nurse"] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          setRole(r);
                          setPin("");
                        }}
                        className="group flex min-h-16 items-center gap-3 rounded-2xl border border-line-2 bg-bg-2/50 px-3.5 text-left transition-all hover:-translate-y-px hover:border-accent-line"
                      >
                        <span className="flex size-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
                          {r === "doctor" ? <Stethoscope size={20} strokeWidth={1.75} /> : <ClipboardList size={20} strokeWidth={1.75} />}
                        </span>
                        <span className="min-w-0">
                          <span className="block font-semibold">{USERS[r].name}</span>
                          <span className="block truncate text-sm text-ink-3">{USERS[r].unit}</span>
                        </span>
                        <ArrowRight size={18} strokeWidth={1.75} className="ml-auto text-ink-3 transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <div className="rise grid items-center gap-4 sm:grid-cols-[1fr_auto]">
                  <div>
                    <p className="label">PIN for {USERS[role].name}</p>
                    <p className="mt-3 flex h-8 items-center gap-3" aria-live="polite" aria-label={`${pin.length} of 4 digits entered`}>
                      {[0, 1, 2, 3].map((i) => (
                        <span key={i} className={`size-4 rounded-full border-2 transition-all duration-200 ${i < pin.length ? "scale-110 border-accent bg-accent shadow-[0_0_14px_var(--accent)]" : "border-line-2"}`} />
                      ))}
                    </p>
                    <p className="mt-2 text-sm text-ink-3">Mock PIN: any four digits sign you in.</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" className={`${btn.secondary} min-h-11 text-sm`} onClick={() => void login(role)}>
                        Use demo PIN
                      </button>
                      <button type="button" className={`${btn.quiet} text-sm`} onClick={() => setRole(null)}>
                        Change role
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                      <button key={d} type="button" onClick={() => press(d)} className="mono size-14 rounded-2xl border border-line-2 bg-bg-2/60 text-xl font-semibold transition-all hover:border-accent-line hover:text-accent active:scale-95">
                        {d}
                      </button>
                    ))}
                    <span />
                    <button type="button" onClick={() => press("0")} className="mono size-14 rounded-2xl border border-line-2 bg-bg-2/60 text-xl font-semibold transition-all hover:border-accent-line hover:text-accent active:scale-95">
                      0
                    </button>
                    <button type="button" onClick={() => setPin(pin.slice(0, -1))} className="flex size-14 items-center justify-center rounded-2xl border border-line-2 bg-bg-2/60 transition-all hover:border-accent-line active:scale-95" aria-label="Delete last digit">
                      <Delete size={20} strokeWidth={1.75} />
                    </button>
                  </div>
                </div>
              )}
              <div className="mt-4 flex flex-wrap gap-1.5 border-t border-line pt-3">
                <span className="label mr-1 self-center">Languages next</span>
                {SOON.map((l) => (
                  <span key={l} className="rounded-full border border-line px-2.5 py-0.5 text-sm text-ink-3" title="Coming soon">
                    {l}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="relative mx-auto aspect-square w-full max-w-[640px]">
            <div data-orb className="absolute inset-[6%]">
              <VoiceOrb reactive={false} interactive detail={40} className="size-full" />
            </div>
            <OrbCards />
          </div>
        </section>

        <Showcase />
      </main>

      <footer className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-8 text-base text-ink-3 md:px-8">
        <Wordmark size={24} />
        <p>Prototype · synthetic patients only · Chrome or Edge for live voice · Build for Bharat 2026</p>
      </footer>
    </div>
  );
}
