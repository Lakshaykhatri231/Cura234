"use client";
// Patient history: who this is, the answer to a spoken question, trend charts and a
// timeline of visits and reports. Hindi records are shown in Devanagari.
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { FileText, Lock, Stethoscope } from "lucide-react";
import { db } from "@/lib/db/dexie";
import { METRICS, seriesFor } from "@/lib/history/trends";
import { useSession } from "@/voice/session";
import { handleUtterance } from "@/voice/engine";
import { can } from "@/lib/safety/policy";
import { TrendChart } from "@/components/TrendChart";
import { MedDose } from "@/components/NotePane";
import { fmtDate, fmtNumber, sexWord } from "@/lib/text";
import { formatReading } from "@/lib/vitals/parse";
import { btn } from "@/components/ui";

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

  if (data === undefined) return <p className="text-ink-2">Loading record…</p>;
  if (data === null) return <p>No patient with ID {patientId}. <Link className="text-accent underline" href="/">Back to today’s patients</Link></p>;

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
    <div className="grid gap-x-10 gap-y-6 xl:grid-cols-[1.35fr_1fr]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold">{patient.name}</h1>
            <p className="mono text-ink-2">
              {patient.age} {sexWord(patient.sex)} · {patient.id}
              {patient.bed ? ` · ${patient.ward}, Bed ${patient.bed}` : ""}
            </p>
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
        <dl className="mt-4 grid gap-x-8 gap-y-2 border-y border-line py-3 sm:grid-cols-3">
          <div>
            <dt className="label">Conditions on record</dt>
            <dd>{patient.conditions.join(", ") || "None recorded"}</dd>
          </div>
          <div>
            <dt className="label">Current medicines</dt>
            <dd className="mono text-base">{patient.currentMeds.join(", ") || "None recorded"}</dd>
          </div>
          <div>
            <dt className="label">Allergies</dt>
            <dd>{patient.allergies.join(", ") || "None recorded"}</dd>
          </div>
        </dl>
        {patient.langPref === "ta" && <p className="mt-2 text-base text-ink-2">Prefers Tamil. Tamil is coming soon, so Cura replies in English for now.</p>}

        {answer && (
          <section className="rise mt-6" aria-live="polite">
            <p className="label">You asked · “{answer.question}”</p>
            <p className="mt-1 text-2xl font-semibold">{answer.text}</p>
            {answer.sources.length > 0 && (
              <details className="mt-2 text-base text-ink-2">
                <summary className="min-h-10 font-medium text-ink">Sources ({answer.sources.length})</summary>
                <ul className="mt-1">
                  {answer.sources.map((src) => (
                    <li key={src}>{src}</li>
                  ))}
                </ul>
              </details>
            )}
          </section>
        )}

        {shown && points && (
          <section className="mt-6">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="mr-2 text-xl font-semibold">
                {shown.m.label} <span className="mono text-base font-normal text-ink-2">{shown.m.unit}</span>
              </h2>
              {available.map(({ m }) => (
                <button key={m.key} type="button" aria-pressed={shown.m.key === m.key} onClick={() => setPicked(m.key)} className={`min-h-12 rounded-md border px-3 text-base font-medium md:min-h-10 ${shown.m.key === m.key ? "border-accent bg-accent-soft text-accent" : "border-line text-ink-2 hover:text-ink"}`}>
                  {m.label}
                </button>
              ))}
            </div>
            <TrendChart points={points} names={shown.m.key === "bp" ? ["Systolic", "Diastolic"] : [shown.m.label]} unit={shown.m.unit} target={shown.m.target} />
            <p className="text-base text-ink-2">Each dot is a recorded value. Hover or tap a dot for its source.</p>
          </section>
        )}
        {!available.length && <p className="mt-6 text-ink-2">No repeated measurements on record to chart.</p>}
      </div>

      <section className="min-w-0" aria-label="Timeline">
        <h2 className="mb-2 text-xl font-semibold">Timeline · newest first</h2>
        <ol className="border-t border-line">
          {timeline.map((item) =>
            item.kind === "report" ? (
              <li key={item.r.id} className="grid grid-cols-[7.5rem_1fr] gap-x-3 border-b border-line py-3">
                <span className="mono text-base text-ink-2">{fmtDate(item.date)}</span>
                <div>
                  <p className="flex items-center gap-2 font-semibold">
                    <FileText size={18} strokeWidth={1.75} className="text-ink-2" />
                    {item.r.type} <span className="mono text-sm font-normal text-ink-2">{item.r.id}</span>
                  </p>
                  <p className="mono text-base">{item.r.values.map((v) => `${v.name} ${fmtNumber(v.value)} ${v.unit}`).join(" · ") || item.r.summary}</p>
                </div>
              </li>
            ) : (
              <li key={item.e.id} className="grid grid-cols-[7.5rem_1fr] gap-x-3 border-b border-line py-3">
                <span className="mono text-base text-ink-2">{fmtDate(item.date)}</span>
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-semibold">
                    <Stethoscope size={18} strokeWidth={1.75} className="text-ink-2" />
                    {item.e.status === "draft" ? "Visit · draft, not approved" : "Visit"} · {item.e.doctor}
                    <span className="rounded border border-line px-1.5 text-sm font-medium text-ink-2">{item.e.language === "hi" ? "HI" : item.e.language === "mixed" ? "EN/HI" : "EN"}</span>
                    {item.e.status === "approved" && <Lock size={15} strokeWidth={1.75} className="text-ink-2" aria-label="Approved, read-only" />}
                    {item.e.note && (
                      <Link href={`/review/${item.e.id}`} className="text-base font-medium text-accent underline underline-offset-4">
                        Open
                      </Link>
                    )}
                  </p>
                  {item.e.noteText_hi && s.settings.script === "deva" ? (
                    <p lang="hi" className="deva">{item.e.noteText_hi}</p>
                  ) : (
                    <p>{item.e.noteText_hi ? `${item.e.diagnosisAsStated.join("; ")} (Hindi note, English summary)` : item.e.chiefComplaint.join("; ")}</p>
                  )}
                  {!item.e.noteText_hi && item.e.diagnosisAsStated.length > 0 && <p className="text-base text-ink-2">Diagnosis as stated: {item.e.diagnosisAsStated.join("; ")}</p>}
                  <p className="mono text-base">{item.e.vitals.map((v) => `${v.kind} ${formatReading(v)}`).join(" · ")}</p>
                  {item.e.medications.length > 0 && (
                    <p className="text-base">
                      {item.e.medications.map((m, i) => (
                        <span key={m.id}>
                          {i > 0 && " · "}
                          <span className="font-semibold">{m.brand}</span> <MedDose med={m} />
                        </span>
                      ))}
                    </p>
                  )}
                </div>
              </li>
            ),
          )}
        </ol>
        <button type="button" className={`${btn.quiet} mt-2`} onClick={() => s.setSettings({ script: s.settings.script === "deva" ? "roman" : "deva" })}>
          {s.settings.script === "deva" ? "Show Hindi notes as English summary" : "Show Hindi notes in Devanagari"}
        </button>
      </section>
    </div>
  );
}
