"use client";
// The homepage (signed out). Based on the cura-ai-notetaker design: editorial serif, blue,
// lime and peach. Hero with the consultation photo at the side, then three sections that
// show the product working (voice note-taking, Hinglish, read-back), then sign-in.
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { ArrowRight, ClipboardList, Delete, Play, Stethoscope } from "lucide-react";
import { useSession } from "@/voice/session";
import { login } from "@/voice/engine";
import { demoReset } from "@/voice/demo";
import { USERS } from "@/data/seed";
import type { Lang } from "@/types";
import { VoiceSection } from "./VoiceSection";
import { HinglishSection } from "./HinglishSection";
import { ReadbackSection } from "./ReadbackSection";

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);

const CAPTIONS: [string, string][] = [
  ["Bukhar teen din se hai", "Fever · 3 days"],
  ["Body ache bhi hai", "Myalgia"],
  ["Dolo 650 TDS, teen din", "Dolo 650 mg · TDS · 3 days"],
];
const LANGS: { key: Lang; label: string }[] = [
  { key: "en", label: "English" },
  { key: "hinglish", label: "Hinglish" },
  { key: "hi", label: "हिन्दी" },
];

function Logo({ className = "text-3xl" }: { className?: string }) {
  return (
    <span className={`serif leading-none ${className}`}>
      cura<span className="text-[var(--accent)]">.</span>
    </span>
  );
}

/** The live caption over the hero photo: a spoken line, then what Cura made of it. */
function LiveCaption() {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((x) => (x + 1) % CAPTIONS.length), 2800);
    return () => clearInterval(t);
  }, []);
  const [said, note] = CAPTIONS[i];
  return (
    <div className="border-l-2 border-[var(--accent)] bg-[var(--surface)]/95 px-4 py-3 shadow-[var(--editorial)] backdrop-blur">
      <p className="text-[0.65rem] font-semibold tracking-wider text-[var(--ink-3)] uppercase">Patient · live</p>
      <p key={`s${i}`} className="rise serif mt-0.5 text-lg italic">“{said}”</p>
      <p key={`n${i}`} className="rise mt-1 flex items-center gap-1.5 text-sm font-semibold text-[var(--accent)]" style={{ animationDelay: "350ms", animationFillMode: "backwards" }}>
        <ArrowRight size={13} strokeWidth={2.25} /> {note}
      </p>
    </div>
  );
}

