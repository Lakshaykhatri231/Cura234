"use client";
// Patient history: who this is, the answer to a spoken question, trend charts and a
// timeline of visits and reports. Hindi records are shown in Devanagari.
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { AlertTriangle, ArrowUpRight, FileText, Lock, MessageSquareQuote, Pill, Stethoscope } from "lucide-react";
import { db } from "@/lib/db/dexie";
import { METRICS, seriesFor } from "@/lib/history/trends";
import { useSession } from "@/voice/session";
import { handleUtterance } from "@/voice/engine";
import { can } from "@/lib/safety/policy";
import { TrendChart } from "@/components/TrendChart";
import { MedDose } from "@/components/NotePane";
import { fmtDate, fmtNumber, sexWord } from "@/lib/text";
import { formatReading } from "@/lib/vitals/parse";
import { Avatar, btn } from "@/components/ui";

export default function PatientHistory() {
  const { patientId } = useParams<{ patientId: string }>();
  const s = useSession();
  const [picked, setPicked] = useState<string | null>(null);
  const data = useLiveQuery(async () => {
    const [patient, encounters, reports, vitals] = await Promise.all([
      db.patients.get(patientId),
      db.encounters.where("patientId").equals(patientId).toArray(),
      db.reports.where("patientId").equals(patientId).toArray(),
      db.vitals.where("patientId").equals(patientId).toArray(),
    ]);
    return patient ? { patient, encounters, reports, vitals } : null;
  }, [patientId]);

  // The record on screen is the patient that voice commands act on.
  const found = !!data;
  useEffect(() => {
    if (found && useSession.getState().patientId !== patientId) useSession.setState({ patientId, answer: null });
  }, [found, patientId]);

  if (data === undefined) return <p className="label">Loading record…</p>;
  if (data === null)
    return (
      <p>
        No patient with ID {patientId}.{" "}
        <Link className="text-accent underline" href="/">
          Back to today’s patients
        </Link>
      </p>
    );

  const { patient } = data;
  const answer = s.answer?.patientId === patient.id ? s.answer : null;
  const available = METRICS.map((m) => ({ m, pts: seriesFor(m, data) })).filter((x) => x.pts.length > 1);
  const answerMetric = answer?.found && answer.points ? available.find((x) => x.m.label === answer.metric) : undefined;
  const shown = (picked ? available.find((x) => x.m.key === picked) : undefined) ?? answerMetric ?? available[0];
  const points = shown && answer?.points && answerMetric === shown && !picked ? answer.points : shown?.pts;
  const draft = data.encounters.find((e) => e.status === "draft" && e.note);

  const timeline = [
    ...data.encounters.map((e) => ({ kind: "visit" as const, date: e.date, e })),
    ...data.reports.map((r) => ({ kind: "report" as const, date: r.date, r })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="grid gap-x-8 gap-y-8 xl:grid-cols-[1.35fr_1fr]">
      <div className="min-w-0 space-y-6">
        <section className="panel p-5 md:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-center gap-4">
              <Avatar name={patient.name} size={64} />
              <div className="min-w-0">
                <p className="label mb-1">Patient record</p>
                <h1 className="text-3xl font-semibold md:text-4xl">{patient.name}</h1>
                <p className="mono mt-0.5 text-ink-2">
                  {patient.age} {sexWord(patient.sex)} · {patient.id}
                  {patient.bed ? ` · ${patient.ward}, Bed ${patient.bed}` : ""}
                </p>
              </div>
            </div>
            {can(s.user?.role, "consult") && (
              <div className="flex flex-wrap gap-2">
                {draft && (
                  <Link href={`/review/${draft.id}`} className={btn.secondary}>
                    Review draft notes
                  </Link>
                )}
                <button type="button" className={btn.primary} onClick={() => void handleUtterance({ text: "Start consultation", method: "touch" })}>
                  <Stethoscope size={20} strokeWidth={1.75} />
                  Start consultation
                </button>
              </div>
            )}
          </div>
          <dl className="mt-5 grid gap-x-6 gap-y-4 border-t border-line pt-4 sm:grid-cols-3">
            <div>
              <dt className="label mb-1.5">Conditions on record</dt>
              <dd className="flex flex-wrap gap-1.5">
                {patient.conditions.length ? (
                  patient.conditions.map((c) => (
                    <span key={c} className="rounded-full border border-accent-line bg-accent-soft px-2.5 py-0.5 text-sm font-medium">
                      {c}
                    </span>
                  ))
                ) : (
                  <span className="text-ink-3">None recorded</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="label mb-1.5">Current medicines</dt>
              <dd className="flex flex-wrap gap-1.5">
                {patient.currentMeds.length ? (
                  patient.currentMeds.map((m) => (
                    <span key={m} className="inline-flex items-center gap-1 rounded-md border border-line-2 px-2 py-0.5 font-mono text-sm">
                      <Pill size={12} strokeWidth={2} className="text-ink-3" />
                      {m}
                    </span>
                  ))
                ) : (
                  <span className="text-ink-3">None recorded</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="label mb-1.5">Allergies</dt>
              <dd className="flex flex-wrap gap-1.5">
                {patient.allergies.length ? (
                  patient.allergies.map((a) => (
                    <span key={a} className="inline-flex items-center gap-1 rounded-full border border-danger/50 bg-danger-soft px-2.5 py-0.5 text-sm font-semibold text-danger">
                      <AlertTriangle size={12} strokeWidth={2} />
                      {a}
                    </span>
                  ))
                ) : (
                  <span className="text-ink-3">None recorded</span>
                )}
              </dd>
            </div>
          </dl>
          {patient.langPref === "ta" && <p className="mt-3 text-base text-ink-2">Prefers Tamil. Tamil is coming soon, so Cura replies in English for now.</p>}
        </section>

        {answer && (
          <section className="rise panel lit relative overflow-hidden p-5 md:p-6" aria-live="polite">
            <span aria-hidden className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,var(--accent),transparent)]" />
            <p className="label flex items-center gap-2">
              <MessageSquareQuote size={14} strokeWidth={2} className="text-accent" />
              You asked · “{answer.question}”
            </p>
            <p className={`mt-2 text-2xl leading-snug font-semibold md:text-3xl ${answer.found ? "" : "text-ink-2"}`}>{answer.text}</p>
            {answer.sources.length > 0 && (
              <div className="mt-4 border-t border-line pt-3">
                <p className="label mb-2">Sources · {answer.sources.length}</p>
                <ul className="flex flex-wrap gap-1.5">
                  {answer.sources.map((src) => (
                    <li key={src} className="inline-flex items-center gap-1.5 rounded-full border border-line-2 bg-bg-2/60 px-2.5 py-0.5 text-sm text-ink-2">
                      <FileText size={12} strokeWidth={2} className="text-accent" />
                      {src}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {shown && points && (
          <section className="panel p-5 md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-semibold">
                {shown.m.label} <span className="mono text-base font-normal text-ink-3">{shown.m.unit}</span>
              </h2>
              <div className="flex max-w-full gap-0.5 overflow-x-auto rounded-full border border-line bg-bg-2/60 p-1" role="group" aria-label="Choose a measurement">
                {available.map(({ m }) => (
                  <button key={m.key} type="button" aria-pressed={shown.m.key === m.key} onClick={() => setPicked(m.key)} className={`min-h-10 shrink-0 rounded-full px-3.5 text-sm font-medium transition-colors ${shown.m.key === m.key ? "bg-surface-3 text-ink shadow-[inset_0_0_0_1px_var(--line-2)]" : "text-ink-2 hover:text-ink"}`}>
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-4">
              <TrendChart points={points} names={shown.m.key === "bp" ? ["Systolic", "Diastolic"] : [shown.m.label]} unit={shown.m.unit} target={shown.m.target} />
            </div>
            <p className="mt-1 text-sm text-ink-3">Each dot is a recorded value. Hover or tap a dot for its source.</p>
          </section>
        )}
        {!available.length && <p className="rounded-2xl border border-dashed border-line-2 p-5 text-ink-2">No repeated measurements on record to chart.</p>}
      </div>

      <section className="min-w-0" aria-label="Timeline">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="label mb-1">{timeline.length} entries</p>
            <h2 className="text-xl font-semibold">Timeline · newest first</h2>
          </div>
          <button type="button" className={`${btn.quiet} text-sm`} onClick={() => s.setSettings({ script: s.settings.script === "deva" ? "roman" : "deva" })}>
            {s.settings.script === "deva" ? "Show Hindi notes as English summary" : "Show Hindi notes in Devanagari"}
          </button>
        </div>
        <ol className="relative space-y-3 before:absolute before:top-2 before:bottom-2 before:left-[19px] before:w-px before:bg-line-2">
          {timeline.map((item) =>
            item.kind === "report" ? (
              <li key={item.r.id} className="relative grid grid-cols-[40px_1fr] gap-x-3">
                <span className="relative z-10 flex size-10 items-center justify-center rounded-full border border-saffron/45 bg-surface text-saffron">
                  <FileText size={17} strokeWidth={1.75} />
                </span>
                <div className="min-w-0 rounded-2xl border border-line bg-surface/70 p-3.5">
                  <p className="flex flex-wrap items-baseline gap-x-2 font-semibold">
                    {item.r.type}
                    <span className="mono text-xs font-normal text-ink-3">{item.r.id}</span>
                    <span className="mono ml-auto text-sm font-normal text-ink-3">{fmtDate(item.date)}</span>
                  </p>
                  {item.r.values.length ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {item.r.values.map((v) => (
                        <span key={v.name} className="rounded-lg border border-line-2 bg-bg-2/60 px-2 py-0.5 font-mono text-sm">
                          <span className="text-ink-3">{v.name}</span> <span className="font-semibold">{fmtNumber(v.value)}</span> <span className="text-ink-3">{v.unit}</span>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1 text-base text-ink-2">{item.r.summary}</p>
                  )}
                </div>
              </li>
            ) : (
              <li key={item.e.id} className="relative grid grid-cols-[40px_1fr] gap-x-3">
                <span className={`relative z-10 flex size-10 items-center justify-center rounded-full border bg-surface ${item.e.status === "draft" ? "border-amber-line text-amber-ink" : "border-accent-line text-accent"}`}>
                  <Stethoscope size={17} strokeWidth={1.75} />
                </span>
                <div className="min-w-0 rounded-2xl border border-line bg-surface/70 p-3.5">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold">
                    {item.e.status === "draft" ? "Visit · draft, not approved" : "Visit"}
                    <span className="font-normal text-ink-2">· {item.e.doctor}</span>
                    <span className="rounded-md border border-line-2 px-1.5 font-mono text-[0.65rem] font-semibold text-ink-2">{item.e.language === "hi" ? "HI" : item.e.language === "mixed" ? "EN/HI" : "EN"}</span>
                    {item.e.status === "approved" && <Lock size={14} strokeWidth={1.75} className="text-ok" aria-label="Approved, read-only" />}
                    <span className="mono ml-auto text-sm font-normal text-ink-3">{fmtDate(item.date)}</span>
                  </p>
                  {item.e.noteText_hi && s.settings.script === "deva" ? (
                    <p lang="hi" className="deva mt-1">
                      {item.e.noteText_hi}
                    </p>
                  ) : (
                    <p className="mt-1">{item.e.noteText_hi ? `${item.e.diagnosisAsStated.join("; ")} (Hindi note, English summary)` : item.e.chiefComplaint.join("; ")}</p>
                  )}
                  {!item.e.noteText_hi && item.e.diagnosisAsStated.length > 0 && <p className="text-base text-ink-2">Diagnosis as stated: {item.e.diagnosisAsStated.join("; ")}</p>}
                  {item.e.vitals.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {item.e.vitals.map((v) => (
                        <span key={v.kind} className="rounded-lg border border-line-2 bg-bg-2/60 px-2 py-0.5 font-mono text-sm">
                          <span className="text-ink-3">{v.kind}</span> <span className="font-semibold">{formatReading(v)}</span>
                        </span>
                      ))}
                    </div>
                  )}
                  {item.e.medications.length > 0 && (
                    <p className="mt-2 text-base">
                      {item.e.medications.map((m, i) => (
                        <span key={m.id}>
                          {i > 0 && <span className="text-ink-3"> · </span>}
                          <span className="font-semibold">{m.brand}</span> <MedDose med={m} />
                        </span>
                      ))}
                    </p>
                  )}
                  {item.e.note && (
                    <Link href={`/review/${item.e.id}`} className="mt-2 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-accent hover:underline">
                      Open note and prescription
                      <ArrowUpRight size={15} strokeWidth={2} />
                    </Link>
                  )}
                </div>
              </li>
            ),
          )}
        </ol>
      </section>
    </div>
  );
}
