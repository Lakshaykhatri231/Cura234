"use client";
// The structured note. Every item shows the transcript lines it came from.
// Sections are separated by rules and whitespace, not by boxes inside boxes.
import type { ReactNode } from "react";
import type { ConsultNote, Medication } from "@/types";
import { FLAG_TEXT, isRed } from "@/lib/safety/policy";
import { formatReading } from "@/lib/vitals/parse";
import { SourceChips } from "./ui";

function Section({ title, children, empty }: { title: string; children?: ReactNode; empty?: string }) {
  return (
    <section className="grid gap-x-4 border-t border-line py-2.5 sm:grid-cols-[9.5rem_1fr]">
      <h3 className="label pt-1">{title}</h3>
      <div className="min-w-0">{children ?? <p className="text-ink-2">{empty ?? "—"}</p>}</div>
    </section>
  );
}

export function MedDose({ med, low }: { med: Pick<Medication, "strength" | "frequency" | "duration">; low?: boolean }) {
  const rest = [med.frequency, med.duration && `× ${med.duration.replace(" days", " d").replace(" day", " d")}`].filter(Boolean).join(" ");
  if (!med.strength && !rest) return <span className="w-dose">dose not stated</span>;
  return (
    <span className="w-dose">
      {med.strength && <span className={low ? "w-low" : ""} title={low ? "Heard with low confidence" : undefined}>{med.strength}</span>}
      {med.strength && rest ? " " : ""}
      {rest}
    </span>
  );
}

export function NotePane({ note, onSource, live }: { note: ConsultNote | null; onSource?: (id: string) => void; live?: boolean }) {
  if (!note) {
    return <p className="border-t border-line py-3 text-ink-2">Fields appear here as they are heard. Nothing is added that was not said.</p>;
  }
  const list = (items: { text: string; source: string[] }[]) =>
    items.length ? (
      <ul>
        {items.map((it, i) => (
          <li key={`${it.text}-${i}`} className="flash rounded-sm">
            {it.text} <SourceChips source={it.source} onPick={onSource} />
          </li>
        ))}
      </ul>
    ) : undefined;

  return (
    <div>
      <Section title="Chief complaint">{list(note.chiefComplaint)}</Section>
      <Section title="Symptoms">
        {note.symptoms.length ? (
          <ul>
            {note.symptoms.map((s) => (
              // the key includes the value, so a changed duration re-mounts and flashes once
              <li key={`${s.name}-${s.duration}-${s.negated}`} className="flash rounded-sm">
                <span className="font-medium">{s.name}</span>
                {s.negated ? <span> · absent</span> : s.duration ? <span className="mono"> · {s.duration}</span> : null}
                {s.was && <span className="mono ml-2 rounded border border-accent bg-accent-soft px-1.5 text-sm text-accent">was {s.was}</span>}{" "}
                <SourceChips source={s.source} onPick={onSource} />
              </li>
            ))}
          </ul>
        ) : undefined}
      </Section>
      <Section title="History">{list(note.history)}</Section>
      <Section title="Examination">{list(note.examination)}</Section>
      <Section title="Vitals">
        {note.vitals.length ? (
          <ul className="flex flex-wrap gap-x-6">
            {note.vitals.map((v) => (
              <li key={`${v.kind}-${v.value}`} className="flash rounded-sm">
                {v.kind} <span className="w-dose">{formatReading(v)}</span> <SourceChips source={v.source} onPick={onSource} />
              </li>
            ))}
          </ul>
        ) : undefined}
      </Section>
      <Section title="Diagnosis (as stated)" empty="Not stated">
        {list(note.diagnosisAsStated)}
      </Section>
      <Section title="Investigations">{list(note.investigations.map((t) => ({ text: t.test, source: t.source })))}</Section>
      <Section title="Medicines">
        {note.medications.length ? (
          <ul>
            {note.medications.map((m) => (
              <li key={m.id} className="flash rounded-sm py-0.5">
                <span className="w-drug">{m.brand}</span> <MedDose med={m} /> <SourceChips source={m.source} onPick={onSource} empty="added in review" />
                {m.flags.map((f) => (
                  <span key={f} className={`ml-2 rounded border px-1.5 text-sm font-medium ${isRed(f) ? "border-danger text-danger" : "border-amber-ink text-amber-ink"}`}>
                    {FLAG_TEXT[f]}
                  </span>
                ))}
                {m.pendingChange && (
                  <p className="mt-1 border border-danger bg-danger-soft px-2 py-1 text-base">
                    {m.brand} <span className="mono font-semibold">{m[m.pendingChange.field] ?? "—"} → {m.pendingChange.to}</span>? Not applied. Confirm in review.
                  </p>
                )}
              </li>
            ))}
            {live && <li className="text-base text-ink-2">Drafted from dictation. Each one is read back before it is saved.</li>}
          </ul>
        ) : undefined}
      </Section>
      {note.advice.length > 0 && <Section title="Advice">{list(note.advice)}</Section>}
      <Section title="Follow-up">
        {note.followUp ? (
          <p className="flash rounded-sm">
            {note.followUp.date ? `On ${note.followUp.date}` : `After ${note.followUp.interval}`} <SourceChips source={note.followUp.source} onPick={onSource} empty="added in review" />
          </p>
        ) : undefined}
      </Section>
      {note.unclear.length > 0 && (
        <Section title="Unclear">
          <ul className="text-base">
            {note.unclear.map((u, i) => (
              <li key={i}>
                {u.text} <span className="text-ink-2">· {u.reason}</span> <SourceChips source={u.source} onPick={onSource} />
              </li>
            ))}
          </ul>
        </Section>
      )}
      {note.excludedLines.length > 0 && (
        <p className="border-t border-line py-2.5 text-base text-ink-2">
          {note.excludedLines.length} side-conversation {note.excludedLines.length === 1 ? "line" : "lines"} kept out of this note: <SourceChips source={note.excludedLines} onPick={onSource} />
        </p>
      )}
    </div>
  );
}