function SignIn() {
  const s = useSession();
  const [role, setRole] = useState<"doctor" | "nurse" | null>(null);
  const [pin, setPin] = useState("");
  function press(d: string) {
    const next = (pin + d).slice(0, 4);
    setPin(next);
    if (next.length === 4 && role) setTimeout(() => void login(role), 180);
  }
  const key = "mono size-12 border border-[var(--line)] bg-[var(--surface)] text-lg font-semibold transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)] active:scale-95";

  if (role) {
    return (
      <div className="rise flex flex-wrap items-center gap-6 border border-[var(--line)] bg-[var(--surface)] p-5">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold tracking-wider text-[var(--ink-3)] uppercase">PIN · {USERS[role].name}</p>
          <p className="mt-3 flex items-center gap-3" aria-live="polite" aria-label={`${pin.length} of 4 digits entered`}>
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={`size-3.5 rounded-full border-2 transition-colors ${i < pin.length ? "border-[var(--accent)] bg-[var(--accent)]" : "border-[var(--line-2)]"}`} />
            ))}
          </p>
          <p className="mt-2 text-sm text-[var(--ink-3)]">Any four digits work in this prototype.</p>
          <div className="mt-3 flex gap-3 text-sm font-medium">
            <button type="button" className="underline decoration-[var(--accent)] underline-offset-4" onClick={() => void login(role)}>
              Use demo PIN
            </button>
            <button type="button" className="text-[var(--ink-3)] hover:text-[var(--ink)]" onClick={() => setRole(null)}>
              Back
            </button>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
            <button key={d} type="button" className={key} onClick={() => press(d)}>
              {d}
            </button>
          ))}
          <span />
          <button type="button" className={key} onClick={() => press("0")}>
            0
          </button>
          <button type="button" className={`${key} flex items-center justify-center`} onClick={() => setPin(pin.slice(0, -1))} aria-label="Delete last digit">
            <Delete size={18} strokeWidth={1.75} />
          </button>
        </div>
      </div>
    );
  }
  return (
    <div>
      <div className="grid gap-2 sm:grid-cols-2">
        {(["doctor", "nurse"] as const).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => {
              setRole(r);
              setPin("");
            }}
            className="group flex min-h-16 items-center gap-3 border border-[var(--line)] bg-[var(--surface)] px-4 text-left transition-all hover:-translate-y-0.5 hover:border-[var(--accent)] hover:shadow-[var(--editorial)]"
          >
            <span className="flex size-10 items-center justify-center bg-[var(--peach)]">
              {r === "doctor" ? <Stethoscope size={18} strokeWidth={1.75} /> : <ClipboardList size={18} strokeWidth={1.75} />}
            </span>
            <span className="min-w-0">
              <span className="block font-semibold">{USERS[r].name}</span>
              <span className="block truncate text-sm text-[var(--ink-3)]">{USERS[r].unit}</span>
            </span>
            <ArrowRight size={16} strokeWidth={1.75} className="ml-auto text-[var(--ink-3)] transition-transform group-hover:translate-x-1 group-hover:text-[var(--accent)]" />
          </button>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-[var(--ink-3)]">Cura replies in</span>
        {LANGS.map((l) => (
          <button key={l.key} type="button" aria-pressed={s.settings.lang === l.key} onClick={() => s.setSettings({ lang: l.key })} className={`min-h-8 border px-3 transition-colors ${s.settings.lang === l.key ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)]" : "border-[var(--line)] hover:border-[var(--ink-3)]"}`}>
            {l.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Landing() {
  const s = useSession();
  const root = useRef<HTMLDivElement>(null);

  async function guidedDemo() {
    s.setSettings({ demo: true });
    demoReset();
    await login("doctor");
  }

  useGSAP(
    () => {
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
        // Hero: the name rises letter by letter, the photo wipes in from the right.
        SplitText.create("[data-name]", { type: "chars", mask: "chars", onSplit: (self) => gsap.from(self.chars, { yPercent: 110, duration: 1.1, ease: "expo.out", stagger: 0.06, delay: 0.1 }) });
        gsap.from("[data-hero-in]", { y: 22, opacity: 0, duration: 1, ease: "expo.out", stagger: 0.09, delay: 0.35 });
        gsap.fromTo("[data-hero-img]", { clipPath: "inset(0 0 0 100%)" }, { clipPath: "inset(0 0 0 0%)", duration: 1.4, ease: "expo.inOut", delay: 0.15 });
        gsap.from("[data-hero-img] img", { scale: 1.15, duration: 2, ease: "expo.out", delay: 0.15 });
        gsap.from("[data-hero-chip]", { y: 18, opacity: 0, duration: 0.9, ease: "expo.out", stagger: 0.15, delay: 1.1 });
        gsap.to("[data-hero-img] img", { yPercent: 6, ease: "none", scrollTrigger: { trigger: "[data-hero-img]", start: "top top", end: "bottom top", scrub: true } });
        // Sections: each block rises once as it enters.
        ScrollTrigger.batch("[data-reveal]", {
          start: "top 85%",
          once: true,
          onEnter: (els) => gsap.from(els, { y: 36, opacity: 0, duration: 1, ease: "expo.out", stagger: 0.12 }),
        });
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} className="landing min-h-dvh overflow-x-clip">
      <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--bg)]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-5 px-5 py-3.5 sm:px-8">
          <a href="#top" aria-label="Cura home">
            <Logo />
          </a>
          <nav aria-label="Main navigation" className="hidden items-center gap-8 text-sm md:flex">
            {[
              ["#note-taking", "Note-taking"],
              ["#hinglish", "Hinglish"],
              ["#safety", "Safety"],
            ].map(([href, label]) => (
              <a key={href} href={href} className="relative text-[var(--ink-3)] transition-colors after:absolute after:-bottom-1 after:left-0 after:h-px after:w-0 after:bg-[var(--accent)] after:transition-all after:duration-300 hover:text-[var(--ink)] hover:after:w-full">
                {label}
              </a>
            ))}
          </nav>
          <a href="#start" className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[var(--accent)] px-5 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5 active:translate-y-0">
            Try Cura <ArrowRight size={15} strokeWidth={2} />
          </a>
        </div>
      </header>

      <main id="top">
        <section className="border-b border-[var(--line)]">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-14 sm:px-8 sm:py-20 lg:min-h-[calc(100dvh-4.25rem)] lg:grid-cols-[1fr_1.05fr] lg:gap-14 lg:py-12">
            <div className="max-w-xl">
              <p data-hero-in className="text-sm font-semibold tracking-wide text-[var(--accent)] uppercase">
                AI clinical notes for Indian doctors
              </p>
              <h1 data-name className="serif mt-4 text-7xl leading-[0.9] sm:text-8xl">
                Cura<span className="text-[var(--accent)]">.</span>
              </h1>
              <p data-hero-in className="serif mt-5 text-4xl leading-[1.08] sm:text-5xl">
                More presence. <span className="text-[var(--accent)] italic">Less paperwork.</span>
              </p>
              <p data-hero-in className="mt-6 max-w-lg text-base leading-7 sm:text-lg sm:leading-8">
                Speak with your patient in English, Hindi or Hinglish. Cura turns the visit into a clear note and prescription draft while you stay with the person in front of you.
              </p>
              <div data-hero-in className="mt-8 flex flex-wrap items-center gap-4">
                <button type="button" onClick={() => void guidedDemo()} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[var(--accent)] px-6 font-semibold text-white shadow-[0_14px_30px_-14px_var(--accent)] transition-transform hover:-translate-y-0.5 active:translate-y-0">
                  <Play size={16} strokeWidth={2.25} /> Play the demo
                </button>
                <a href="#start" className="inline-flex items-center gap-2 text-sm font-medium underline decoration-[var(--accent)] underline-offset-4">
                  Sign in
                </a>
              </div>
              <p data-hero-in className="mt-8 text-xs font-medium tracking-[0.2em] text-[var(--ink-3)] uppercase">
                Listen · organize · review
              </p>
            </div>

            <div className="relative">
              <span aria-hidden className="absolute -right-3 -bottom-3 left-6 top-6 bg-[var(--lime)] sm:-right-5 sm:-bottom-5" />
              <figure data-hero-img className="relative aspect-[4/5] overflow-hidden shadow-[var(--editorial)] sm:aspect-[5/4] lg:aspect-[4/5]">
                {/* eslint-disable-next-line @next/next/no-img-element -- static photo served from /public */}
                <img src="/landing/hero.jpg" alt="A doctor listening closely to a patient during a consultation" className="absolute inset-0 size-full object-cover object-[64%_center]" fetchPriority="high" />
              </figure>
              <div data-hero-chip className="absolute top-5 left-5 flex items-center gap-2.5 bg-[var(--surface)]/95 px-3.5 py-2 text-sm font-semibold shadow-[var(--editorial)] backdrop-blur">
                <span className="live-dot size-2 rounded-full bg-[oklch(0.6_0.2_25)]" />
                Listening · Hinglish
                <span aria-hidden className="flex h-4 items-center gap-[2px]">
                  {[8, 14, 10, 16, 7, 12, 9].map((h, i) => (
                    <i key={i} className="eq block w-[2px] rounded-full bg-[var(--accent)]" style={{ height: h, animationDuration: `${0.55 + i * 0.09}s` }} />
                  ))}
                </span>
              </div>
              <div data-hero-chip className="absolute right-4 bottom-5 left-4 sm:right-auto sm:left-5 sm:w-80">
                <LiveCaption />
              </div>
            </div>
          </div>
        </section>

        <VoiceSection />
        <HinglishSection />
        <ReadbackSection />

        <section id="start" className="scroll-mt-16 border-t border-[var(--line)]">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-[0.95fr_1.05fr] lg:gap-16">
            <figure data-reveal className="relative order-2 aspect-[4/3] overflow-hidden shadow-[var(--editorial)] lg:order-1">
              {/* eslint-disable-next-line @next/next/no-img-element -- static photo served from /public */}
              <img src="/landing/consultation.jpg" alt="A doctor and patient in a focused conversation in a bright consultation room" className="absolute inset-0 size-full object-cover transition-transform duration-700 hover:scale-[1.03]" loading="lazy" />
              <figcaption className="absolute bottom-0 left-0 max-w-xs border-t-2 border-[var(--accent)] bg-[var(--surface)]/95 px-5 py-4 text-sm font-medium">The best note begins with being there.</figcaption>
            </figure>
            <div data-reveal className="order-1 lg:order-2">
              <p className="text-sm font-semibold tracking-wide text-[var(--accent)] uppercase">Try Cura</p>
              <h2 className="serif mt-4 text-5xl leading-[1.02] sm:text-6xl">
                See it in a <span className="text-[var(--accent)] italic">real consultation.</span>
              </h2>
              <p className="mt-5 max-w-md text-base leading-7 text-[var(--ink-2)]">Play the guided demo, no microphone needed, or sign in as a doctor or nurse.</p>
              <button type="button" onClick={() => void guidedDemo()} className="mt-7 inline-flex min-h-12 items-center gap-2 rounded-full bg-[var(--accent)] px-6 font-semibold text-white shadow-[0_14px_30px_-14px_var(--accent)] transition-transform hover:-translate-y-0.5 active:translate-y-0">
                <Play size={16} strokeWidth={2.25} /> Play the demo
              </button>
              <div className="mt-8">
                <SignIn />
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--line)]">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-7 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <a href="#top" className="w-fit" aria-label="Cura home">
            <Logo className="text-2xl" />
          </a>
          <p className="text-sm text-[var(--ink-3)]">Prototype · synthetic patients · Chrome or Edge for live voice</p>
          <a className="w-fit text-sm font-medium underline decoration-[var(--line-2)] underline-offset-4 hover:decoration-[var(--accent)]" href="#top">
            Back to top
          </a>
        </div>
      </footer>
    </div>
  );
}
