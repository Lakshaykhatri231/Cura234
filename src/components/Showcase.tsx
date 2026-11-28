"use client";
// The product story under the entry screen. Lines are from the real demo script; the
// tags and fields are what the pipeline produces for them.
import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight, BadgeCheck, Ban, MessageSquareQuote, ShieldQuestion } from "lucide-react";
import { CAPABILITIES, type CapStatus } from "@/lib/capabilities";
import { Pipeline, STAGES, type StageId, type StageState } from "./Pipeline";
import { DurationStrip, FreqGlyph } from "./Dose";

gsap.registerPlugin(useGSAP, ScrollTrigger);

type W = { w: string; tag?: string; tone?: "drug" | "dose" | "term" | "neg" | "upd" };
const LINES: { id: string; who: "doctor" | "patient"; words: W[] }[] = [
  {
    id: "L2",
    who: "patient",
    words: [{ w: "Doctor sahab," }, { w: "bukhar", tag: "fever", tone: "term" }, { w: "teen din", tag: "3 days", tone: "dose" }, { w: "se hai," }, { w: "body ache", tag: "myalgia", tone: "term" }, { w: "bhi hai." }],
  },
  { id: "L4", who: "patient", words: [{ w: "Nahi," }, { w: "cough", tag: "symptom", tone: "term" }, { w: "nahi hai.", tag: "negation", tone: "neg" }] },
  { id: "L5", who: "patient", words: [{ w: "Actually" }, { w: "paanch din", tag: "update · 5 days", tone: "upd" }, { w: "ho gaye." }] },
  {
    id: "L10",
    who: "doctor",
    words: [{ w: "Dolo", tag: "paracetamol", tone: "drug" }, { w: "650", tag: "mg", tone: "dose" }, { w: "TDS", tag: "3× a day", tone: "dose" }, { w: "for" }, { w: "three days.", tag: "duration", tone: "dose" }],
  },
];
const TAG_TONE = { drug: "text-accent", dose: "text-saffron", term: "text-ok", neg: "text-ink-3", upd: "text-amber-ink" };

function TransformDemo() {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
        const tl = gsap.timeline({ repeat: -1, repeatDelay: 3.5, scrollTrigger: { trigger: root.current, start: "top 75%", toggleActions: "play pause resume pause" } });
        tl.from("[data-l]", { opacity: 0, x: -10, duration: 0.5, ease: "expo.out", stagger: 0.35 })
          .from("[data-tag]", { opacity: 0, y: -4, duration: 0.35, ease: "power2.out", stagger: 0.07 }, "+=0.15")
          .from("[data-f]", { opacity: 0, x: 12, duration: 0.5, ease: "expo.out", stagger: 0.14 }, "+=0.1")
          .to("[data-old]", { opacity: 0, y: -8, duration: 0.3, ease: "power2.in" }, "+=0.6")
          .from("[data-new]", { opacity: 0, y: 8, duration: 0.4, ease: "expo.out" })
          .from("[data-was]", { opacity: 0, scale: 0.8, duration: 0.35, ease: "power2.out" }, "<0.1")
          .to({}, { duration: 2.5 });
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} className="grid gap-3 lg:grid-cols-[1fr_auto_1.1fr_auto_1fr] lg:items-stretch">
      <div className="panel p-4">
        <p className="label mb-3">Spoken</p>
        <ol className="space-y-2.5 text-[0.95rem]">
          {LINES.map((l) => (
            <li key={l.id} data-l className="flex gap-2.5">
              <span className={`mt-0.5 h-fit shrink-0 font-mono text-[0.65rem] font-semibold ${l.who === "doctor" ? "text-accent" : "text-saffron"}`}>{l.id}</span>
              <span>{l.words.map((w) => w.w).join(" ")}</span>
            </li>
          ))}
        </ol>
      </div>
      <Arrow />
      <div className="panel p-4">
        <p className="label mb-3">Understood</p>
        <ol className="space-y-2.5 text-[0.95rem]">
          {LINES.map((l) => (
            <li key={l.id} className="leading-[2.3]">
              {l.words.map((w, i) =>
                w.tag ? (
                  <span key={i} className="xr">
                    <span className={w.tone === "drug" ? "w-drug" : w.tone === "dose" ? "w-dose" : w.tone === "neg" ? "text-ink-2" : "w-term"}>{w.w}</span>
                    <span data-tag className={`xr-tag ${TAG_TONE[w.tone!]}`}>{w.tag}</span>
                  </span>
                ) : (
                  <span key={i} className="xr text-ink-3">{w.w}</span>
                ),
              )}
            </li>
          ))}
        </ol>
      </div>
      <Arrow />
      <div className="panel p-4">
        <p className="label mb-3">Structured</p>
        <div data-f className="flex flex-wrap gap-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-line bg-accent-soft py-0.5 pr-1 pl-2.5 text-sm font-semibold">
            Fever
            <span className="relative inline-grid">
              <span data-old className="mono col-start-1 row-start-1 rounded-full bg-surface px-1.5 text-xs motion-reduce:invisible">3 days</span>
              <span data-new className="mono col-start-1 row-start-1 rounded-full bg-surface px-1.5 text-xs">5 days</span>
            </span>
            <span data-was className="rounded-full border border-amber-line px-1.5 font-mono text-[0.6rem] text-amber-ink">was 3</span>
          </span>
          <span className="rounded-full border border-accent-line bg-accent-soft px-2.5 py-0.5 text-sm font-semibold">Myalgia</span>
          <span className="rounded-full border border-line-2 px-2.5 py-0.5 text-sm text-ink-3 line-through">Cough</span>
        </div>
        <div data-f className="mt-3 rounded-xl border border-line-2 p-3">
          <p className="flex items-baseline gap-2">
            <span className="font-bold">Dolo</span>
            <span className="mono text-xs font-semibold text-ink-2">650 mg</span>
            <span className="ml-auto font-mono text-[0.65rem] text-ink-3">L10</span>
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <FreqGlyph freq="TDS" compact />
            <DurationStrip duration="3 days" />
          </div>
        </div>
      </div>
    </div>
  );
}

