"use client";
// The live transcript. Plain labelled lines (no chat bubbles): speaker label, then text.
// Interim words are grey and replaced in place; final lines are ink.
// X-ray view: every word Cura understood carries a tag underneath (drug and its generic,
// dose, frequency decoded, medical term expanded, low confidence with its score).
import { useEffect, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";
import type { Speaker, TranscriptLine } from "@/types";
import { annotate, type Token } from "@/lib/nlp/confidence";
import { freqWords } from "@/lib/i18n/replies";
import { editLine } from "@/voice/engine";

const NEXT: Record<Speaker, Speaker> = { doctor: "patient", patient: "nurse", nurse: "unclear", unclear: "doctor" };
const SPEAKER_TONE: Record<Speaker, string> = {
  doctor: "border-accent-line text-accent",
  patient: "border-saffron/50 text-saffron",
  nurse: "border-ok/40 text-ok",
  unclear: "border-line-2 text-ink-3",
};
const FREQ = /^(od|bd|tds|qid|sos|hs)$/i;
const UNIT = /^(mg|mcg|ml|g|iu|units?|°f|°c|mmhg|%)$/i;

/** What a token is, in a few characters. */
function tagFor(t: Token, low: boolean): { text: string; cls: string } | null {
  if (low) return { text: `low · ${Math.round(t.conf * 100)}%`, cls: "text-amber-ink" };
  if (t.kind === "drug") return { text: t.title ? `drug · ${t.title}` : "drug", cls: "text-accent" };
  if (t.kind === "dose") {
    const k = t.text.replace(/[.,]/g, "");
    if (FREQ.test(k)) return { text: `freq · ${freqWords(k.toUpperCase(), "en")}`, cls: "text-saffron" };
    if (UNIT.test(k)) return { text: "unit", cls: "text-ink-3" };
    return { text: "dose", cls: "text-saffron" };
  }
  if (t.kind === "term") return { text: t.title?.split(" · ")[1] ?? "term", cls: "text-ok" };
  return null;
}

function WordFix({ line, token, onClose }: { line: TranscriptLine; token: Token; onClose: () => void }) {
  const [text, setText] = useState(token.text);
  const replace = (w: string) => {
    const words = line.text.split(/\s+/);
    words[token.index] = w;
    void editLine(line.id, { text: words.join(" ") });
    onClose();
  };
  return (
    <span className="rise glass absolute top-full left-0 z-20 mt-2 block w-72 rounded-2xl p-3 text-base shadow-2xl">
      <span className="label block !text-amber-ink">Low confidence · {Math.round(token.conf * 100)}%</span>
      <span className="mt-2 flex flex-wrap gap-2">
        {(token.alts ?? []).map((a) => (
          <button key={a} type="button" className="mono min-h-10 rounded-full border border-line-2 px-3 font-semibold hover:border-accent-line hover:text-accent" onClick={() => replace(a)}>
            {a}
          </button>
        ))}
        <button type="button" className="min-h-10 rounded-full border border-line-2 px-3 hover:border-accent-line" onClick={() => replace(token.text)}>
          Keep “{token.text}”
        </button>
      </span>
      <form
        className="mt-2 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          replace(text.trim() || token.text);
        }}
      >
        <label className="sr-only" htmlFor={`fix-${line.id}-${token.index}`}>
          Type correction
        </label>
        <input id={`fix-${line.id}-${token.index}`} value={text} onChange={(e) => setText(e.target.value)} className="field min-h-10 min-w-0 flex-1" />
        <button type="submit" className="min-h-10 rounded-full bg-accent px-4 font-semibold text-on-accent">
          Correct
        </button>
      </form>
    </span>
  );
}

export function Words({ line, threshold, editable, xray }: { line: TranscriptLine; threshold: number; editable?: boolean; xray?: boolean }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      {annotate(line.words).map((t) => {
        const low = t.conf < threshold;
        const cls = [t.kind === "drug" ? "w-drug" : t.kind === "dose" ? "w-dose" : t.kind === "term" ? "w-term" : "", low ? "w-low" : ""].join(" ");
        const tag = xray ? tagFor(t, low) : null;
        const word =
          low && editable ? (
            <button type="button" className={cls} title="Low confidence. Tap to check." aria-label={`${t.text}, low confidence. Tap to check.`} onClick={() => setOpen(open === t.index ? null : t.index)}>
              {t.text}
            </button>
          ) : (
            <span className={cls} title={low ? "Low confidence" : t.title}>
              {t.text}
            </span>
          );
        if (tag) {
          return (
            <span key={t.index} className="relative xr">
              {word}
              <span className={`xr-tag ${tag.cls}`}>{tag.text}</span>
              {open === t.index && <WordFix line={line} token={t} onClose={() => setOpen(null)} />}
            </span>
          );
        }
        if (xray) {
          return (
            <span key={t.index} className="relative xr">
              {word}
              {open === t.index && <WordFix line={line} token={t} onClose={() => setOpen(null)} />}
            </span>
          );
        }
        return (
          <span key={t.index} className="relative">
            {word}{" "}
            {open === t.index && <WordFix line={line} token={t} onClose={() => setOpen(null)} />}
          </span>
        );
      })}
    </>
  );
}

