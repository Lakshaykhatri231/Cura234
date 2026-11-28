"use client";
// Prescription shorthand, decoded visually. "TDS" becomes three filled slots
// (morning, afternoon, night) and the 1-1-1 pattern Indian prescriptions use;
// "5 days" becomes five ticks. The abbreviation stays visible next to it.
import { Moon, Sun, Sunrise } from "lucide-react";
import { freqWords } from "@/lib/i18n/replies";

const SLOTS: Record<string, number[]> = {
  OD: [1, 0, 0],
  BD: [1, 0, 1],
  TDS: [1, 1, 1],
  HS: [0, 0, 1],
};
const ICONS = [Sunrise, Sun, Moon];
const NAMES = ["Morning", "Afternoon", "Night"];

export function FreqGlyph({ freq, compact }: { freq?: string; compact?: boolean }) {
  if (!freq) return <span className="font-mono text-xs font-semibold text-amber-ink">frequency not stated</span>;
  const slots = SLOTS[freq];
  const words = freqWords(freq, "en");
  if (!slots) {
    // QID and SOS do not fit a 3-slot day: say it plainly.
    return (
      <span className="inline-flex items-center gap-2" title={words}>
        <span className="rounded border border-accent-line bg-accent-soft px-1 font-mono text-[0.68rem] font-bold text-accent">{freq}</span>
        {!compact && <span className="text-sm text-ink-2">{freq === "QID" ? "every 6 hours" : words}</span>}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-2" title={`${freq}: ${words}`} aria-label={`${freq}, ${words}`}>
      <span className="rounded border border-accent-line bg-accent-soft px-1 font-mono text-[0.68rem] font-bold text-accent">{freq}</span>
      <span className="inline-flex gap-0.5" aria-hidden>
        {slots.map((on, i) => {
          const I = ICONS[i];
          return (
            <span key={i} title={NAMES[i]} className={`flex size-5 items-center justify-center rounded-[5px] border ${on ? "border-accent bg-accent text-on-accent" : "border-line-2 text-ink-3"}`}>
              <I size={11} strokeWidth={2} />
            </span>
          );
        })}
      </span>
      {!compact && <span className="font-mono text-xs font-semibold text-ink-2">{slots.join("-")}</span>}
    </span>
  );
}

export function DurationStrip({ duration }: { duration?: string }) {
  if (!duration) return <span className="font-mono text-xs font-semibold text-amber-ink">duration not stated</span>;
  const m = duration.match(/^(\d+)\s*day/);
  const n = m ? Number(m[1]) : 0;
  return (
    <span className="inline-flex items-center gap-2" aria-label={duration}>
      {n > 0 && n <= 14 && (
        <span className="inline-flex gap-[3px]" aria-hidden>
          {Array.from({ length: n }, (_, i) => (
            <span key={i} className="h-3 w-1 rounded-full bg-accent/70" />
          ))}
        </span>
      )}
      <span className="font-mono text-xs font-semibold">{duration}</span>
    </span>
  );
}
