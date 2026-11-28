"use client";
// The structured note. Every item shows the transcript lines it came from.
// Symptoms are chips, vitals are tiles, medicines carry their decoded dose pattern.
import type { ComponentType, ReactNode } from "react";
import { Activity, AlertTriangle, CalendarClock, ClipboardList, FlaskConical, HeartPulse, History, MessageCircleQuestion, Pill, Quote, Stethoscope, Thermometer, Undo2 } from "lucide-react";
import type { ConsultNote, Medication } from "@/types";
import { FLAG_TEXT, isRed } from "@/lib/safety/policy";
import { formatReading } from "@/lib/vitals/parse";
import { SourceChips } from "./ui";
import { DurationStrip, FreqGlyph } from "./Dose";

type Icon = ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;

function Section({ title, icon: I, children, empty }: { title: string; icon: Icon; children?: ReactNode; empty?: string }) {
  return (
    <section className="grid grid-cols-[1.75rem_1fr] gap-x-2.5 border-t border-line py-2.5 first:border-t-0">
      <span className={`mt-0.5 flex size-7 items-center justify-center rounded-lg ${children ? "bg-accent-soft text-accent" : "text-ink-3"}`}>
        <I size={14} strokeWidth={1.75} />
      </span>
      <div className="min-w-0">
        <h3 className="label mb-1 pt-1">{title}</h3>
        {children ?? <p className="text-sm text-ink-3">{empty ?? "—"}</p>}
      </div>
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

/** One medicine with its shorthand decoded: strength, the 1-0-1 pattern, the day strip. */
export function MedCard({ m, onSource, children }: { m: Medication; onSource?: (id: string) => void; children?: ReactNode }) {
  const low = m.flags.includes("LOW_CONFIDENCE");
  const red = m.flags.some(isRed) || !!m.pendingChange;
  return (
    <div className={`flash rounded-xl border p-2.5 ${red ? "border-danger/40 bg-danger-soft" : "border-line-2 bg-bg-2/60"}`}>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="font-bold">{m.brand}</span>
        {m.strength && <span className={`rounded border border-line-2 px-1 font-mono text-xs font-semibold ${low ? "w-low" : ""}`}>{m.strength}</span>}
        <span className="ml-auto">
          <SourceChips source={m.source} onPick={onSource} empty="added in review" />
        </span>
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5">
        <FreqGlyph freq={m.frequency} />
        <DurationStrip duration={m.duration} />
        {m.timing && <span className="text-sm text-ink-2">{m.timing}</span>}
      </div>
      {!!m.flags.length && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {m.flags.map((f) => (
            <span key={f} className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-px text-[0.7rem] font-semibold ${isRed(f) ? "border-danger/50 text-danger" : "border-amber-line text-amber-ink"}`}>
              <AlertTriangle size={12} strokeWidth={2} />
              {FLAG_TEXT[f]}
            </span>
          ))}
        </div>
      )}
      {m.pendingChange && (
        <p className="mt-1.5 rounded-lg border border-danger/40 px-2 py-1 text-sm">
          Later: <span className="mono font-semibold">{m[m.pendingChange.field] ?? "—"} → {m.pendingChange.to}</span> · not applied
        </p>
      )}
      {children}
    </div>
  );
}

export function NotePane({ note, onSource, live }: { note: ConsultNote | null; onSource?: (id: string) => void; live?: boolean }) {
  if (!note) {
    return (
      <div className="rounded-xl border border-dashed border-line-2 p-4">
        <p className="text-sm font-medium">Fields appear as they are heard.</p>
        <p className="text-xs text-ink-3">Only what was said. Each links to its line.</p>
      </div>
    );
  }
  const list = (items: { text: string; source: string[] }[]) =>
    items.length ? (
      <ul className="space-y-1">
        {items.map((it, i) => (
          <li key={`${it.text}-${i}`} className="flash rounded-md">
            {it.text} <SourceChips source={it.source} onPick={onSource} />
          </li>
        ))}
      </ul>
    ) : undefined;

  return (
    <div>
      <Section title="Chief complaint" icon={Quote}>
        {note.chiefComplaint.length ? (
          <ul className="space-y-1">
            {note.chiefComplaint.map((c, i) => (
              <li key={`${c.text}-${i}`} className="flash rounded-md text-lg font-semibold">
                {c.text} <SourceChips source={c.source} onPick={onSource} />
              </li>
            ))}
          </ul>
        ) : undefined}
      </Section>
      <Section title="Symptoms" icon={Thermometer}>
        {note.symptoms.length ? (
          <ul className="flex flex-wrap gap-1.5">
            {note.symptoms.map((s) => (
              // the key includes the value, so a changed duration re-mounts and flashes once
              <li key={`${s.name}-${s.duration}-${s.negated}`} className={`flash inline-flex items-center gap-1.5 rounded-full border py-0.5 pr-1 pl-2.5 text-sm ${s.negated ? "border-line-2 text-ink-2" : "border-accent-line bg-accent-soft"}`}>
                <span className={`font-semibold ${s.negated ? "line-through decoration-ink-3" : ""}`}>{s.name}</span>
                {s.negated ? <span className="font-mono text-xs font-semibold uppercase">absent</span> : s.duration ? <span className="mono rounded-full bg-surface px-1.5 text-xs font-semibold">{s.duration}</span> : null}
                {s.was && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-line px-1.5 font-mono text-xs text-amber-ink">
                    <Undo2 size={11} strokeWidth={2} />
                    was {s.was}
                  </span>
                )}
                <SourceChips source={s.source} onPick={onSource} />
              </li>
            ))}
          </ul>
        ) : undefined}
      </Section>
      <Section title="History" icon={History}>{list(note.history)}</Section>
      <Section title="Examination" icon={Stethoscope}>{list(note.examination)}</Section>
      <Section title="Vitals" icon={HeartPulse}>
        {note.vitals.length ? (
          <ul className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {note.vitals.map((v) => (
              <li key={`${v.kind}-${v.value}`} className="flash rounded-lg border border-line-2 px-2.5 py-1.5">
                <span className="label flex items-center justify-between">
                  {v.kind} <SourceChips source={v.source} onPick={onSource} />
                </span>
                <span className="mono block text-base font-semibold">{formatReading(v)}</span>
              </li>
            ))}
          </ul>
        ) : undefined}
      </Section>
      <Section title="Diagnosis · as stated" icon={ClipboardList} empty="Not stated">
        {list(note.diagnosisAsStated)}
      </Section>
      <Section title="Investigations" icon={FlaskConical}>
        {note.investigations.length ? (
          <ul className="flex flex-wrap gap-1.5">
            {note.investigations.map((t) => (
              <li key={t.test} className="flash inline-flex items-center gap-1 rounded-full border border-line-2 py-0.5 pr-1 pl-2.5 font-mono text-xs font-semibold">
                {t.test} <SourceChips source={t.source} onPick={onSource} />
              </li>
            ))}
          </ul>
        ) : undefined}
      </Section>
      <Section title="Medicines" icon={Pill}>
        {note.medications.length ? (
          <div className="space-y-2">
            {note.medications.map((m) => (
              <MedCard key={m.id} m={m} onSource={onSource} />
            ))}
            {live && <p className="text-xs text-ink-3">Each is read back before saving.</p>}
          </div>
        ) : undefined}
      </Section>
      {note.advice.length > 0 && <Section title="Advice" icon={Activity}>{list(note.advice)}</Section>}
      <Section title="Follow-up" icon={CalendarClock}>
        {note.followUp ? (
          <p className="flash rounded-md font-semibold">
            {note.followUp.date ? `On ${note.followUp.date}` : `After ${note.followUp.interval}`} <SourceChips source={note.followUp.source} onPick={onSource} empty="added in review" />
          </p>
        ) : undefined}
      </Section>
      {note.unclear.length > 0 && (
        <Section title={`Dropped · ${note.unclear.length}`} icon={MessageCircleQuestion}>
          <ul className="space-y-1 text-sm">
            {note.unclear.map((u, i) => (
              <li key={i} className="rounded-lg border border-dashed border-amber-line px-2.5 py-1">
                <span className="line-through decoration-amber-ink/60">{u.text}</span>
                <span className="block text-xs text-amber-ink">{u.reason}</span> <SourceChips source={u.source} onPick={onSource} />
              </li>
            ))}
          </ul>
        </Section>
      )}
      {note.excludedLines.length > 0 && (
        <p className="border-t border-line py-2 text-xs text-ink-3">
          {note.excludedLines.length} side {note.excludedLines.length === 1 ? "line" : "lines"} kept out <SourceChips source={note.excludedLines} onPick={onSource} />
        </p>
      )}
    </div>
  );
}
