"use client";
// Homepage: Hinglish, understood. Two marquees of real mappings from Cura's lexicon
// (src/data/drugs.ts SYMPTOMS, src/lib/nlp/normalize.ts) and one mixed sentence decoded.
import { ArrowRight } from "lucide-react";

const ROW_A: [string, string][] = [
  ["bukhar", "Fever"],
  ["badan dard", "Myalgia"],
  ["sar dard", "Headache"],
  ["pet mein dard", "Abdominal pain"],
  ["chakkar", "Dizziness"],
  ["saans phoolna", "Breathlessness"],
  ["khansi", "Cough"],
  ["gala kharab", "Sore throat"],
  ["बुखार", "Fever"],
];
const ROW_B: [string, string][] = [
  ["teen din se", "3 days"],
  ["do hafte", "14 days"],
  ["subah-shaam", "BD · twice daily"],
  ["teen baar", "TDS · 3× a day"],
  ["khaane ke baad", "after food"],
  ["khaali pet", "empty stomach"],
  ["neend nahi", "Insomnia"],
  ["सिर दर्द", "Headache"],
  ["ji machla", "Nausea"],
];

function Pill({ from, to }: { from: string; to: string }) {
  return (
    <span className="flex shrink-0 items-center gap-3 border border-[var(--line)] bg-[var(--surface)] px-5 py-3 shadow-[0_10px_30px_-24px_oklch(0.22_0.08_252/0.4)]">
      <span className="serif text-xl italic">{from}</span>
      <ArrowRight size={15} strokeWidth={2} className="text-[var(--ink-3)]" />
      <span className="text-sm font-semibold text-[var(--accent)]">{to}</span>
    </span>
  );
}

function Row({ items, reverse }: { items: [string, string][]; reverse?: boolean }) {
  // Two copies side by side; the track slides by half its width and loops seamlessly.
  return (
    <div className="marquee-wrap overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_8%,black_92%,transparent)]">
      <div className={`flex w-max gap-3 ${reverse ? "marquee-rev" : "marquee"}`}>
        {[...items, ...items].map(([a, b], i) => (
          <Pill key={i} from={a} to={b} />
        ))}
      </div>
    </div>
  );
}

export function HinglishSection() {
  return (
    <section id="hinglish" className="scroll-mt-16 border-b border-[var(--line)] py-20 sm:py-28">
      <div className="mx-auto grid max-w-7xl gap-8 px-5 sm:px-8 md:grid-cols-[1fr_0.8fr] md:items-end">
        <div data-reveal>
          <p className="text-sm font-semibold tracking-wide text-[var(--accent)] uppercase">Hinglish, understood</p>
          <h2 className="serif mt-4 max-w-2xl text-5xl leading-[1.02] sm:text-6xl">
            Speaks the way <span className="text-[var(--accent)] italic">your OPD</span> speaks.
          </h2>
        </div>
        <p data-reveal className="max-w-md text-base leading-7 text-[var(--ink-2)] md:justify-self-end">
          Switch languages mid-sentence. Cura keeps English medical terms as they are and maps the rest.
        </p>
      </div>

      <div data-reveal className="mt-12 space-y-3">
        <Row items={ROW_A} />
        <Row items={ROW_B} reverse />
      </div>

      <div data-reveal className="mx-auto mt-12 max-w-7xl px-5 sm:px-8">
        <div className="grid items-center gap-4 border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--editorial)] sm:p-7 md:grid-cols-[1fr_auto_1fr]">
          <p className="serif text-2xl leading-snug sm:text-3xl">
            “Patient ko <span className="bg-[var(--lime)] px-1">Dolo 650</span> <span className="bg-[var(--lime)] px-1">TDS</span> dena hai, <span className="bg-[var(--peach)] px-1">khaane ke baad</span>.”
          </p>
          <ArrowRight size={22} strokeWidth={1.75} className="mx-auto rotate-90 text-[var(--accent)] md:rotate-0" />
          <div className="space-y-1.5 text-sm">
            <p className="flex items-baseline gap-2">
              <span className="text-lg font-semibold">Dolo 650 mg</span>
              <span className="text-[var(--ink-3)]">paracetamol</span>
            </p>
            <p className="mono text-[var(--ink-2)]">TDS · 1-1-1 · three times a day</p>
            <p className="mono text-[var(--ink-2)]">after food</p>
          </div>
        </div>
      </div>
    </section>
  );
}
