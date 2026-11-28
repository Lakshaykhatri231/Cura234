"use client";
// Today's OPD queue (doctor) and the ward list (nurse). Scannable rows, one per patient.
import { useEffect, useState, type ReactNode } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { AlertTriangle, ArrowUpRight, Check, Clock, FileText } from "lucide-react";
import type { Encounter, Patient, Report, VitalsRecord } from "@/types";
import { db } from "@/lib/db/dexie";
import { alertsFor } from "@/lib/history/trends";
import { useSession } from "@/voice/session";
import { openPatientTouch } from "@/voice/engine";
import { VITALS_INTERVAL_HOURS } from "@/data/seed";
import { fmtDateTime, sexWord } from "@/lib/text";
import { formatReading } from "@/lib/vitals/parse";
import { Avatar } from "./ui";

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
  if (!items.length) return <span className="text-xs text-ink-3">—</span>;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((a) => (
        <li key={a} className="inline-flex items-center gap-1 rounded-full bg-danger-soft px-2 py-px text-xs font-medium text-ink">
          <AlertTriangle size={11} strokeWidth={2} className="shrink-0 text-danger" />
          {a}
        </li>
      ))}
    </ul>
  );
}

export type QueueStatus = "Approved" | "Notes draft" | "In consult" | "Waiting";
const STATUS_STYLE: Record<QueueStatus, string> = {
  Approved: "border-ok/40 bg-ok-soft text-ok",
  "Notes draft": "border-amber-line bg-amber-bg text-amber-ink",
  "In consult": "border-accent bg-accent text-on-accent",
  Waiting: "border-line-2 text-ink-2",
};
const STATUS_ICON: Record<QueueStatus, ReactNode> = {
  Approved: <Check size={11} strokeWidth={2.5} />,
  "Notes draft": <FileText size={11} strokeWidth={2} />,
  "In consult": <span className="live-dot size-1.5 rounded-full bg-on-accent" />,
  Waiting: <Clock size={11} strokeWidth={2} />,
};

export function queueStatus(all: AllData, p: Patient, s: { mode: string; patientId: string | null }): QueueStatus {
  const today = new Date().toDateString();
  const todays = all.encounters.filter((e) => e.patientId === p.id && new Date(e.date).toDateString() === today);
  return todays.some((e) => e.status === "approved") ? "Approved" : todays.some((e) => e.note) ? "Notes draft" : s.mode !== "idle" && s.patientId === p.id ? "In consult" : "Waiting";
}

const rowBase = "group grid w-full items-center gap-x-5 gap-y-1.5 rounded-xl border px-3 py-2 text-left transition-all duration-200 hover:-translate-y-px md:px-4";

