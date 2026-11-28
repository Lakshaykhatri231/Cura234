"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { db } from "@/lib/db/dexie";
import { formatDate, formatTime } from "@/lib/text";
import { openPatientById } from "@/voice/engine";
import { useSession } from "@/voice/session";
import type { VitalRecord } from "@/types";

function reading(v: VitalRecord): string {
  return [
    v.systolic !== undefined ? `BP ${v.systolic}/${v.diastolic}` : "",
    v.tempF !== undefined ? `temp ${v.tempF}°F` : "",
    v.pulse !== undefined ? `pulse ${v.pulse}` : "",
    v.spo2 !== undefined ? `SpO2 ${v.spo2}%` : "",
    v.respRate !== undefined ? `RR ${v.respRate}` : "",
    v.weightKg !== undefined ? `weight ${v.weightKg} kg` : "",
  ]
    .filter(Boolean)
    .join(", ");
}

/** Nurse observations: vitals are spoken, read back, and saved only after "Haan". */
export default function NursePage() {
  const patient = useSession((s) => s.patient);
  const pending = useSession((s) => s.pending);
  const [openedAt] = useState(() => Date.now());
  const patients = useLiveQuery(async () => (await db.patients.toArray()).filter((p) => p.todaySlot).sort((a, b) => a.todaySlot!.localeCompare(b.todaySlot!)), []);
  const rows = useLiveQuery(
    async () => (patient ? (await db.vitals.where("patientId").equals(patient.id).sortBy("date")).reverse().slice(0, 8) : []),
    [patient?.id],
  );

  return (
    <div>
      <h1 className="display text-4xl font-bold">Nurse observations</h1>
      <p className="mt-1 max-w-[70ch] text-muted">
        Open a patient, then say the vitals in one breath. Cura reads them back and saves them only after you answer &ldquo;Haan&rdquo;.
      </p>

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Patients on the list today">
        {(patients ?? []).map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={patient?.id === p.id}
            onClick={() => void openPatientById(p.id)}
            className={`rounded border px-3 py-2 text-left ${patient?.id === p.id ? "border-graphite bg-graphite text-white" : "border-rule bg-sheet hover:bg-ink-soft"}`}
          >
            <span className="font-semibold">{p.name}</span>
            <span className={`block text-sm ${patient?.id === p.id ? "text-white/80" : "text-muted"}`}>
              {p.age}, {p.id}
            </span>
          </button>
        ))}
      </div>

      <div className="sheet mt-5 px-5 py-5 sm:px-8">
        {patient ? (
          <>
            <h2 className="display text-2xl font-bold">
              {patient.name}, {patient.age}
            </h2>
            <p className="text-muted">Reg. no. {patient.id}</p>
            <p className="mt-3 text-lg">
              Say: <span className="font-semibold text-ink">&ldquo;Record BP 130 over 85, temperature 99, pulse 82&rdquo;</span>
            </p>
            {pending && <p className="rise-in mt-2 font-medium text-amber">Waiting for your answer. Nothing is saved yet.</p>}

            <table className="mt-4 w-full border-collapse text-left">
              <caption className="pb-1 text-left text-sm text-muted">Saved observations, newest first</caption>
              <thead>
                <tr className="border-b-2 border-graphite text-sm text-muted">
                  <th className="py-1.5 font-medium">When</th>
                  <th className="py-1.5 font-medium">Reading</th>
                  <th className="py-1.5 font-medium">Recorded by</th>
                </tr>
              </thead>
              <tbody>
                {(rows ?? []).map((v) => (
                  // A reading saved since this screen opened inks in, so the nurse sees exactly which row is new.
                  <tr key={v.id} className={`border-b border-rule ${new Date(v.date).getTime() > openedAt ? "ink-in" : ""}`} data-testid="vital-row">
                    <td className="py-1.5 tabular-nums">
                      {formatDate(v.date)}, {formatTime(v.date)}
                    </td>
                    <td className="py-1.5 font-medium">{reading(v)}</td>
                    <td className="py-1.5 text-muted">{v.recordedBy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : (
          <p className="text-lg">No patient open. Say &ldquo;Cura, open Sunita Devi&rdquo;, or tap a name above.</p>
        )}
      </div>
    </div>
  );
}
