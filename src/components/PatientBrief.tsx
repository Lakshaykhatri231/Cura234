"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { db } from "@/lib/db/dexie";
import { formatDate } from "@/lib/text";
import type { Patient } from "@/types";

/**
 * What the doctor needs before starting: long-term conditions, current
 * medicines and the last visit. Shown for context only; none of it is copied
 * into today's note, because records are not proof of what was said today.
 */
export function PatientBrief({ patient }: { patient: Patient }) {
  const last = useLiveQuery(async () => {
    const rows = await db.encounters.where("patientId").equals(patient.id).sortBy("date");
    return rows.filter((e) => e.status === "approved").pop() ?? null;
  }, [patient.id]);
  const vitals = useLiveQuery(async () => (await db.vitals.where("patientId").equals(patient.id).sortBy("date")).pop() ?? null, [patient.id]);

  const rows: [string, string][] = [
    ["Conditions", patient.conditions.join("; ") || "None recorded"],
    ["Current medicines", patient.currentMedicines.join("; ") || "None recorded"],
    ["Allergies", patient.allergies.join(", ") || "None recorded"],
    [
      "Latest vitals",
      vitals
        ? `${vitals.systolic !== undefined ? `BP ${vitals.systolic}/${vitals.diastolic}` : ""}${vitals.pulse ? `, pulse ${vitals.pulse}` : ""}${vitals.tempF ? `, temp ${vitals.tempF}°F` : ""} (${formatDate(vitals.date)})`
        : "None recorded",
    ],
    ["Last visit", last ? `${formatDate(last.date)}: ${last.summary ?? "Consultation"}` : "No earlier visit on record"],
  ];

  return (
    <section aria-label="Patient summary" className="border border-rule bg-paper">
      <h2 className="display border-b border-rule px-4 py-2 text-lg font-semibold">From the records</h2>
      <dl className="px-4 py-2">
        {rows.map(([k, v]) => (
          <div key={k} className="border-b border-rule py-2 last:border-b-0">
            <dt className="text-sm text-muted">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {patient.alerts.length > 0 && <p className="border-t border-rule px-4 py-2 font-medium text-stamp">{patient.alerts.join(". ")}.</p>}
      <p className="border-t border-rule px-4 py-2 text-sm">
        <Link href={`/patients/${patient.id}`} className="font-medium text-ink underline underline-offset-4">
          Full history and trend charts
        </Link>
      </p>
    </section>
  );
}
