"use client";
// Audit log: append-only. Every confirmed write, every unanswered read-back, every
// refusal, with who, when, old and new value, and whether it came by voice or touch.
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Download, Hand, Mic } from "lucide-react";
import { db } from "@/lib/db/dexie";
import { useSession } from "@/voice/session";
import { can } from "@/lib/safety/policy";
import { fmtDateTime } from "@/lib/text";
import { btn } from "@/components/ui";

export default function Audit() {
  const s = useSession();
  const rows = useLiveQuery(() => db.audit.orderBy("seq").reverse().toArray(), []);
  const [patient, setPatient] = useState("");
  const [status, setStatus] = useState("");
  const seeAll = can(s.user?.role, "view_all_audit");
  const mine = (rows ?? []).filter((r) => seeAll || r.userId === s.user?.id);
  const shown = mine.filter((r) => (!patient || r.patientName === patient) && (!status || r.status === status));
  const patients = [...new Set(mine.map((r) => r.patientName).filter(Boolean))];
  const statuses = [...new Set(mine.map((r) => r.status))];

  function exportCsv() {
    const head = ["time", "user", "role", "patient", "action", "field", "old", "new", "method", "status"];
    const cell = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const body = shown.map((r) => [r.at, r.userName, r.role, r.patientName, r.action, r.field, r.oldValue, r.newValue, r.method, r.status].map(cell).join(","));
    const url = URL.createObjectURL(new Blob([[head.join(","), ...body].join("\n")], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "cura-audit-log.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end gap-4">
        <div className="mr-auto">
          <h1 className="text-3xl font-semibold">Audit log</h1>
          <p className="text-ink-2">{seeAll ? "All entries on this device." : "Your entries on this device."} Entries cannot be edited or removed.</p>
        </div>
        <div>
          <label htmlFor="f-patient" className="label mb-1 block">Patient</label>
          <select id="f-patient" value={patient} onChange={(e) => setPatient(e.target.value)} className="min-h-12 rounded-md border border-line bg-surface px-2">
            <option value="">All patients</option>
            {patients.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="f-status" className="label mb-1 block">Status</label>
          <select id="f-status" value={status} onChange={(e) => setStatus(e.target.value)} className="min-h-12 rounded-md border border-line bg-surface px-2">
            <option value="">All</option>
            {statuses.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </div>
        <button type="button" className={btn.secondary} onClick={exportCsv} disabled={!shown.length}>
          <Download size={18} strokeWidth={1.75} />
          Export CSV
        </button>
      </div>

      {!shown.length ? (
        <p className="border-y border-line py-6 text-ink-2">Nothing logged yet. Entries appear as soon as something is confirmed, cancelled or left unanswered.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-base">
            <thead>
              <tr className="border-b border-ink text-left">
                {["Time", "User", "Patient", "Action", "Old → new", "Method", "Status"].map((h) => (
                  <th key={h} className="label py-2 pr-4">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.seq} className="border-b border-line align-top">
                  <td className="mono py-2 pr-4 whitespace-nowrap">{fmtDateTime(r.at)}</td>
                  <td className="py-2 pr-4">
                    {r.userName}
                    <span className="block text-sm text-ink-2">{r.role}</span>
                  </td>
                  <td className="py-2 pr-4">{r.patientName || "—"}</td>
                  <td className="py-2 pr-4 font-medium">
                    {r.action}
                    <span className="block text-sm font-normal text-ink-2">{r.field}</span>
                  </td>
                  <td className="mono py-2 pr-4">
                    {r.oldValue && <span className="text-ink-2">{r.oldValue} → </span>}
                    {r.newValue || "—"}
                  </td>
                  <td className="py-2 pr-4 whitespace-nowrap">
                    {r.method === "voice" ? <Mic size={16} strokeWidth={1.75} className="mr-1 inline" /> : <Hand size={16} strokeWidth={1.75} className="mr-1 inline" />}
                    {r.method}
                  </td>
                  <td className={`py-2 font-semibold ${r.status === "confirmed" || r.status === "synced" ? "text-ok" : r.status === "awaiting" ? "text-amber-ink" : r.status === "refused" || r.status === "conflict" ? "text-danger" : "text-ink-2"}`}>{r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