export function OpdQueue({ all, query }: { all: AllData; query: string }) {
  const s = useSession();
  const rows = all.patients
    .filter((p) => p.setting === "opd")
    .filter((p) => !query || `${p.name} ${p.id} ${p.reason ?? ""}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => (a.token ?? 0) - (b.token ?? 0));

  if (!rows.length) return <p className="rounded-3xl border border-dashed border-line-2 p-8 text-ink-2">{query ? "No patient matches that search." : "No patients yet today. Say “Add walk-in patient”."}</p>;

  return (
    <ol className="space-y-1.5" aria-label="OPD queue">
      <li aria-hidden className="hidden grid-cols-[2.5rem_minmax(14rem,1.3fr)_1fr_1fr_1.2fr_7.5rem] gap-x-5 px-4 pb-1 lg:grid">
        {["Token", "Patient", "Reason today", "Last recorded", "Alerts", "Status"].map((h) => (
          <span key={h} className="label">{h}</span>
        ))}
      </li>
      {rows.map((p) => {
        const d = dataFor(all, p);
        const past = d.encounters.filter((e) => e.status !== "draft").sort((a, b) => b.date.localeCompare(a.date))[0];
        const status = queueStatus(all, p, s);
        const asking = s.disambig?.includes(p.id);
        const current = s.patientId === p.id;
        return (
          <li key={p.id}>
            <div className={`${rowBase} grid-cols-[2.5rem_1fr] lg:grid-cols-[2.5rem_minmax(14rem,1.3fr)_1fr_1fr_1.2fr_7.5rem] ${asking ? "border-amber-line bg-amber-bg" : current ? "border-accent-line bg-accent-soft" : "border-line bg-surface hover:border-line-2"}`}>
              <span className="mono text-lg font-semibold text-ink-3 group-hover:text-ink">{String(p.token ?? "—").padStart(2, "0")}</span>
              <button type="button" className="flex min-h-10 min-w-0 items-center gap-2.5 text-left" onClick={() => openPatientTouch(p.id)} aria-label={`Open ${p.name}, ${p.age}, ${p.id}`}>
                <Avatar name={p.name} size={32} />
                <span className="min-w-0 leading-tight">
                  <span className="flex items-center gap-1 font-semibold">
                    <span className="truncate">{p.name}</span>
                    <ArrowUpRight size={14} strokeWidth={1.75} className="shrink-0 text-ink-3 opacity-0 transition-opacity group-hover:opacity-100" />
                  </span>
                  <span className="mono block text-xs text-ink-3">
                    <span className={asking ? "rounded bg-surface px-1 font-semibold text-ink" : ""}>{p.age}</span> {sexWord(p.sex)} · {p.id}
                  </span>
                  {asking && <span className="label block !text-amber-ink">Which one? Say the age or ID</span>}
                </span>
              </button>
              <span className="col-span-2 text-sm text-ink-2 lg:col-span-1">{p.reason}</span>
              <span className="col-span-2 lg:col-span-1">
                {past ? (
                  <>
                    <span className="flex flex-wrap gap-1.5">
                      {past.vitals.filter((v) => v.kind === "BP" || v.kind === "Pulse").map((v) => (
                        <span key={v.kind} className="font-mono text-xs">
                          <span className="text-ink-3">{v.kind}</span> <span className="font-semibold">{formatReading(v)}</span>
                        </span>
                      ))}
                    </span>
                    <span className="block font-mono text-[0.65rem] text-ink-3">{fmtDateTime(past.date).split(",")[0]}</span>
                  </>
                ) : (
                  <span className="text-ink-3">—</span>
                )}
              </span>
              <span className="col-span-2 lg:col-span-1">
                <Alerts items={alertsFor(d)} />
              </span>
              <span className="col-span-2 lg:col-span-1">
                <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-px text-xs font-semibold ${STATUS_STYLE[status]}`}>
                  {STATUS_ICON[status]}
                  {status}
                </span>
              </span>
            </div>
          </li>
        );
      })}
    </ol>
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
    <div>
      <ol className="space-y-1.5" aria-label="Ward patients">
        {rows.map((p) => {
          const d = dataFor(all, p);
          const last = [...d.vitals].sort((a, b) => b.at.localeCompare(a.at))[0];
          const due = dueText(last, now);
          return (
            <li key={p.id}>
              <div className={`${rowBase} grid-cols-[3rem_1fr] lg:grid-cols-[3.5rem_minmax(14rem,1.2fr)_1.5fr_10rem_1fr] ${s.patientId === p.id ? "border-accent-line bg-accent-soft" : "border-line bg-surface hover:border-line-2"}`}>
                <span className="flex flex-col">
                  <span className="label">Bed</span>
                  <span className="mono text-2xl font-semibold">{p.bed}</span>
                </span>
                <button type="button" className="flex min-h-10 min-w-0 items-center gap-2.5 text-left" onClick={() => openPatientTouch(p.id)} aria-label={`Open bed ${p.bed}, ${p.name}`}>
                  <Avatar name={p.name} size={32} />
                  <span className="min-w-0 leading-tight">
                    <span className="block truncate font-semibold">{p.name}</span>
                    <span className="mono block text-xs text-ink-3">
                      {p.age} {sexWord(p.sex)} · {p.id}
                    </span>
                    <span className="block text-sm text-ink-2">{p.reason}</span>
                  </span>
                </button>
                <span className="col-span-2 lg:col-span-1">
                  {last ? (
                    <>
                      <span className="flex flex-wrap gap-1.5">
                        {last.readings.map((r) => (
                          <span key={r.kind} className="font-mono text-xs">
                            <span className="text-ink-3">{r.kind}</span> <span className="font-semibold">{formatReading(r)}</span>
                          </span>
                        ))}
                      </span>
                      <span className="mt-1 block font-mono text-xs text-ink-3">
                        {fmtDateTime(last.at)} · {last.by}
                      </span>
                    </>
                  ) : (
                    <span className="text-ink-3">—</span>
                  )}
                </span>
                <span className={`col-span-2 inline-flex w-fit items-center gap-1 rounded-full border px-2 py-px text-xs font-semibold lg:col-span-1 ${due.overdue ? "border-danger/45 bg-danger-soft text-danger" : "border-line-2 text-ink-2"}`}>
                  {due.overdue ? <AlertTriangle size={14} strokeWidth={2} /> : <Clock size={14} strokeWidth={2} />}
                  {due.text}
                </span>
                <span className="col-span-2 lg:col-span-1">
                  <Alerts items={alertsFor(d)} />
                </span>
              </div>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-xs text-ink-3">One synthetic patient in this prototype.</p>
    </div>
  );
}
