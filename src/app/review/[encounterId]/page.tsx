"use client";
// Prescription review and approval. The prescription on the left reads like a real OPD
// slip; the rail on the right holds what still needs a decision. Approve stays disabled,
// with the reason, until every red safety check is resolved.
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { AlertTriangle, Check, Lock, Printer } from "lucide-react";
import type { Medication, TranscriptLine } from "@/types";
import { db } from "@/lib/db/dexie";
import { useSession } from "@/voice/session";
import { handleUtterance, keepOriginal, resolveFlag } from "@/voice/engine";
import { FLAG_TEXT, approvalBlock, can, isRed } from "@/lib/safety/policy";
import { CLINIC } from "@/data/seed";
import { NotePane, MedDose } from "@/components/NotePane";
import { Words } from "@/components/TranscriptTape";
import { SourceChips, btn } from "@/components/ui";
import { freqWords } from "@/lib/i18n/replies";
import { fmtDate, fmtTime, sexWord } from "@/lib/text";

function SourceLine({ line, threshold }: { line: TranscriptLine; threshold: number }) {
  return (
    <p className="rise mt-1 border border-line bg-surface-2 px-2 py-1 text-base print:hidden">
      <span className="label mr-2">
        {line.id} · {line.speaker}
      </span>
      <Words line={line} threshold={threshold} />
    </p>
  );
}

