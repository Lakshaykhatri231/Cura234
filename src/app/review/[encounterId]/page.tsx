"use client";
// Prescription review and approval. The prescription on the left reads like a real OPD
// slip (light paper, even in the dark theme); the rail on the right holds what still needs
// a decision, the grounding report and the pipeline. Approve stays disabled, with the
// reason, until every red safety check is resolved.
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { AlertTriangle, Check, FileText, Languages, Link2, Lock, PenLine, Printer, ShieldCheck } from "lucide-react";
import type { Medication, TranscriptLine } from "@/types";
import { db } from "@/lib/db/dexie";
import { useSession } from "@/voice/session";
import { handleUtterance, keepOriginal, resolveFlag } from "@/voice/engine";
import { FLAG_TEXT, approvalBlock, can, isRed } from "@/lib/safety/policy";
import { CLINIC } from "@/data/seed";
import { NotePane, MedDose } from "@/components/NotePane";
import { Words } from "@/components/TranscriptTape";
import { DurationStrip, FreqGlyph } from "@/components/Dose";
import { PipelineStrip, engineLabel, pipelineFrom, useEngine } from "@/components/Pipeline";
import { SourceChips, btn } from "@/components/ui";
import { freqWords } from "@/lib/i18n/replies";
import { fmtDate, fmtTime, sexWord } from "@/lib/text";

function SourceLine({ line, threshold }: { line: TranscriptLine; threshold: number }) {
  return (
    <p className="rise mt-2 rounded-xl border border-line-2 bg-bg-2/70 px-3 py-2 text-base text-ink print:hidden">
      <span className="label mr-2">
        {line.id} · {line.speaker}
      </span>
      <Words line={line} threshold={threshold} />
    </p>
  );
}

/** One number in the grounding report. */
function Stat({ n, label, tone = "accent" }: { n: number | string; label: string; tone?: "accent" | "amber" | "danger" | "ok" }) {
  const c = { accent: "text-accent", amber: "text-amber-ink", danger: "text-danger", ok: "text-ok" }[tone];
  return (
    <div className="rounded-2xl border border-line bg-bg-2/60 px-3 py-2.5">
      <p className={`mono text-3xl font-semibold ${c}`}>{n}</p>
      <p className="mt-0.5 text-sm leading-snug text-ink-2">{label}</p>
    </div>
  );
}

