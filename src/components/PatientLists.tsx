"use client";
// Today's OPD queue (doctor) and the ward list (nurse). Dense, scannable rows, not cards.
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { AlertTriangle } from "lucide-react";
import type { Encounter, Patient, Report, VitalsRecord } from "@/types";
import { db } from "@/lib/db/dexie";
import { alertsFor } from "@/lib/history/trends";
import { useSession } from "@/voice/session";
import { openPatientTouch } from "@/voice/engine";
import { VITALS_INTERVAL_HOURS } from "@/data/seed";
import { fmtDateTime, sexWord } from "@/lib/text";
import { formatReading } from "@/lib/vitals/parse";

export interface AllData {
  patients: Patient[];
  encounters: Encounter[];
  reports: Report[];
  vitals: VitalsRecord[];
}

export function useAllData(): AllData | undefined {
  return useLiveQuery(async () => {
    const [patients, encounters, reports, vitals] = await Promise.all([db.patients.toArray(), db.encounters.toArray(), db.reports.toArray(), db.vitals.toArray()]);
    return { patients, encounters, reports, vitals };
  }, []);
}

function dataFor(all: AllData, p: Patient) {
  return {
    patient: p,
    encounters: all.encounters.filter((e) => e.patientId === p.id),
    reports: all.reports.filter((r) => r.patientId === p.id),
    vitals: all.vitals.filter((v) => v.patientId === p.id),
  };
}

function Alerts({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <ul className="text-base">
      {items.map((a) => (
        <li key={a} className="flex items-start gap-1.5 text-danger">
          <AlertTriangle size={16} strokeWidth={1.75} className="mt-1 shrink-0" />
          <span className="text-ink">{a}</span>
        </li>
      ))}
    </ul>
  );
}

const th = "label py-2 pr-4 text-left font-semibold";

export function OpdQueue({ all, query }: { all: AllData; query: string }) {
  const s = useSession();
  const today = new Date().toDateString();
  const rows = all.patients
    .filter((p) => p.setting === "opd")
    .filter((p) => !query || `${p.name} ${p.id} ${p.reason ?? ""}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => (a.token ?? 0) - (b.token ?? 0));

  if (!rows.length) return <p className="border-y border-line py-6 text-ink-2">{query ? "No patient matches that search." : "No patients yet today. Say “Add walk-in patient”."}</p>;

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse">
        <thead>
          <tr className="border-b border-ink">
            <th className={th}>Token</th>
            <th className={th}>Patient</th>
            <th className={th}>Reason today</th>
            <th className={th}>Last recorded</th>
            <th className={th}>Alerts</th>
            <th className={th}>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => {
            const d = dataFor(all, p);
            const past = d.encounters.filter((e) => e.status !== "draft").sort((a, b) => b.date.localeCompare(a.date))[0];
            const todays = d.encounters.filter((e) => new Date(e.date).toDateString() === today);
            const status = todays.some((e) => e.status === "approved") ? "Approved" : todays.some((e) => e.note) ? "Notes draft" : s.mode !== "idle" && s.patientId === p.id ? "In consult" : "Waiting";
            const asking = s.disambig?.includes(p.id);
            return (
              <tr key={p.id} className={`border-b border-line align-top ${asking ? "bg-amber-bg" : s.patientId === p.id ? "bg-accent-soft" : "hover:bg-surface-2"}`}>
                <td className="mono py-3 pr-4 text-xl font-semibold">{p.token}</td>
                <td className="py-3 pr-4">
                  <button type="button" className="min-h-12 text-left" onClick={() => openPatientTouch(p.id)} aria-label={`Open ${p.name}, ${p.age}, ${p.id}`}>
                    <span className="block text-xl font-semibold underline decoration-line underline-offset-4">{p.name}</span>
                    <span className="mono block text-base text-ink-2">
                      <span className={asking ? "rounded bg-surface px-1 font-semibold text-ink" : ""}>{p.age}</span> {sexWord(p.sex)} · {p.id}
                    </span>
                  </button>
                  {asking && <span className="label !text-amber-ink block">Which one? Say the age or ID</span>}
                </td>
                <td className="py-3 pr-4">{p.reason}</td>
                <td className="mono py-3 pr-4 text-base">
                  {past ? (
                    <>
                      {past.vitals.filter((v) => v.kind === "BP" || v.kind === "Pulse").map((v) => `${v.kind} ${formatReading(v)}`).join(" · ")}
                      <span className="block text-sm text-ink-2">{fmtDateTime(past.date).split(",")[0]}</span>
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="py-3 pr-4">
                  <Alerts items={alertsFor(d)} />
                </td>
                <td className="py-3 text-base font-medium">{status}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function dueText(last: VitalsRecord | undefined, now: number): { text: string; overdue: boolean } {
  if (!last) return { text: "No vitals recorded", overdue: true };
  const dueAt = new Date(last.at).getTime() + VITALS_INTERVAL_HOURS * 3600_000;
  const mins = Math.round((dueAt - now) / 60000);
  const span = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);
  return mins >= 0 ? { text: `Due in ${span(mins)}`, overdue: false } : { text: `Overdue ${span(-mins)}`, overdue: true };
}

export function WardList({ all }: { all: AllData }) {
  const s = useSession();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const rows = all.patients.filter((p) => p.setting === "ward").sort((a, b) => (a.bed ?? 0) - (b.bed ?? 0));
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse">
        <thead>
          <tr className="border-b border-ink">
            <th className={th}>Bed</th>
            <th className={th}>Patient</th>
            <th className={th}>Last vitals set</th>
            <th className={th}>Vitals</th>
            <th className={th}>Alerts</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => {
            const d = dataFor(all, p);
            const last = [...d.vitals].sort((a, b) => b.at.localeCompare(a.at))[0];
            const due = dueText(last, now);
            return (
              <tr key={p.id} className={`border-b border-line align-top ${s.patientId === p.id ? "bg-accent-soft" : "hover:bg-surface-2"}`}>
                <td className="mono py-3 pr-4 text-2xl font-semibold">{p.bed}</td>
                <td className="py-3 pr-4">
                  <button type="button" className="min-h-12 text-left" onClick={() => openPatientTouch(p.id)} aria-label={`Open bed ${p.bed}, ${p.name}`}>
                    <span className="block text-xl font-semibold underline decoration-line underline-offset-4">{p.name}</span>
                    <span className="mono block text-base text-ink-2">
                      {p.age} {sexWord(p.sex)} · {p.id}
                    </span>
                  </button>
                  <span className="block text-base text-ink-2">{p.reason}</span>
                </td>
                <td className="mono py-3 pr-4 text-base">
                  {last ? (
                    <>
                      {last.readings.map((r) => `${r.kind} ${formatReading(r)}`).join(" · ")}
                      <span className="block text-sm text-ink-2">
                        {fmtDateTime(last.at)} · {last.by}
                      </span>
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td className={`py-3 pr-4 font-semibold ${due.overdue ? "text-danger" : ""}`}>
                  {due.overdue && <AlertTriangle size={16} strokeWidth={1.75} className="mr-1 inline" />}
                  {due.text}
                </td>
                <td className="py-3">
                  <Alerts items={alertsFor(d)} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-3 text-base text-ink-2">Ward 3 has one synthetic patient in this prototype. Other beds are not seeded.</p>
    </div>
  );
}
