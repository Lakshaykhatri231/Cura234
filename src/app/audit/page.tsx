"use client";
// Audit log: append-only. Every confirmed write, every unanswered read-back, every
// refusal, with who, when, old and new value, and whether it came by voice or touch.
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Download, Hand, Lock, Mic } from "lucide-react";
import type { AuditEntry } from "@/types";
import { db } from "@/lib/db/dexie";
import { useSession } from "@/voice/session";
import { can } from "@/lib/safety/policy";
import { fmtDateTime } from "@/lib/text";
import { btn } from "@/components/ui";

const STATUS_STYLE: Record<AuditEntry["status"], string> = {
  confirmed: "border-ok/40 bg-ok-soft text-ok",
  synced: "border-ok/40 bg-ok-soft text-ok",
  awaiting: "border-amber-line bg-amber-bg text-amber-ink",
  refused: "border-danger/45 bg-danger-soft text-danger",
  conflict: "border-danger/45 bg-danger-soft text-danger",
  cancelled: "border-line-2 text-ink-2",
  reverted: "border-line-2 text-ink-2",
};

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
  const voice = mine.filter((r) => r.method === "voice").length;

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

  const select = "field min-h-12 pr-8";

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end gap-4">
        <div className="mr-auto">
          <p className="label flex items-center gap-1.5">
            <Lock size={12} strokeWidth={2} /> Append-only · IndexedDB
          </p>
          <h1 className="mt-1.5 text-4xl font-semibold tracking-[-0.03em]">Audit log</h1>
          <p className="mt-1 text-ink-2">{seeAll ? "All entries on this device." : "Your entries on this device."} Entries cannot be edited or removed.</p>
        </div>
        <div className="flex gap-2">
          <div className="rounded-2xl border border-line bg-surface/70 px-4 py-2">
            <p className="mono text-2xl font-semibold">{mine.length}</p>
            <p className="text-sm text-ink-3">entries</p>
          </div>
          <div className="rounded-2xl border border-line bg-surface/70 px-4 py-2">
            <p className="mono text-2xl font-semibold text-accent">{mine.length ? Math.round((voice / mine.length) * 100) : 0}%</p>
            <p className="text-sm text-ink-3">by voice</p>
          </div>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="f-patient" className="label mb-1 block">Patient</label>
          <select id="f-patient" value={patient} onChange={(e) => setPatient(e.target.value)} className={select}>
            <option value="">All patients</option>
            {patients.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="f-status" className="label mb-1 block">Status</label>
          <select id="f-status" value={status} onChange={(e) => setStatus(e.target.value)} className={select}>
            <option value="">All</option>
            {statuses.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </div>
        <button type="button" className={`${btn.secondary} ml-auto`} onClick={exportCsv} disabled={!shown.length}>
          <Download size={18} strokeWidth={1.75} />
          Export CSV
        </button>
      </div>

      {!shown.length ? (
        <p className="rounded-3xl border border-dashed border-line-2 p-8 text-ink-2">Nothing logged yet. Entries appear as soon as something is confirmed, cancelled or left unanswered.</p>
      ) : (
        <ol className="relative space-y-2 before:absolute before:top-4 before:bottom-4 before:left-[27px] before:w-px before:bg-line-2" aria-label="Audit entries, newest first">
          {shown.map((r) => (
            <li key={r.seq} className="relative grid grid-cols-[56px_1fr] gap-x-3">
              <span className="relative z-10 mt-3 flex h-8 items-center justify-center rounded-full border border-line-2 bg-surface font-mono text-[0.7rem] font-semibold text-ink-3">#{String(r.seq ?? 0).padStart(3, "0")}</span>
              <div className="grid gap-x-6 gap-y-1.5 rounded-2xl border border-line bg-surface/70 p-3.5 transition-colors hover:border-line-2 md:grid-cols-[10rem_1.2fr_1.4fr_auto] md:items-center">
                <span className="mono text-sm text-ink-2">{fmtDateTime(r.at)}</span>
                <span className="min-w-0">
                  <span className="block font-semibold">
                    {r.action}
                    {r.patientName && <span className="font-normal text-ink-2"> · {r.patientName}</span>}
                  </span>
                  <span className="block text-sm text-ink-3">
                    {r.userName} · {r.role}
                    {r.field ? ` · ${r.field}` : ""}
                  </span>
                </span>
                <span className="mono min-w-0 text-sm break-words">
                  {r.oldValue && <span className="text-ink-3 line-through">{r.oldValue}</span>}
                  {r.oldValue && <span className="text-ink-3"> → </span>}
                  <span className="font-semibold">{r.newValue || "—"}</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-line-2 px-2 py-0.5 text-xs font-semibold text-ink-2" title={`By ${r.method}`}>
                    {r.method === "voice" ? <Mic size={12} strokeWidth={2} /> : <Hand size={12} strokeWidth={2} />}
                    {r.method}
                  </span>
                  <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[r.status]}`}>{r.status}</span>
                </span>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
