"use client";
// The live transcript. Plain labelled lines (no chat bubbles): speaker label, then text.
// Interim words are grey and replaced in place; final lines are ink.
import { useEffect, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";
import type { Speaker, TranscriptLine } from "@/types";
import { annotate, type Token } from "@/lib/nlp/confidence";
import { editLine } from "@/voice/engine";

const NEXT: Record<Speaker, Speaker> = { doctor: "patient", patient: "nurse", nurse: "unclear", unclear: "doctor" };

function WordFix({ line, token, onClose }: { line: TranscriptLine; token: Token; onClose: () => void }) {
  const [text, setText] = useState(token.text);
  const replace = (w: string) => {
    const words = line.text.split(/\s+/);
    words[token.index] = w;
    void editLine(line.id, { text: words.join(" ") });
    onClose();
  };
  return (
    <span className="rise absolute top-full left-0 z-20 mt-1 block w-72 rounded-md border border-amber-ink bg-surface p-3 text-base shadow-none">
      <span className="label !text-amber-ink block">Low confidence · {Math.round(token.conf * 100)}%</span>
      <span className="mt-2 flex flex-wrap gap-2">
        {(token.alts ?? []).map((a) => (
          <button key={a} type="button" className="mono min-h-10 rounded-md border border-line px-3 font-semibold hover:border-accent" onClick={() => replace(a)}>
            {a}
          </button>
        ))}
        <button type="button" className="min-h-10 rounded-md border border-line px-3 hover:border-accent" onClick={() => replace(token.text)}>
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
        <input id={`fix-${line.id}-${token.index}`} value={text} onChange={(e) => setText(e.target.value)} className="min-h-10 min-w-0 flex-1 rounded-md border border-line bg-bg px-2" />
        <button type="submit" className="min-h-10 rounded-md bg-accent px-3 font-semibold text-on-accent">
          Correct
        </button>
      </form>
    </span>
  );
}

export function Words({ line, threshold, editable }: { line: TranscriptLine; threshold: number; editable?: boolean }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      {annotate(line.words).map((t) => {
        const low = t.conf < threshold;
        const cls = [t.kind === "drug" ? "w-drug" : t.kind === "dose" ? "w-dose" : t.kind === "term" ? "w-term" : "", low ? "w-low" : ""].join(" ");
        if (low && editable) {
          return (
            <span key={t.index} className="relative">
              <button type="button" className={cls} title="Low confidence. Tap to check." aria-label={`${t.text}, low confidence. Tap to check.`} onClick={() => setOpen(open === t.index ? null : t.index)}>
                {t.text}
              </button>{" "}
              {open === t.index && <WordFix line={line} token={t} onClose={() => setOpen(null)} />}
            </span>
          );
        }
        return (
          <span key={t.index}>
            <span className={cls} title={low ? "Low confidence" : t.title}>
              {t.text}
            </span>{" "}
          </span>
        );
      })}
    </>
  );
}

export function TranscriptTape({
  lines, interim, threshold, showIds, showRaw, highlight, live, dim,
}: {
  lines: TranscriptLine[]; interim?: string; threshold: number; showIds: boolean; showRaw?: boolean; highlight?: string | null; live?: boolean; dim?: boolean;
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
        {!lines.length && !interim && <p className="text-ink-2">The transcript appears here as you speak.</p>}
        <ol>
          {lines.map((l) => {
            const side = l.channel === "side";
            return (
              <li key={l.id} id={`line-${l.id}`} className={`grid grid-cols-[5.5rem_1fr] gap-x-3 py-1.5 ${side ? "ml-6 border-y border-line bg-surface-2 px-2 text-ink-2" : ""} ${highlight === l.id ? "bg-accent-soft" : ""}`}>
                <div className="pt-1">
                  {live ? (
                    <button type="button" className="label hover:text-accent" title="Tap to change the speaker" onClick={() => void editLine(l.id, { speaker: NEXT[l.speaker] })}>
                      {l.speaker}
                    </button>
                  ) : (
                    <span className="label">{l.speaker}</span>
                  )}
                  {showIds && <span className="mono block text-sm text-ink-2">{l.id}</span>}
                </div>
                <div>
                  {side && <span className="label mr-2">Side conversation · not in notes</span>}
                  <Words line={l} threshold={threshold} editable={live} />
                  {showRaw && l.raw && <span className="block text-base text-ink-2">Raw: {l.raw}</span>}
                  {live && (
                    <button type="button" className="ml-1 text-sm font-medium text-ink-2 underline underline-offset-4 hover:text-accent" onClick={() => void editLine(l.id, { channel: side ? "consult" : "side" })}>
                      {side ? "Include in notes" : "Mark as side"}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
          {interim && (
            <li className="grid grid-cols-[5.5rem_1fr] gap-x-3 py-1.5">
              <span className="label pt-1">…</span>
              <span className="text-interim">{interim}</span>
            </li>
          )}
        </ol>
      </div>
      {live && !stuck && (
        <button type="button" onClick={() => setStuck(true)} className="absolute bottom-2 left-1/2 flex min-h-12 -translate-x-1/2 items-center gap-2 rounded-md bg-accent px-4 text-base font-semibold text-on-accent">
          <ArrowDown size={18} strokeWidth={1.75} />
          Jump to live
        </button>
      )}
    </div>
  );
}
