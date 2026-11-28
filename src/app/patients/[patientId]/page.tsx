"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { TrendChart } from "@/components/TrendChart";
import { db, ensureSeeded } from "@/lib/db/dexie";
import { answerTrend, METRIC_LABELS, type Metric } from "@/lib/history/trends";
import { formatDate } from "@/lib/text";
import { loadPatient } from "@/voice/engine";

const METRICS = Object.keys(METRIC_LABELS) as Metric[];

function History() {
  const { patientId } = useParams<{ patientId: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const metricParam = params.get("metric") as Metric | null;
  const metric: Metric = metricParam && METRICS.includes(metricParam) ? metricParam : "bp";
  const months = Math.min(60, Math.max(1, Number(params.get("months")) || 6));

  useEffect(() => {
    void ensureSeeded().then(() => loadPatient(patientId));
  }, [patientId]);

  const patient = useLiveQuery(async () => (await db.patients.get(patientId)) ?? null, [patientId]);
  const vitals = useLiveQuery(() => db.vitals.where("patientId").equals(patientId).toArray(), [patientId]);
  const labs = useLiveQuery(() => db.labs.where("patientId").equals(patientId).toArray(), [patientId]);
  const encounters = useLiveQuery(async () => (await db.encounters.where("patientId").equals(patientId).sortBy("date")).reverse(), [patientId]);

  if (patient === undefined || !vitals || !labs) return <p className="text-muted">Opening the records.</p>;
  if (patient === null) {
    return (
      <p>
        No patient with reg. no. {patientId}. <Link href="/" className="text-ink underline">Back to today&rsquo;s list</Link>
      </p>
    );
  }

  const answer = answerTrend({ metric, months }, vitals, labs);
  // Only offer metrics this patient has data for.
  const available = METRICS.filter((m) => answerTrend({ metric: m, months: 60 }, vitals, labs).found);
  const pick = (m: Metric, mo = months) => router.replace(`/patients/${patientId}?metric=${m}&months=${mo}`);

  return (
    <div>
      <h1 className="display text-4xl font-bold">{patient.name}</h1>
      <p className="text-muted">
        {patient.age} years, {patient.sex === "M" ? "male" : "female"}, reg. no. {patient.id}. {patient.conditions.join("; ")}
      </p>

      <section aria-label="Trend" className="sheet mt-5 px-5 py-5 sm:px-8">
        <div className="flex flex-wrap items-center gap-2">
          {available.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={m === metric}
              onClick={() => pick(m)}
              className={`rounded border px-3 py-1.5 text-sm font-medium ${m === metric ? "border-graphite bg-graphite text-white" : "border-rule bg-sheet hover:bg-ink-soft"}`}
            >
              {METRIC_LABELS[m]}
            </button>
          ))}
          <span className="ml-auto flex items-center gap-2 text-sm">
            <label htmlFor="months" className="text-muted">
              Period
            </label>
            <select id="months" value={months} onChange={(e) => pick(metric, Number(e.target.value))} className="rounded border border-rule bg-sheet px-2 py-1.5">
              {[3, 6, 12].map((m) => (
                <option key={m} value={m}>
                  Last {m} months
                </option>
              ))}
              {![3, 6, 12].includes(months) && <option value={months}>Last {months} months</option>}
            </select>
          </span>
        </div>

        <p className="display mt-4 max-w-[60ch] text-2xl font-semibold text-ink" data-testid="trend-answer">
          {answer.text.replace(" Chart on screen.", "")}
        </p>

        {answer.found ? (
          <>
            {answer.points.length > 1 && (
              <div className="mt-3">
                <TrendChart answer={answer} />
                {metric === "bp" && <p className="text-sm text-muted">Solid line: systolic. Dashed line: diastolic.</p>}
              </div>
            )}
            <table className="mt-4 w-full border-collapse text-left">
              <caption className="pb-1 text-left text-sm text-muted">Every reading used, with its source</caption>
              <thead>
                <tr className="border-b-2 border-graphite text-sm text-muted">
                  <th className="py-1.5 font-medium">Date</th>
                  <th className="py-1.5 font-medium">
                    {METRIC_LABELS[metric]} {answer.unit && `(${answer.unit})`}
                  </th>
                  <th className="py-1.5 font-medium">Source</th>
                </tr>
              </thead>
              <tbody>
                {answer.points.map((p) => (
                  <tr key={p.date + p.label} className="border-b border-rule">
                    <td className="py-1.5 tabular-nums">{formatDate(p.date)}</td>
                    <td className="py-1.5 font-semibold tabular-nums">{p.label}</td>
                    <td className="py-1.5 text-muted">{p.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : (
          <p className="mt-2 text-muted">
            No {METRIC_LABELS[metric]} readings in the last {months} months. Cura answers only from saved records and does not estimate.
          </p>
        )}
      </section>

      <section aria-label="Visits" className="mt-6">
        <h2 className="display text-2xl font-bold">Visits</h2>
        <ol className="mt-2 border-l-2 border-rule">
          {(encounters ?? []).map((e) => (
            <li key={e.id} className="relative mb-3 pl-5">
              <span aria-hidden="true" className={`absolute -left-[7px] top-2 h-3 w-3 rounded-full ${e.status === "approved" ? "bg-register" : "bg-amber"}`} />
              <div className="text-sm text-muted">
                {formatDate(e.date)}, {e.doctor}
                {e.status !== "approved" && <span className="ml-2 font-semibold text-amber">Draft, not approved</span>}
              </div>
              <Link href={`/review/${e.id}`} className="font-medium text-graphite underline decoration-rule underline-offset-4">
                {e.summary ?? "Consultation in progress"}
              </Link>
            </li>
          ))}
          {encounters?.length === 0 && <li className="pl-5 text-muted">No visits on record.</li>}
        </ol>
      </section>
    </div>
  );
}

export default function PatientHistoryPage() {
  // useSearchParams needs a Suspense boundary.
  return (
    <Suspense fallback={<p className="text-muted">Opening the records.</p>}>
      <History />
    </Suspense>
  );
}
