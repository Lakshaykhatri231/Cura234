"use client";
// Homepage: voice-based note-taking. A live "studio": the mic pulses, the equaliser moves,
// transcript lines arrive one by one with the words Cura understood highlighted, and the
// note fills in underneath. Lines are from the real demo script.
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { AudioLines, Link2, Mic, Users } from "lucide-react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

type Seg = { t: string; hit?: string };
const LINES: { who: "Doctor" | "Patient"; segs: Seg[] }[] = [
  { who: "Doctor", segs: [{ t: "Haan Ramesh ji, bataiye kya problem hai?" }] },
  { who: "Patient", segs: [{ t: "Doctor sahab, " }, { t: "bukhar", hit: "fever" }, { t: " " }, { t: "teen din", hit: "3 days" }, { t: " se hai, " }, { t: "body ache", hit: "myalgia" }, { t: " bhi hai." }] },
  { who: "Patient", segs: [{ t: "Nahi, " }, { t: "cough nahi", hit: "no cough" }, { t: " hai." }] },
  { who: "Doctor", segs: [{ t: "Dolo 650", hit: "paracetamol" }, { t: " " }, { t: "TDS", hit: "3× a day" }, { t: " for " }, { t: "three days", hit: "3 days" }, { t: "." }] },
];
const CHIPS = ["Fever · 3 days", "Myalgia", "Cough · absent", "Dolo 650 mg · TDS · 3 d"];

/** 12 bars a side with staggered timing, tallest near the mic. */
const BARS = Array.from({ length: 24 }, (_, i) => {
  const mid = 1 - Math.abs(i - 11.5) / 12;
  return { h: 14 + mid * 46, d: 0.7 + ((i * 37) % 9) / 10, delay: -((i * 53) % 11) / 10 };
});