export default function Review() {
  const { encounterId } = useParams<{ encounterId: string }>();
  const s = useSession();
  const engine = useEngine();
  const enc = useLiveQuery(() => db.encounters.get(encounterId), [encounterId]);
  const patient = useLiveQuery(() => (enc ? db.patients.get(enc.patientId) : undefined), [enc?.patientId]);
  const [shownSource, setShownSource] = useState<string | null>(null);
  const [bilingual, setBilingual] = useState(false);

  // Voice edits act on the encounter on screen.
  useEffect(() => {
    if (enc && (s.encounterId !== enc.id || s.patientId !== enc.patientId)) s.set({ encounterId: enc.id, patientId: enc.patientId });
  }, [enc, s]);

  if (enc === undefined) return <p className="label">Loading prescription…</p>;
  if (!enc || !patient)
    return (
      <p>
        No encounter {encounterId}.{" "}
        <Link className="text-accent underline" href="/">
          Back to today’s patients
        </Link>
      </p>
    );

  const say = (text: string) => void handleUtterance({ text, method: "touch" });
  const draft = enc.status === "draft";
  const doctor = can(s.user?.role, "approve_rx");
  const meds = enc.medications;
  const block = approvalBlock(meds);
  const flagged = meds.filter((m) => m.flags.length || m.pendingChange);
  const line = (id: string) => enc.lines?.find((l) => l.id === id);
  const diagnosis = enc.note?.diagnosisAsStated.map((d) => d.text) ?? enc.diagnosisAsStated;
  const note = enc.note;
  const fields = note
    ? note.chiefComplaint.length + note.symptoms.length + note.history.length + note.examination.length + note.vitals.length + note.diagnosisAsStated.length + note.investigations.length + note.medications.length + note.advice.length + (note.followUp ? 1 : 0)
    : 0;
  const openFlags = meds.reduce((n, m) => n + m.flags.length + (m.pendingChange ? 1 : 0), 0);
  const redOpen = meds.some((m) => m.flags.some(isRed) || m.pendingChange);
  const pipe = pipelineFrom({ mode: s.mode, procStep: s.procStep, lines: enc.lines ?? [], note: note ?? null, enc, pending: s.pending });

  const row = (m: Medication, i: number) => {
    const focused = s.focusMedId === m.id && draft;
    const low = m.flags.includes("LOW_CONFIDENCE");
    return (
      <li key={m.id} className={`grid grid-cols-[2rem_1fr] gap-x-2 border-b border-paper-ink/10 py-4 ${focused ? "rounded-xl bg-[oklch(0.52_0.11_200/0.1)] px-2 ring-1 ring-[oklch(0.52_0.11_200/0.4)]" : ""}`}>
        <span className="mono pt-1 text-xl font-semibold text-paper-ink/60">{i + 1}.</span>
        <div className="min-w-0">
          <button
            type="button"
            disabled={!draft || !doctor}
            onClick={() => s.set({ focusMedId: m.id, prefill: `Change ${m.brand} dose to ` })}
            className="block w-full text-left disabled:cursor-default"
            aria-label={`${m.brand}. Tap to edit by voice or typing.`}
          >
            <span className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-2xl font-bold tracking-tight">{m.brand}</span>
              {m.generic && <span className="text-base text-paper-ink/60">{m.generic}</span>}
            </span>
            <span className="block text-xl">
              <MedDose med={m} low={low} />
              {m.frequency && <span className="ml-3 text-base text-paper-ink/60">{freqWords(m.frequency, "en")}</span>}
              {m.timing && <span className="ml-3 text-base text-paper-ink/60">{m.timing}</span>}
            </span>
            {bilingual && (
              <span lang="hi" className="deva block text-base">
                {[freqWords(m.frequency, "hi"), m.duration?.replace(/days?/, "दिन").replace(/months?/, "महीने")].filter(Boolean).join(", ")}
              </span>
            )}
          </button>
          {/* The decoded dose pattern. Screen only: the printed slip keeps the text above. */}
          <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 print:hidden">
            <FreqGlyph freq={m.frequency} />
            <DurationStrip duration={m.duration} />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5 print:hidden">
            <SourceChips source={m.source} onPick={(id) => setShownSource(shownSource === `${m.id}:${id}` ? null : `${m.id}:${id}`)} empty="Dictated in review" />
            {m.flags.map((f) => (
              <span key={f} className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${isRed(f) ? "border-danger/50 bg-danger-soft text-danger" : "border-amber-line bg-amber-bg text-amber-ink"}`}>
                <AlertTriangle size={12} strokeWidth={2} />
                {FLAG_TEXT[f]}
              </span>
            ))}
            {!m.flags.length && draft && (
              <span className="inline-flex items-center gap-1 rounded-full border border-ok/40 bg-ok-soft px-2 py-0.5 text-xs font-semibold text-ok">
                <Check size={12} strokeWidth={2.5} /> No open checks
              </span>
            )}
          </div>
          {m.source.map((id) => (shownSource === `${m.id}:${id}` && line(id) ? <SourceLine key={id} line={line(id)!} threshold={s.settings.threshold} /> : null))}
        </div>
      </li>
    );
  };

  return (
    <div className="grid gap-x-10 gap-y-8 lg:grid-cols-[1.25fr_1fr]">
      <div className="min-w-0">
        <article data-theme="day" className="rx-paper relative overflow-hidden rounded-3xl bg-paper p-6 text-paper-ink shadow-[0_40px_90px_-40px_rgba(0,0,0,0.85),0_0_0_1px_rgba(0,0,0,0.04)] md:p-9" aria-label="Prescription">
          <span aria-hidden className="absolute inset-x-0 top-0 h-1.5 bg-[linear-gradient(90deg,oklch(0.52_0.11_200),oklch(0.7_0.16_55))] print:hidden" />
          <header className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-paper-ink pb-4">
            <div>
              <p className="text-2xl font-bold tracking-tight">{CLINIC.name}</p>
              <p className="text-base text-paper-ink/60">{CLINIC.line}</p>
            </div>
            <div className="text-right text-base">
              <p className="font-semibold">{enc.doctor}</p>
              <p className="mono text-paper-ink/60">{fmtDate(enc.date)}</p>
            </div>
          </header>
          <p className="mono mt-4 flex flex-wrap items-baseline gap-x-6 text-base">
            <span className="font-sans text-xl font-semibold">{patient.name}</span>
            <span>
              {patient.age} / {sexWord(patient.sex)}
            </span>
            <span className="text-paper-ink/60">{patient.id}</span>
          </p>
          <p className="mt-2 text-base">
            <span className="mr-2 font-mono text-xs font-semibold tracking-[0.12em] text-paper-ink/55 uppercase">Diagnosis as stated</span>
            {diagnosis.length ? diagnosis.join("; ") : <span className="text-paper-ink/55">Not stated</span>}
          </p>

          <p className="display mt-6 text-6xl leading-none" aria-hidden>
            ℞
          </p>
          {meds.length ? <ol className="border-t border-paper-ink/10">{meds.map(row)}</ol> : <p className="border-y border-paper-ink/10 py-4 text-paper-ink/60">No medicines dictated.</p>}

          <dl className="mt-5 grid gap-y-3 text-lg">
            {!!enc.note?.investigations.length && (
              <div>
                <dt className="font-mono text-xs font-semibold tracking-[0.12em] text-paper-ink/55 uppercase">Investigations</dt>
                <dd className="font-medium">{enc.note.investigations.map((t) => t.test).join(", ")}</dd>
              </div>
            )}
            {!!enc.note?.advice.length && (
              <div>
                <dt className="font-mono text-xs font-semibold tracking-[0.12em] text-paper-ink/55 uppercase">Advice</dt>
                <dd>{enc.note.advice.map((a) => a.text).join(". ")}</dd>
              </div>
            )}
            {enc.note?.followUp && (
              <div>
                <dt className="font-mono text-xs font-semibold tracking-[0.12em] text-paper-ink/55 uppercase">Follow-up</dt>
                <dd className="font-medium">{enc.note.followUp.date ? `On ${enc.note.followUp.date}` : `After ${enc.note.followUp.interval}`}</dd>
              </div>
            )}
          </dl>

          <footer className="mt-10 flex flex-wrap items-end justify-between gap-4 border-t border-paper-ink/15 pt-4 text-base">
            {enc.status === "approved" ? (
              <p className="flex items-center gap-2 rounded-full bg-[oklch(0.47_0.12_155/0.1)] px-3 py-1 font-semibold text-[oklch(0.42_0.12_155)]">
                <Lock size={16} strokeWidth={2} />
                Approved {fmtTime(enc.approvedAt!)} by {enc.approvedBy} · v{enc.version}
              </p>
            ) : enc.status === "revised" ? (
              <p className="font-semibold text-paper-ink/60">Superseded by a newer version · v{enc.version}</p>
            ) : (
              <p className="flex items-center gap-2 rounded-full bg-[oklch(0.93_0.08_85)] px-3 py-1 font-semibold text-[oklch(0.45_0.12_65)]">
                <PenLine size={16} strokeWidth={2} />
                Draft · not approved · v{enc.version}
              </p>
            )}
            <p className="text-right">
              <span className="block h-8 w-48 border-b border-paper-ink" />
              <span className="text-paper-ink/60">{enc.doctor}</span>
            </p>
          </footer>
        </article>

        {enc.note && (
          <details className="panel mt-6 p-5 print:hidden" open={draft}>
            <summary className="flex min-h-12 items-center gap-2 text-xl font-semibold">
              <FileText size={20} strokeWidth={1.75} className="text-accent" />
              Consultation note
              <span className="ml-auto hidden text-sm font-normal text-ink-3 sm:inline">every field shows its source line</span>
            </summary>
            <div className="mt-3">
              <NotePane note={enc.note} onSource={(id) => setShownSource(shownSource === `note:${id}` ? null : `note:${id}`)} />
            </div>
            {shownSource?.startsWith("note:") && line(shownSource.slice(5)) && <SourceLine line={line(shownSource.slice(5))!} threshold={s.settings.threshold} />}
            {!!enc.changeLog?.length && (
              <div className="mt-3 border-t border-line pt-3 text-base">
                <h3 className="label mb-1.5">Changes confirmed in review</h3>
                <ul className="mono space-y-1">
                  {enc.changeLog.map((c) => (
                    <li key={c.at + c.new} className="flex flex-wrap gap-x-2">
                      <span className="text-ink-3">{fmtTime(c.at)}</span>
                      <span className="text-ink-2 line-through">{c.old}</span>→<span className="font-semibold text-accent">{c.new}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </details>
        )}
      </div>

      <aside className="min-w-0 space-y-5 print:hidden" aria-label="Review">
        <div>
          <p className="label mb-1.5">{draft ? "Step 2 of 2 · review" : enc.status === "approved" ? "Locked record" : "Kept for the record"}</p>
          <h1 className="text-3xl font-semibold md:text-4xl">{draft ? "Review prescription" : enc.status === "approved" ? "Approved prescription" : "Earlier version"}</h1>
        </div>

        <section className="panel p-4" aria-label="Grounding report">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <Link2 size={18} strokeWidth={1.75} className="text-accent" />
              Grounding report
            </h2>
            <span className="rounded-full border border-line-2 px-2.5 py-0.5 font-mono text-xs font-semibold text-ink-2">{engineLabel(engine, enc.engine)}</span>
          </div>
          {note ? (
            <div className="mt-3 grid grid-cols-3 gap-2">
              <Stat n={fields} label="fields cited a transcript line" />
              <Stat n={note.unclear.length} label="dropped: no supporting line" tone={note.unclear.length ? "amber" : "ok"} />
              <Stat n={openFlags} label={openFlags === 1 ? "safety check open" : "safety checks open"} tone={redOpen ? "danger" : openFlags ? "amber" : "ok"} />
            </div>
          ) : (
            <p className="mt-2 text-base text-ink-2">This visit was recorded before Cura, so there is no transcript to ground against.</p>
          )}
          <PipelineStrip state={pipe.state} className="mt-3 pb-1" />
        </section>

        {draft && (
          <>
            <section aria-label="Safety checks">
              <h2 className="label mb-2 flex items-center gap-2">
                <ShieldCheck size={14} strokeWidth={2} />
                Needs a decision · {flagged.length}
              </h2>
              {!flagged.length && (
                <p className="flex items-center gap-2 rounded-2xl border border-ok/35 bg-ok-soft px-4 py-3 font-medium text-ok">
                  <Check size={18} strokeWidth={2.5} /> No open checks on any medicine.
                </p>
              )}
              <ul className="space-y-2">
                {flagged.map((m) => {
                  const red = m.flags.some(isRed);
                  return (
                    <li key={m.id} className={`rounded-2xl border p-4 ${red || m.pendingChange ? "border-danger/40 bg-danger-soft" : "border-amber-line bg-amber-bg"}`}>
                      <p className="flex items-start gap-3">
                        <span className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl ${red ? "bg-danger/15 text-danger" : "bg-amber-ink/15 text-amber-ink"}`}>
                          <AlertTriangle size={18} strokeWidth={1.75} />
                        </span>
                        <span className="min-w-0">
                          <span className="font-semibold">{m.brand}</span> <MedDose med={m} />
                          <span className="mt-1 flex flex-wrap gap-1.5">
                            {m.flags.map((f) => (
                              <span key={f} className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${isRed(f) ? "border-danger/50 text-danger" : "border-amber-line text-amber-ink"}`}>
                                {FLAG_TEXT[f]}
                              </span>
                            ))}
                          </span>
                          {m.pendingChange && (
                            <span className="mono mt-1.5 block text-base font-semibold">
                              Dictated later: {m[m.pendingChange.field] ?? "—"} → {m.pendingChange.to}
                            </span>
                          )}
                        </span>
                      </p>
                      {doctor && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button type="button" className={red ? btn.primary : btn.secondary} onClick={() => void resolveFlag(m.id)}>
                            {m.flags.includes("LASA") ? "Answer sound-alike check" : m.pendingChange ? `Read back ${m.pendingChange.to}` : m.flags.includes("MISSING_FREQUENCY") ? "Say the frequency" : "Read back and confirm"}
                          </button>
                          {m.pendingChange && (
                            <button type="button" className={btn.secondary} onClick={() => void keepOriginal(m.id)}>
                              Keep {m[m.pendingChange.field]}
                            </button>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>

            <div>
              <button type="button" className={`${btn.primary} min-h-16 w-full text-xl`} disabled={!doctor || !!block} onClick={() => say("Approve prescription")}>
                {block ? <Lock size={20} strokeWidth={2} /> : <Check size={22} strokeWidth={2.25} />}
                Approve prescription
              </button>
              <p className={`mt-2 text-base ${block ? "text-amber-ink" : "text-ink-2"}`} role="status">
                {!doctor ? "Only a doctor can approve prescriptions." : block ? `${block}.` : "Cura reads back the medicine count and waits for your “Haan”. It never approves on a timeout."}
              </p>
            </div>
            <div className="rounded-2xl border border-dashed border-line-2 p-4 text-base text-ink-2">
              <p className="label mb-2">Say, or tap a medicine</p>
              <div className="flex flex-wrap gap-1.5">
                {["Change dose to 500 mg", "Add Pantop 40 OD", "Remove Dolo", "Add follow-up after seven days"].map((c) => (
                  <span key={c} className="rounded-full border border-line-2 px-3 py-1 text-sm text-ink">
                    “{c}”
                  </span>
                ))}
              </div>
            </div>
          </>
        )}

        {enc.status === "approved" && (
          <>
            <p className="flex items-center gap-3 rounded-2xl border border-ok/35 bg-ok-soft px-4 py-3 font-medium">
              <Lock size={20} strokeWidth={1.75} className="text-ok" />
              This record is locked. A change creates version {enc.version + 1}.
            </p>
            <div className="grid gap-2">
              <button type="button" className={btn.primary} onClick={() => say("Print prescription")}>
                <Printer size={20} strokeWidth={1.75} />
                Print prescription
              </button>
              <button type="button" className={btn.secondary} onClick={() => say("Read in Hindi")}>
                <Languages size={18} strokeWidth={1.75} />
                Read patient instructions in Hindi
              </button>
              <label className="flex min-h-12 items-center gap-3 rounded-2xl border border-line px-4">
                <input type="checkbox" className="size-5 accent-[var(--accent)]" checked={bilingual} onChange={(e) => setBilingual(e.target.checked)} />
                Print instructions in Hindi as well
              </label>
              {doctor && (
                <button type="button" className={btn.secondary} onClick={() => say("Revise prescription")}>
                  Revise (creates v{enc.version + 1})
                </button>
              )}
            </div>
          </>
        )}
        {enc.status === "revised" && <p className="rounded-2xl border border-line-2 px-4 py-3 text-ink-2">This version was replaced. It is kept unchanged for the record.</p>}
      </aside>
    </div>
  );
}
