"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { DRUGS } from "@/data/drugs";
import { prefersReducedMotion } from "@/lib/motion";
import { setSpeaker } from "@/voice/engine";
import { useSession } from "@/voice/session";
import type { Speaker, TranscriptLine } from "@/types";

const SPEAKER_LABEL: Record<Speaker, string> = {
  doctor: "Doctor",
  patient: "Patient",
  unclear: "Unclear",
  side: "Side conversation",
};
const NEXT_SPEAKER: Record<Speaker, Speaker> = { doctor: "patient", patient: "unclear", unclear: "side", side: "doctor" };

const DRUG_WORDS = DRUGS.flatMap((d) => d.aliases).filter((a) => a.length > 2).sort((a, b) => b.length - a.length);
const ABBREVIATIONS = ["CBC", "LFT", "KFT", "HbA1c", "ECG", "BP", "HR", "SpO2", "OD", "BD", "TDS", "QID", "SOS", "HS", "TSH", "FBS"];
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Drug names, doses with units, and clinical abbreviations get emphasis.
const TERMS = new RegExp(
  `(${DRUG_WORDS.map(escape).join("|")})|(\\d+(?:\\.\\d+)?\\s?(?:mg|ml|mcg|g)\\b|\\d{2,3}\\s?(?:\\/|over)\\s?\\d{2,3})|\\b(${ABBREVIATIONS.join("|")})\\b`,
  "gi",
);

function emphasise(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(TERMS)) {
    const at = m.index ?? 0;
    // Latin drug names must sit on word boundaries ("pan" inside "pani" is not a drug).
    if (m[1] && /[a-z]/i.test(m[1])) {
      const before = text[at - 1] ?? " ";
      const after = text[at + m[0].length] ?? " ";
      if (/[a-z]/i.test(before) || /[a-z]/i.test(after)) continue;
    }
    if (at > last) out.push(text.slice(last, at));
    out.push(
      <strong key={at} className={m[1] || m[2] ? "font-semibold text-ink" : "font-semibold"}>
        {m[0]}
      </strong>,
    );
    last = at + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function TranscriptTape({ lines, live, readOnly }: { lines: TranscriptLine[]; live: boolean; readOnly?: boolean }) {
  const interim = useSession((s) => s.interim);
  const highlight = useSession((s) => s.highlight);
  const endRef = useRef<HTMLDivElement>(null);
  const firstHighlight = highlight[0];

  useEffect(() => {
    // Follow the speaker smoothly; scrolling is interruptible, so a finger on the tape always wins.
    if (live) endRef.current?.scrollIntoView({ block: "nearest", behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }, [lines.length, interim, live]);

  useEffect(() => {
    if (firstHighlight !== undefined) {
      document.getElementById(`line-${firstHighlight}`)?.scrollIntoView({ block: "center", behavior: prefersReducedMotion() ? "auto" : "smooth" });
    }
  }, [firstHighlight]);

  return (
    <section aria-label="Transcript" className="flex max-h-[62vh] min-h-48 flex-col border border-rule bg-paper">
      <h2 className="display border-b border-rule px-4 py-2 text-lg font-semibold">Transcript</h2>
      <ol aria-live={live ? "polite" : "off"} className="flex-1 overflow-y-auto px-4 py-3">
        {lines.length === 0 && !interim && (
          <li className="text-muted">{live ? "Listening. What is said appears here." : "No transcript."}</li>
        )}
        {lines.map((l) => {
          const low = l.confidence < 0.8;
          const side = l.speaker === "side";
          return (
            <li
              key={l.idx}
              id={`line-${l.idx}`}
              className={`-mx-2 mb-1.5 grid grid-cols-[2.2rem_1fr] gap-x-2 rounded px-2 py-1 transition-colors duration-300 ease-out ${highlight.includes(l.idx) ? "bg-ink-soft" : ""} ${live ? "ink-in" : ""}`}
            >
              <span className="pt-0.5 text-right text-xs tabular-nums text-muted">{l.idx + 1}</span>
              <div>
                <button
                  type="button"
                  disabled={readOnly}
                  onClick={() => void setSpeaker(l.idx, NEXT_SPEAKER[l.speaker])}
                  title={readOnly ? undefined : "Tap to change who said this"}
                  className={`text-xs font-medium ${side ? "text-stamp" : "text-muted"} ${readOnly ? "" : "underline decoration-dotted underline-offset-2"}`}
                >
                  {SPEAKER_LABEL[l.speaker]}
                </button>
                {l.words ? (
                  // Per-word confidence is known: only the unsure words are amber.
                  <p className={side ? "text-muted line-through decoration-1" : ""}>
                    {l.words.map((w, i) =>
                      w.conf < 0.8 ? (
                        <span
                          key={i}
                          className="rounded-sm bg-amber-soft px-0.5 font-semibold tabular-nums text-amber underline decoration-amber decoration-wavy underline-offset-4"
                          title={`Heard with low confidence (${Math.round(w.conf * 100)}%)${w.alts?.length ? `. Also possible: ${w.alts.filter((a) => a !== w.w.replace(/[.,?!]/g, "")).join(", ")}` : ""}`}
                        >
                          {w.w}
                          <span className="sr-only"> (low confidence)</span>
                        </span>
                      ) : (
                        <span key={i}>{emphasise(w.w)}</span>
                      ),
                    ).reduce<ReactNode[]>((acc, el, i) => (i ? [...acc, " ", el] : [el]), [])}
                  </p>
                ) : (
                  <p
                    className={`${side ? "text-muted line-through decoration-1" : ""} ${low ? "bg-amber-soft text-amber underline decoration-amber decoration-wavy underline-offset-4" : ""}`}
                    title={low ? `Heard with low confidence (${Math.round(l.confidence * 100)}%)` : undefined}
                  >
                    {emphasise(l.text)}
                  </p>
                )}
              </div>
            </li>
          );
        })}
        {live && interim && (
          <li className="grid grid-cols-[2.2rem_1fr] gap-x-2 py-1 text-muted">
            <span />
            <p className="italic">{interim}</p>
          </li>
        )}
        <div ref={endRef} />
      </ol>
    </section>
  );
}