function Timer() {
  const [s, setS] = useState(42);
  useEffect(() => {
    const t = setInterval(() => setS((x) => (x >= 179 ? 0 : x + 1)), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <span className="mono tabular-nums">
      {String(Math.floor(s / 60)).padStart(2, "0")}:{String(s % 60).padStart(2, "0")}
    </span>
  );
}

function Bars({ flip }: { flip?: boolean }) {
  return (
    <span aria-hidden className={`flex h-16 flex-1 items-center gap-[3px] ${flip ? "flex-row-reverse" : ""}`}>
      {BARS.slice(0, 12).map((b, i) => (
        <i key={i} className="eq block w-[3px] rounded-full bg-[var(--lime)]" style={{ height: b.h, opacity: 0.35 + (i / 12) * 0.65, animationDuration: `${b.d}s`, animationDelay: `${b.delay}s` }} />
      ))}
    </span>
  );
}

export function VoiceSection() {
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
        const tl = gsap.timeline({ repeat: -1, repeatDelay: 2.5, scrollTrigger: { trigger: "[data-studio]", start: "top 80%", toggleActions: "play pause resume pause" } });
        gsap.utils.toArray<HTMLElement>("[data-line]").forEach((line, i) => {
          tl.from(line, { opacity: 0, y: 14, duration: 0.55, ease: "expo.out" }, i === 0 ? 0.3 : "+=0.65");
          const hits = line.querySelectorAll("[data-hit]");
          if (hits.length) tl.from(hits, { backgroundSize: "0% 100%", duration: 0.45, ease: "power2.out", stagger: 0.12 }, "+=0.1");
          const tags = line.querySelectorAll("[data-tag]");
          if (tags.length) tl.from(tags, { opacity: 0, y: -4, duration: 0.3, stagger: 0.12 }, "<");
        });
        tl.from("[data-chip]", { opacity: 0, scale: 0.8, y: 8, duration: 0.45, ease: "back.out(2)", stagger: 0.14 }, "+=0.2").to({}, { duration: 2.5 });
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} id="note-taking" className="relative scroll-mt-16 overflow-hidden bg-[var(--navy)] text-white">
      <span aria-hidden className="pointer-events-none absolute -top-40 right-[-10%] size-[42rem] rounded-full bg-[oklch(0.49_0.19_257/0.35)] blur-[120px]" />
      <span aria-hidden className="pointer-events-none absolute bottom-[-12rem] left-[-8rem] size-[28rem] rounded-full bg-[oklch(0.93_0.1_111/0.12)] blur-[110px]" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <div data-reveal>
          <p className="text-sm font-semibold tracking-wide text-[var(--lime)] uppercase">Voice-based note-taking</p>
          <h2 className="serif mt-4 text-5xl leading-[1.02] sm:text-6xl">
            Just talk. <span className="text-[var(--lime)] italic">The note writes itself.</span>
          </h2>
          <p className="mt-5 max-w-md text-base leading-7 text-white/70">A live transcript in English, Hindi and Hinglish, shaped into a clinical note while you speak.</p>
          <ul className="mt-8 space-y-4">
            {[
              { i: AudioLines, t: "Live transcript", d: "Final words within 1.5 s" },
              { i: Users, t: "Speakers labelled", d: "Doctor, patient, side talk" },
              { i: Link2, t: "Every line sourced", d: "Nothing added that wasn’t said" },
            ].map(({ i: I, t, d }) => (
              <li key={t} className="flex items-center gap-4">
                <span className="flex size-10 items-center justify-center border border-white/15 bg-white/5 text-[var(--lime)]">
                  <I size={18} strokeWidth={1.75} />
                </span>
                <span>
                  <span className="block font-semibold">{t}</span>
                  <span className="block text-sm text-white/60">{d}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div data-studio data-reveal className="border border-white/12 bg-white/[0.04] shadow-[0_40px_100px_-40px_rgba(0,0,0,0.8)] backdrop-blur">
          <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5 text-sm">
            <span className="flex items-center gap-2 font-semibold">
              <span className="live-dot size-2 rounded-full bg-[oklch(0.7_0.2_25)]" /> Recording · Ramesh Sharma
            </span>
            <span className="text-white/60">
              <Timer />
            </span>
          </div>

          <div className="flex items-center gap-4 border-b border-white/10 px-5 py-6">
            <Bars flip />
            <span className="relative flex size-20 shrink-0 items-center justify-center">
              {[0, 0.8, 1.6].map((d) => (
                <span key={d} aria-hidden className="pulse-ring absolute inset-0 rounded-full border-2 border-[var(--lime)]" style={{ animationDelay: `${d}s` }} />
              ))}
              <span className="relative flex size-16 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow-[0_0_40px_-4px_oklch(0.49_0.19_257)]">
                <Mic size={26} strokeWidth={2} />
              </span>
            </span>
            <Bars />
          </div>

          <ol className="space-y-3.5 px-5 py-5" aria-label="Sample live transcript">
            {LINES.map((l, i) => (
              <li key={i} data-line className="grid grid-cols-[4.5rem_1fr] gap-3 text-[0.95rem] leading-8">
                <span className={`pt-1 text-[0.7rem] font-semibold tracking-wider uppercase ${l.who === "Doctor" ? "text-[var(--lime)]" : "text-[oklch(0.85_0.09_30)]"}`}>{l.who}</span>
                <span className={i === LINES.length - 1 ? "caret" : ""}>
                  {l.segs.map((s, k) =>
                    s.hit ? (
                      <span key={k} className="relative inline-block">
                        <span data-hit className="bg-[linear-gradient(var(--lime),var(--lime))] bg-[length:100%_2px] bg-bottom bg-no-repeat pb-0.5 font-semibold">
                          {s.t}
                        </span>
                        <span data-tag className="absolute top-full left-0 -mt-1 font-mono text-[0.6rem] leading-none whitespace-nowrap text-[var(--lime)]/80 uppercase">
                          {s.hit}
                        </span>
                      </span>
                    ) : (
                      <span key={k} className="text-white/80">{s.t}</span>
                    ),
                  )}
                </span>
              </li>
            ))}
          </ol>

          <div className="flex flex-wrap items-center gap-2 border-t border-white/10 bg-white/[0.03] px-5 py-4">
            <span className="mr-1 text-xs font-semibold tracking-wider text-white/50 uppercase">Note</span>
            {CHIPS.map((c) => (
              <span key={c} data-chip className="bg-[var(--lime)] px-2.5 py-1 text-xs font-semibold text-[var(--navy)]">
                {c}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
