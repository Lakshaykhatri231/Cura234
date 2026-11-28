"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { db } from "@/lib/db/dexie";
import { formatDate, normalise } from "@/lib/text";
import { openPatientById } from "@/voice/engine";
import { useSession } from "@/voice/session";
import type { VitalRecord } from "@/types";

/** Today's OPD list, laid out like the register on the desk. */
export default function Dashboard() {
  const [query, setQuery] = useState("");
  const current = useSession((s) => s.patient);
  const patients = useLiveQuery(() => db.patients.toArray(), []);
  const vitals = useLiveQuery(() => db.vitals.orderBy("date").toArray(), []);
  const approvedToday = useLiveQuery(async () => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const rows = await db.encounters.where("status").equals("approved").toArray();
    return new Set(rows.filter((e) => new Date(e.date) >= start).map((e) => e.patientId));
  }, []);

  const latest = new Map<string, VitalRecord>();
  for (const v of vitals ?? []) if (v.systolic !== undefined) latest.set(v.patientId, v);

  const q = normalise(query);
  const today = (patients ?? [])
    .filter((p) => p.todaySlot)
    .sort((a, b) => a.todaySlot!.localeCompare(b.todaySlot!))
    .filter((p) => !q || normalise(`${p.name} ${p.nameHi ?? ""} ${p.id} ${p.todayReason ?? ""}`).includes(q));

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="display text-4xl font-bold sm:text-5xl">Today&rsquo;s OPD</h1>
          <p className="mt-1 text-muted">
            {formatDate(new Date().toISOString())}. {patients ? `${today.length} patient${today.length === 1 ? "" : "s"} waiting.` : "Loading the list."} Say a name to open the
            patient, or tap a row.
          </p>
        </div>
        <div>
          <label htmlFor="search" className="block text-sm text-muted">
            Search by name or reg. no.
          </label>
          <input
            id="search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="mt-0.5 w-64 max-w-full rounded border border-rule bg-sheet px-3 py-2"
          />
        </div>
      </div>

      {/* Phones: one block per patient. Wider screens: the register table below. */}
      <ul className="sheet mt-5 sm:hidden">
        {today.map((p) => {
          const v = latest.get(p.id);
          return (
            <li key={p.id} className="border-b border-rule last:border-b-0">
              <button type="button" onClick={() => void openPatientById(p.id)} className="press-tint grid w-full grid-cols-[3.5rem_1fr] gap-x-2 px-4 py-3 text-left">
                <span className="display text-xl font-semibold tabular-nums">{p.todaySlot}</span>
                <span>
                  <span className="block text-lg font-semibold">{p.name}</span>
                  <span className="block text-sm text-muted">
                    {p.age}, {p.sex === "M" ? "male" : "female"}, {p.id}
                    {approvedToday?.has(p.id) && <span className="ml-2 font-semibold text-register">Seen today</span>}
                  </span>
                  <span className="block">{p.todayReason}</span>
                  <span className="block text-sm">
                    {v && <span className="tabular-nums">Last BP {v.systolic}/{v.diastolic}. </span>}
                    {p.alerts.length > 0 && <span className="font-medium text-stamp">{p.alerts.join(". ")}</span>}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
        {patients && today.length === 0 && <li className="px-4 py-6 text-muted">No patient matches &ldquo;{query}&rdquo;.</li>}
      </ul>

      <div className="sheet mt-5 hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[640px] border-collapse text-left">
          <thead>
            <tr className="border-b-2 border-graphite text-sm text-muted">
              <th className="px-4 py-2 font-medium">Time</th>
              <th className="px-2 py-2 font-medium">Patient</th>
              <th className="px-2 py-2 font-medium">Reg. no.</th>
              <th className="px-2 py-2 font-medium">Reason for visit</th>
              <th className="px-2 py-2 font-medium">Last BP</th>
              <th className="px-4 py-2 font-medium">Alerts</th>
            </tr>
          </thead>
          <tbody>
            {today.map((p) => {
              const v = latest.get(p.id);
              const done = approvedToday?.has(p.id);
              const high = v && (v.systolic! >= 140 || v.diastolic! >= 90);
              return (
                <tr
                  key={p.id}
                  onClick={() => void openPatientById(p.id)}
                  data-press
                  className={`cursor-pointer border-b border-rule align-top hover:bg-ink-soft ${current?.id === p.id ? "bg-ink-soft" : ""}`}
                >
                  <td className="display px-4 py-3 text-xl font-semibold tabular-nums">{p.todaySlot}</td>
                  <td className="px-2 py-3">
                    <button type="button" className="press-tint text-left text-lg font-semibold text-graphite underline decoration-rule underline-offset-4">
                      {p.name}
                    </button>
                    <div className="text-sm text-muted">
                      {p.age} years, {p.sex === "M" ? "male" : "female"}
                      {done && <span className="ml-2 font-semibold text-register">Seen today</span>}
                    </div>
                  </td>
                  <td className="px-2 py-3 tabular-nums">{p.id}</td>
                  <td className="px-2 py-3">{p.todayReason}</td>
                  <td className={`px-2 py-3 tabular-nums ${high ? "font-semibold text-stamp" : ""}`}>
                    {v ? `${v.systolic}/${v.diastolic}` : "None"}
                    {v && <div className="text-xs font-normal text-muted">{formatDate(v.date)}</div>}
                  </td>
                  <td className="px-4 py-3 text-sm">
                    {p.alerts.length ? (
                      p.alerts.map((a) => (
                        <div key={a} className="font-medium text-stamp">
                          {a}
                        </div>
                      ))
                    ) : (
                      <span className="text-muted">None</span>
                    )}
                  </td>
                </tr>
              );
            })}
            {patients && today.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-muted">
                  No patient matches &ldquo;{query}&rdquo;. Clear the search to see today&rsquo;s list.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="mt-4 max-w-[70ch] text-sm text-muted">
        Cura writes down only what is said. It never diagnoses or prescribes, and no medicine, dose or vital is saved until it has been read back and you have answered
        &ldquo;Haan&rdquo;.
      </p>
    </div>
  );
}