/** Average word confidence as a 5-segment meter. */
function ConfMeter({ line }: { line: TranscriptLine }) {
  if (!line.words.length) return null;
  const avg = line.words.reduce((n, w) => n + w.conf, 0) / line.words.length;
  const lit = Math.round(avg * 5);
  return (
    <span className="mt-1.5 flex items-center gap-[2px]" title={`Average confidence ${Math.round(avg * 100)}%`} aria-label={`Average confidence ${Math.round(avg * 100)} percent`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <span key={i} className={`h-1 w-2 rounded-full ${i < lit ? (avg < 0.8 ? "bg-amber-ink" : "bg-accent/70") : "bg-line-2"}`} />
      ))}
    </span>
  );
}

export function TranscriptTape({
  lines, interim, threshold, showIds, showRaw, highlight, live, dim, xray,
}: {
  lines: TranscriptLine[]; interim?: string; threshold: number; showIds: boolean; showRaw?: boolean; highlight?: string | null; live?: boolean; dim?: boolean; xray?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(true);

  useEffect(() => {
    if (stuck && live) box.current?.scrollTo({ top: box.current.scrollHeight, behavior: "smooth" });
  }, [lines.length, interim, stuck, live]);
  useEffect(() => {
    if (highlight) document.getElementById(`line-${highlight}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [highlight]);

  return (
    <div className="relative h-full">
      <div
        ref={box}
        onScroll={(e) => {
          const el = e.currentTarget;
          setStuck(el.scrollHeight - el.scrollTop - el.clientHeight < 60);
        }}
        className={`h-full overflow-y-auto pr-2 text-xl transition-opacity ${dim ? "opacity-50" : ""}`}
        aria-live="polite"
        aria-label="Consultation transcript"
      >
        {!lines.length && !interim && (
          <div className="flex h-full min-h-40 flex-col items-start justify-center gap-2 text-ink-2">
            <p className="label">Listening</p>
            <p className="max-w-md text-2xl font-medium text-ink">Speak normally to the patient. English, Hindi or Hinglish.</p>
            <p className="text-base">Lines appear here as they are recognised. Commands start with “Cura”.</p>
          </div>
        )}
        <ol className="space-y-1">
          {lines.map((l) => {
            const side = l.channel === "side";
            return (
              <li
                key={l.id}
                id={`line-${l.id}`}
                className={`rise grid grid-cols-[6.25rem_1fr] gap-x-4 rounded-2xl px-3 py-2.5 transition-colors ${side ? "ml-6 border border-dashed border-line-2 text-ink-2" : ""} ${highlight === l.id ? "bg-accent-soft ring-1 ring-accent-line" : "hover:bg-surface-2/50"}`}
              >
                <div className="pt-1">
                  {live ? (
                    <button type="button" className={`rounded-full border px-2 py-0.5 font-mono text-[0.7rem] font-semibold tracking-wider uppercase hover:bg-surface-2 ${SPEAKER_TONE[l.speaker]}`} title="Tap to change the speaker" onClick={() => void editLine(l.id, { speaker: NEXT[l.speaker] })}>
                      {l.speaker}
                    </button>
                  ) : (
                    <span className={`rounded-full border px-2 py-0.5 font-mono text-[0.7rem] font-semibold tracking-wider uppercase ${SPEAKER_TONE[l.speaker]}`}>{l.speaker}</span>
                  )}
                  <span className="mt-1 flex items-center gap-2">
                    {showIds && <span className="font-mono text-xs text-ink-3">{l.id}</span>}
                  </span>
                  <ConfMeter line={l} />
                </div>
                <div className={xray ? "leading-[2.6]" : ""}>
                  {side && <span className="label mr-2 block">Side conversation · not in notes</span>}
                  <Words line={l} threshold={threshold} editable={live} xray={xray} />
                  {showRaw && l.raw && <span className="block font-mono text-sm text-ink-3">raw: {l.raw}</span>}
                  {live && (
                    <button type="button" className="ml-1 text-sm font-medium text-ink-3 underline underline-offset-4 hover:text-accent" onClick={() => void editLine(l.id, { channel: side ? "consult" : "side" })}>
                      {side ? "Include in notes" : "Mark as side"}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
          {interim && (
            <li className="grid grid-cols-[6.25rem_1fr] gap-x-4 px-3 py-2.5">
              <span className="pt-1">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-line-2 px-2 py-0.5 font-mono text-[0.7rem] font-semibold text-ink-3">
                  <span className="live-dot size-1.5 rounded-full bg-accent" /> LIVE
                </span>
              </span>
              <span className="text-interim">{interim}</span>
            </li>
          )}
        </ol>
      </div>
      {live && !stuck && (
        <button type="button" onClick={() => setStuck(true)} className="absolute bottom-3 left-1/2 flex min-h-12 -translate-x-1/2 items-center gap-2 rounded-full bg-accent px-5 text-base font-semibold text-on-accent shadow-lg">
          <ArrowDown size={18} strokeWidth={1.75} />
          Jump to live
        </button>
      )}
    </div>
  );
}