function Arrow() {
  return (
    <span aria-hidden className="hidden items-center lg:flex">
      <span className="relative h-px w-8 overflow-hidden bg-line-2">
        <span className="wire-flow-x absolute inset-0" />
      </span>
      <ArrowRight size={13} strokeWidth={2} className="-ml-1 text-accent" />
    </span>
  );
}

const STATUS_TONE: Record<CapStatus, string> = {
  Real: "text-ok",
  "Real with fallback": "text-accent",
  "Partly simulated": "text-amber-ink",
  Simulated: "text-saffron",
  Hardcoded: "text-ink-3",
};

/** What is real and what is simulated, as a compact list (engine room). */
export function Capabilities() {
  return (
    <ul className="divide-y divide-line rounded-xl border border-line">
      {CAPABILITIES.map((c) => (
        <li key={c.name} className="grid gap-x-4 px-3 py-2 sm:grid-cols-[1fr_auto]" title={c.how}>
          <span className="text-sm font-medium">{c.name}</span>
          <span className={`font-mono text-[0.65rem] font-semibold tracking-wide uppercase ${STATUS_TONE[c.status]}`}>● {c.status}</span>
        </li>
      ))}
    </ul>
  );
}

const PROMISES = [
  { icon: Ban, title: "Never diagnoses", body: "Only what the doctor said." },
  { icon: MessageSquareQuote, title: "Saves on “Haan”", body: "Silence never confirms." },
  { icon: ShieldQuestion, title: "Asks on sound-alikes", body: "Losar or Lasix?" },
  { icon: BadgeCheck, title: "Locks when approved", body: "Edits become version 2." },
];

const H2 = "text-3xl leading-tight font-semibold tracking-[-0.03em] md:text-4xl";

export function Showcase() {
  const demoState = Object.fromEntries(STAGES.map((s, i) => [s.id, i < 5 ? "done" : i === 5 ? "run" : "wait"])) as Record<StageId, StageState>;
  return (
    <>
      <section className="mx-auto max-w-6xl px-5 py-16 md:px-8" aria-labelledby="sc-transform">
        <p className="label">How it reads you</p>
        <h2 id="sc-transform" className={`mt-2 ${H2}`}>
          Hinglish in. <span className="display text-accent italic">Clinical English</span> out.
        </h2>
        <div className="mt-8">
          <TransformDemo />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16 md:px-8" aria-labelledby="sc-pipe">
        <p className="label">Under the hood</p>
        <h2 id="sc-pipe" className={`mt-2 ${H2}`}>Seven steps, each one visible.</h2>
        <div className="panel mt-8 p-5 md:p-6">
          <Pipeline state={demoState} />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16 md:px-8" aria-labelledby="sc-promise">
        <p className="label">Safety, in code</p>
        <h2 id="sc-promise" className={`mt-2 ${H2}`}>Four rules it never breaks.</h2>
        <ul className="mt-8 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {PROMISES.map((p) => (
            <li key={p.title} className="bg-surface p-5 transition-colors hover:bg-bg">
              <p.icon size={18} strokeWidth={1.75} className="text-accent" />
              <h3 className="mt-4 font-semibold">{p.title}</h3>
              <p className="mt-0.5 text-sm text-ink-3">{p.body}</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