export default function Review() {
  const { encounterId } = useParams<{ encounterId: string }>();
  const s = useSession();
  const enc = useLiveQuery(() => db.encounters.get(encounterId), [encounterId]);
  const patient = useLiveQuery(() => (enc ? db.patients.get(enc.patientId) : undefined), [enc?.patientId]);
  const [shownSource, setShownSource] = useState<string | null>(null);
  const [bilingual, setBilingual] = useState(false);

  // Voice edits act on the encounter on screen.
  useEffect(() => {
    if (enc && (s.encounterId !== enc.id || s.patientId !== enc.patientId)) s.set({ encounterId: enc.id, patientId: enc.patientId });
  }, [enc, s]);

  if (enc === undefined) return <p className="text-ink-2">Loading prescription…</p>;
  if (!enc || !patient) return <p>No encounter {encounterId}. <Link className="text-accent underline" href="/">Back to today’s patients</Link></p>;

  const say = (text: string) => void handleUtterance({ text, method: "touch" });
  const draft = enc.status === "draft";
  const doctor = can(s.user?.role, "approve_rx");
  const meds = enc.medications;
  const block = approvalBlock(meds);
  const flagged = meds.filter((m) => m.flags.length || m.pendingChange);
  const line = (id: string) => enc.lines?.find((l) => l.id === id);
  const diagnosis = enc.note?.diagnosisAsStated.map((d) => d.text) ?? enc.diagnosisAsStated;

  const row = (m: Medication, i: number) => {
    const focused = s.focusMedId === m.id && draft;
    const low = m.flags.includes("LOW_CONFIDENCE");
    return (
      <li key={m.id} className={`grid grid-cols-[2rem_1fr] gap-x-2 border-b border-line py-3 ${focused ? "bg-accent-soft" : ""}`}>
        <span className="mono pt-0.5 text-xl font-semibold">{i + 1}.</span>
        <div className="min-w-0">
          <button
            type="button"
            disabled={!draft || !doctor}
            onClick={() => s.set({ focusMedId: m.id, prefill: `Change ${m.brand} dose to ` })}
            className="block w-full text-left disabled:cursor-default"
            aria-label={`${m.brand}. Tap to edit by voice or typing.`}
          >
            <span className="text-2xl font-bold">{m.brand}</span>
            {m.generic && <span className="ml-2 text-base text-ink-2">{m.generic}</span>}
            <span className="block text-xl">
              <MedDose med={m} low={low} />
              {m.frequency && <span className="ml-3 text-base text-ink-2">{freqWords(m.frequency, "en")}</span>}
              {m.timing && <span className="ml-3 text-base text-ink-2">{m.timing}</span>}
            </span>
            {bilingual && (
              <span lang="hi" className="deva block text-base">
                {[freqWords(m.frequency, "hi"), m.duration?.replace(/days?/, "दिन").replace(/months?/, "महीने")].filter(Boolean).join(", ")}
              </span>
            )}
          </button>
          <div className="mt-1 flex flex-wrap items-center gap-2 print:hidden">
            <SourceChips source={m.source} onPick={(id) => setShownSource(shownSource === `${m.id}:${id}` ? null : `${m.id}:${id}`)} empty="Dictated in review" />
            {m.flags.map((f) => (
              <span key={f} className={`inline-flex items-center gap-1 rounded border px-1.5 text-sm font-semibold ${isRed(f) ? "border-danger text-danger" : "border-amber-ink text-amber-ink"}`}>
                <AlertTriangle size={14} strokeWidth={1.75} />
                {FLAG_TEXT[f]}
              </span>
            ))}
            {!m.flags.length && draft && (
              <span className="inline-flex items-center gap-1 text-sm font-semibold text-ok">
                <Check size={14} strokeWidth={2.25} /> No open checks
              </span>
            )}
          </div>
          {m.source.map((id) => (shownSource === `${m.id}:${id}` && line(id) ? <SourceLine key={id} line={line(id)!} threshold={s.settings.threshold} /> : null))}
        </div>
      </li>
    );
  };

  return (
    <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[1.25fr_1fr]">
      <div className="min-w-0">
        <article className="rx-paper border border-line bg-surface p-6 md:p-8" aria-label="Prescription">
          <header className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-ink pb-3">
            <div>
              <p className="text-2xl font-bold">{CLINIC.name}</p>
              <p className="text-base text-ink-2">{CLINIC.line}</p>
            </div>
            <div className="text-right text-base">
              <p className="font-semibold">{enc.doctor}</p>
              <p className="mono text-ink-2">{fmtDate(enc.date)}</p>
            </div>
          </header>
          <p className="mono mt-3 flex flex-wrap gap-x-6 text-base">
            <span className="font-sans text-xl font-semibold">{patient.name}</span>
            <span>
              {patient.age} / {sexWord(patient.sex)}
            </span>
            <span>{patient.id}</span>
          </p>
          <p className="mt-1 text-base">
            <span className="label mr-2">Diagnosis as stated</span>
            {diagnosis.length ? diagnosis.join("; ") : <span className="text-ink-2">Not stated</span>}
          </p>

          <p className="mt-5 text-4xl leading-none font-bold" aria-hidden>
            ℞
          </p>
          {meds.length ? <ol className="border-t border-line">{meds.map(row)}</ol> : <p className="border-y border-line py-4 text-ink-2">No medicines dictated.</p>}

          <dl className="mt-4 grid gap-y-2 text-lg">
            {!!enc.note?.investigations.length && (
              <div>
                <dt className="label">Investigations</dt>
                <dd className="font-medium">{enc.note.investigations.map((t) => t.test).join(", ")}</dd>
              </div>
            )}
            {!!enc.note?.advice.length && (
              <div>
                <dt className="label">Advice</dt>
                <dd>{enc.note.advice.map((a) => a.text).join(". ")}</dd>
              </div>
            )}
            {enc.note?.followUp && (
              <div>
                <dt className="label">Follow-up</dt>
                <dd className="font-medium">{enc.note.followUp.date ? `On ${enc.note.followUp.date}` : `After ${enc.note.followUp.interval}`}</dd>
              </div>
            )}
          </dl>

          <footer className="mt-8 flex items-end justify-between gap-4 border-t border-line pt-3 text-base">
            {enc.status === "approved" ? (
              <p className="flex items-center gap-2 font-semibold text-ok">
                <Lock size={18} strokeWidth={1.75} />
                Approved {fmtTime(enc.approvedAt!)} by {enc.approvedBy} · v{enc.version}
              </p>
            ) : enc.status === "revised" ? (
              <p className="font-semibold text-ink-2">Superseded by a newer version · v{enc.version}</p>
            ) : (
              <p className="font-semibold text-amber-ink">Draft · not approved · v{enc.version}</p>
            )}
            <p className="text-right">
              <span className="block h-8 w-48 border-b border-ink" />
              <span className="text-ink-2">{enc.doctor}</span>
            </p>
          </footer>
        </article>

        {enc.note && (
          <details className="mt-6 print:hidden" open={draft}>
            <summary className="min-h-12 text-xl font-semibold">Consultation note · every field shows its source lines</summary>
            <NotePane note={enc.note} onSource={(id) => setShownSource(shownSource === `note:${id}` ? null : `note:${id}`)} />
            {shownSource?.startsWith("note:") && line(shownSource.slice(5)) && <SourceLine line={line(shownSource.slice(5))!} threshold={s.settings.threshold} />}
            {!!enc.changeLog?.length && (
              <div className="border-t border-line py-2.5 text-base">
                <h3 className="label">Changes confirmed in review</h3>
                <ul className="mono">
                  {enc.changeLog.map((c) => (
                    <li key={c.at + c.new}>
                      {fmtTime(c.at)} · was {c.old} → {c.new}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="text-base text-ink-2">Structured by: {enc.engine === "llm" ? "LLM, then checked against the transcript" : "simulated rule parser"}.</p>
          </details>
        )}
      </div>

      <aside className="min-w-0 print:hidden" aria-label="Review">
        <h1 className="text-3xl font-semibold">{draft ? "Review prescription" : enc.status === "approved" ? "Approved prescription" : "Earlier version"}</h1>

        {draft && (
          <>
            <h2 className="label mt-5 mb-1">Needs a decision · {flagged.length}</h2>
            {!flagged.length && <p className="border-y border-line py-3 text-ink-2">No open checks on any medicine.</p>}
            <ul className="border-t border-line">
              {flagged.map((m) => {
                const red = m.flags.some(isRed);
                return (
                  <li key={m.id} className="border-b border-line py-3">
                    <p className="flex items-start gap-2">
                      <AlertTriangle size={20} strokeWidth={1.75} className={`mt-1 shrink-0 ${red ? "text-danger" : "text-amber-ink"}`} />
                      <span>
                        <span className="font-semibold">{m.brand}</span> <MedDose med={m} />
                        <span className="block text-base">{m.flags.map((f) => FLAG_TEXT[f]).join(" · ")}</span>
                        {m.pendingChange && (
                          <span className="mono block text-base font-semibold">
                            Dictated later: {m[m.pendingChange.field] ?? "—"} → {m.pendingChange.to}
                          </span>
                        )}
                      </span>
                    </p>
                    {doctor && (
                      <div className="mt-2 flex flex-wrap gap-2">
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

            <button type="button" className={`${btn.primary} mt-5 w-full min-h-14 text-xl`} disabled={!doctor || !!block} onClick={() => say("Approve prescription")}>
              Approve prescription
            </button>
            <p className="mt-2 text-base text-ink-2" role="status">
              {!doctor ? "Only a doctor can approve prescriptions." : block ? `${block}.` : "Cura reads back the medicine count and waits for your “Haan”. It never approves on a timeout."}
            </p>
            <p className="mt-4 text-base text-ink-2">Say “Change dose to 500 mg”, “Add Pantop 40 OD”, “Remove Dolo” or “Add follow-up after seven days”. Tap a medicine to edit it.</p>
          </>
        )}

        {enc.status === "approved" && (
          <>
            <p className="mt-3 flex items-center gap-2 border-y border-line py-3 font-medium">
              <Lock size={20} strokeWidth={1.75} />
              This record is locked. A change creates version {enc.version + 1}.
            </p>
            <div className="mt-4 grid gap-2">
              <button type="button" className={btn.primary} onClick={() => say("Print prescription")}>
                <Printer size={20} strokeWidth={1.75} />
                Print prescription
              </button>
              <button type="button" className={btn.secondary} onClick={() => say("Read in Hindi")}>
                Read patient instructions in Hindi
              </button>
              <label className="flex min-h-12 items-center gap-3">
                <input type="checkbox" className="size-6 accent-[var(--accent)]" checked={bilingual} onChange={(e) => setBilingual(e.target.checked)} />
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
        {enc.status === "revised" && <p className="mt-3 border-y border-line py-3 text-ink-2">This version was replaced. It is kept unchanged for the record.</p>}
      </aside>
    </div>
  );
}
