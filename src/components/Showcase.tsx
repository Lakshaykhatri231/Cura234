"use client";
// The product story under the entry screen. Lines are from the real demo script; the
// tags and fields are what the pipeline produces for them.
import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight, BadgeCheck, Ban, Link2, MessageSquareQuote, ShieldQuestion } from "lucide-react";
import { CAPABILITIES, type CapStatus } from "@/lib/capabilities";
import { Pipeline, STAGES, type StageId, type StageState } from "./Pipeline";
import { DurationStrip, FreqGlyph } from "./Dose";

gsap.registerPlugin(useGSAP, ScrollTrigger);

type W = { w: string; tag?: string; tone?: "drug" | "dose" | "term" | "neg" | "upd" };
const LINES: { id: string; who: "doctor" | "patient"; words: W[] }[] = [
  {
    id: "L2",
    who: "patient",
    words: [{ w: "Doctor sahab," }, { w: "bukhar", tag: "symptom · fever", tone: "term" }, { w: "teen din", tag: "duration · 3 days", tone: "dose" }, { w: "se hai," }, { w: "body ache", tag: "symptom · myalgia", tone: "term" }, { w: "bhi hai." }],
  },
  { id: "L4", who: "patient", words: [{ w: "Nahi," }, { w: "cough", tag: "symptom", tone: "term" }, { w: "nahi hai.", tag: "negation", tone: "neg" }] },
  { id: "L5", who: "patient", words: [{ w: "Actually" }, { w: "paanch din", tag: "update · 5 days", tone: "upd" }, { w: "ho gaye bukhar ko." }] },
  {
    id: "L10",
    who: "doctor",
    words: [{ w: "Dolo", tag: "drug · paracetamol", tone: "drug" }, { w: "650", tag: "dose · mg", tone: "dose" }, { w: "TDS", tag: "freq · 3× a day", tone: "dose" }, { w: "for" }, { w: "three days.", tag: "duration", tone: "dose" }],
  },
];
const TAG_TONE = { drug: "text-accent", dose: "text-saffron", term: "text-ok", neg: "text-ink-2", upd: "text-amber-ink" };

function TransformDemo() {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const tl = gsap.timeline({ repeat: -1, repeatDelay: 3.5, scrollTrigger: { trigger: root.current, start: "top 70%", toggleActions: "play pause resume pause" } });
        tl.from("[data-l]", { opacity: 0, x: -16, duration: 0.6, ease: "expo.out", stagger: 0.45 })
          .from("[data-tag]", { opacity: 0, y: -6, scale: 0.7, duration: 0.45, ease: "back.out(2)", stagger: 0.09 }, "+=0.2")
          .from("[data-f]", { opacity: 0, x: 18, duration: 0.6, ease: "expo.out", stagger: 0.16 }, "+=0.1")
          .to("[data-old]", { opacity: 0, y: -10, duration: 0.35, ease: "power2.in" }, "+=0.6")
          .from("[data-new]", { opacity: 0, y: 10, duration: 0.45, ease: "expo.out" })
          .from("[data-was]", { opacity: 0, scale: 0.6, duration: 0.45, ease: "back.out(2)" }, "<0.1")
          .to({}, { duration: 2.5 });
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} className="grid gap-4 lg:grid-cols-[1fr_auto_1.15fr_auto_1fr] lg:items-stretch">
      <div className="panel p-5">
        <p className="label mb-3">1 · Spoken</p>
        <ol className="space-y-3 text-lg">
          {LINES.map((l) => (
            <li key={l.id} data-l className="flex gap-3">
              <span className={`mt-1 h-fit shrink-0 rounded-full border px-2 font-mono text-[0.65rem] font-semibold uppercase ${l.who === "doctor" ? "border-accent-line text-accent" : "border-saffron/50 text-saffron"}`}>{l.id}</span>
              <span>{l.words.map((w) => w.w).join(" ")}</span>
            </li>
          ))}
        </ol>
      </div>
      <Arrow />
      <div className="panel p-5">
        <p className="label mb-3">2 · Understood</p>
        <ol className="space-y-3 text-lg">
          {LINES.map((l) => (
            <li key={l.id} className="leading-[2.5]">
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
      <div className="panel p-5">
        <p className="label mb-3">3 · Structured</p>
        <div data-f>
          <p className="label !text-[0.65rem]">Symptoms</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-line bg-accent-soft py-1 pr-1.5 pl-3 font-semibold">
              Fever
              <span className="relative inline-grid">
                <span data-old className="mono col-start-1 row-start-1 rounded-full bg-bg-2 px-2 text-sm motion-reduce:invisible">3 days</span>
                <span data-new className="mono col-start-1 row-start-1 rounded-full bg-bg-2 px-2 text-sm">5 days</span>
              </span>
              <span data-was className="rounded-full border border-amber-line px-1.5 font-mono text-[0.65rem] text-amber-ink">was 3 days · L5</span>
            </span>
            <span className="rounded-full border border-accent-line bg-accent-soft px-3 py-1 font-semibold">Myalgia</span>
            <span className="rounded-full border border-line-2 px-3 py-1 text-ink-2">
              <span className="line-through">Cough</span> <span className="font-mono text-xs uppercase">absent</span>
            </span>
          </div>
        </div>
        <div data-f className="mt-4 rounded-2xl border border-line-2 bg-bg-2/60 p-3">
          <p className="flex items-baseline gap-2">
            <span className="text-xl font-bold">Dolo</span>
            <span className="rounded-md border border-line-2 px-1.5 font-mono text-sm font-semibold">650 mg</span>
            <span className="ml-auto rounded-md border border-line-2 px-1.5 font-mono text-xs text-ink-3">L10</span>
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-4">
            <FreqGlyph freq="TDS" />
            <DurationStrip duration="3 days" />
          </div>
        </div>
        <p data-f className="mt-4 flex items-center gap-2 text-base text-ink-2">
          <Link2 size={16} strokeWidth={1.75} className="text-accent" />
          Every field points at the line it came from.
        </p>
      </div>
    </div>
  );
}

function Arrow() {
  return (
    <span aria-hidden className="hidden items-center lg:flex">
      <span className="relative h-[2px] w-10 overflow-hidden rounded-full bg-line-2">
        <span className="wire-flow-x absolute inset-0" />
      </span>
      <ArrowRight size={16} strokeWidth={2} className="-ml-1 text-accent" />
    </span>
  );
}

const STATUS_TONE: Record<CapStatus, string> = {
  Real: "border-ok/40 text-ok",
  "Real with fallback": "border-accent-line text-accent",
  "Partly simulated": "border-amber-line text-amber-ink",
  Simulated: "border-saffron/45 text-saffron",
  Hardcoded: "border-line-2 text-ink-3",
};

export function Capabilities({ compact }: { compact?: boolean }) {
  const groups = (Object.keys(STATUS_TONE) as CapStatus[]).map((st) => ({ st, items: CAPABILITIES.filter((c) => c.status === st) })).filter((g) => g.items.length);
  return (
    <div className={`grid gap-3 ${compact ? "md:grid-cols-2" : "md:grid-cols-2 xl:grid-cols-3"}`}>
      {CAPABILITIES.map((c) => (
        <div key={c.name} className="rounded-2xl border border-line bg-surface/70 p-4 transition-colors hover:border-line-2">
          <div className="flex items-start justify-between gap-3">
            <p className="font-semibold leading-snug">{c.name}</p>
            <span className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[0.65rem] font-semibold tracking-wide uppercase ${STATUS_TONE[c.status]}`}>{c.status}</span>
          </div>
          <p className="mt-1.5 text-sm leading-snug text-ink-2">{c.how}</p>
        </div>
      ))}
      <p className="text-sm text-ink-3 md:col-span-full">
        {groups.map((g) => `${g.items.length} ${g.st.toLowerCase()}`).join(" · ")}
      </p>
    </div>
  );
}

const PROMISES = [
  { icon: Ban, title: "Never diagnoses", body: "The diagnosis field is only what the doctor said. Empty means “Not stated”." },
  { icon: MessageSquareQuote, title: "Nothing saved without “Haan”", body: "Every medicine, dose and vital is read back. Silence leaves it unsaved, never auto-confirmed." },
  { icon: ShieldQuestion, title: "Asks about sound-alikes", body: "Losar or Lasix? Metformin or metoprolol? Cura asks instead of picking." },
  { icon: BadgeCheck, title: "Approved means locked", body: "Approved records are read-only. A change makes version 2 and goes to the audit log." },
];

export function Showcase() {
  const demoState = Object.fromEntries(STAGES.map((s, i) => [s.id, i < 5 ? "done" : i === 5 ? "run" : "wait"])) as Record<StageId, StageState>;
  return (
    <>
      <section className="mx-auto max-w-[1400px] px-5 py-20 md:px-8" aria-labelledby="sc-transform">
        <p className="label">Hinglish in, clinical English out</p>
        <h2 id="sc-transform" className="mt-2 max-w-3xl text-[clamp(2rem,4vw,3.25rem)] leading-[1.05] font-semibold tracking-[-0.03em]">
          From a mixed-language conversation to a <span className="display text-accent italic">sourced</span> note.
        </h2>
        <p className="mt-3 max-w-2xl text-lg text-ink-2">Doctors switch language mid-sentence. Cura tags what each word is, keeps English medical terms as they are, and notices when the patient corrects themselves.</p>
        <div className="mt-10">
          <TransformDemo />
        </div>
      </section>

      <section className="mx-auto max-w-[1400px] px-5 py-20 md:px-8" aria-labelledby="sc-pipe">
        <p className="label">Under the hood</p>
        <h2 id="sc-pipe" className="mt-2 max-w-3xl text-[clamp(2rem,4vw,3.25rem)] leading-[1.05] font-semibold tracking-[-0.03em]">Seven stages between a sentence and a saved record.</h2>
        <p className="mt-3 max-w-2xl text-lg text-ink-2">The model only proposes. A grounding layer drops any field that no transcript line supports, and a safety layer turns doubt into a question.</p>
        <div className="panel mt-10 p-6 md:p-8">
          <Pipeline state={demoState} />
        </div>
      </section>

      <section className="mx-auto max-w-[1400px] px-5 py-20 md:px-8" aria-labelledby="sc-promise">
        <p className="label">Safety rules, enforced in code</p>
        <h2 id="sc-promise" className="mt-2 max-w-3xl text-[clamp(2rem,4vw,3.25rem)] leading-[1.05] font-semibold tracking-[-0.03em]">Four promises Cura cannot break.</h2>
        <div className="mt-10 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {PROMISES.map((p, i) => (
            <div key={p.title} className="panel group p-6 transition-transform duration-300 hover:-translate-y-0.5">
              <div className="flex items-center justify-between">
                <span className="flex size-11 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                  <p.icon size={22} strokeWidth={1.75} />
                </span>
                <span className="font-mono text-sm text-ink-3">0{i + 1}</span>
              </div>
              <h3 className="mt-6 text-xl font-semibold">{p.title}</h3>
              <p className="mt-2 text-base text-ink-2">{p.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1400px] px-5 py-20 md:px-8" aria-labelledby="sc-real">
        <p className="label">Honest prototype</p>
        <h2 id="sc-real" className="mt-2 max-w-3xl text-[clamp(2rem,4vw,3.25rem)] leading-[1.05] font-semibold tracking-[-0.03em]">What is real, and what is simulated.</h2>
        <div className="mt-10">
          <Capabilities />
        </div>
      </section>
    </>
  );
}
