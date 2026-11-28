"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { db, resetDemoData } from "@/lib/db/dexie";
import { formatDate, formatTime } from "@/lib/text";
import { useSession } from "@/voice/session";

/** Every action on a clinical record, newest first. */
export default function AuditPage() {
  const entries = useLiveQuery(() => db.audit.orderBy("id").reverse().limit(300).toArray(), []);
  const consulting = useSession((s) => s.consulting);
  const set = useSession((s) => s.set);
  const [confirming, setConfirming] = useState(false);

  async function reset() {
    await resetDemoData();
    set({ patient: null, enc: null, pending: null, reply: null, focusMedId: null, declined: [], highlight: [], undoStack: [] });
    setConfirming(false);
  }

  return (
    <div>
      <h1 className="display text-4xl font-bold">Audit log</h1>
      <p className="mt-1 max-w-[70ch] text-muted">Who did what, when, and how it was confirmed. Entries cannot be edited from the app.</p>

      <div className="sheet mt-5 overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-left">
          <thead>
            <tr className="border-b-2 border-graphite text-sm text-muted">
              <th className="px-4 py-2 font-medium">When</th>
              <th className="px-2 py-2 font-medium">Who</th>
              <th className="px-2 py-2 font-medium">Patient</th>
              <th className="px-2 py-2 font-medium">What happened</th>
              <th className="px-4 py-2 font-medium">Confirmed by</th>
            </tr>
          </thead>
          <tbody>
            {(entries ?? []).map((e) => (
              <tr key={e.id} className="border-b border-rule align-top" data-testid="audit-row" data-action={e.action}>
                <td className="whitespace-nowrap px-4 py-2 tabular-nums">
                  {formatDate(e.at)}, {formatTime(e.at)}
                </td>
                <td className="px-2 py-2">
                  {e.actor}
                  <div className="text-xs text-muted">{e.role}</div>
                </td>
                <td className="px-2 py-2 tabular-nums">{e.patientId ?? ""}</td>
                <td className="px-2 py-2">
                  {e.detail}
                  {(e.oldValue || e.newValue) && (
                    <div className="text-sm">
                      {e.oldValue && <s className="text-muted">{e.oldValue}</s>}
                      {e.oldValue && e.newValue && " "}
                      {e.newValue && <span className="font-medium text-ink">{e.newValue}</span>}
                    </div>
                  )}
                </td>
                <td className={`px-4 py-2 ${e.confirmedBy ? "font-medium text-register" : "text-muted"}`}>{e.confirmedBy ?? "Not needed"}</td>
              </tr>
            ))}
            {entries?.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-muted">
                  Nothing logged yet. Open a patient to begin.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="no-print mt-6 border-t border-rule pt-4">
        <h2 className="font-semibold">Demo data</h2>
        <p className="max-w-[70ch] text-sm text-muted">Deletes everything saved in this browser, including this log, and reloads the five demo patients.</p>
        {confirming ? (
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => void reset()} className="rounded bg-stamp px-4 py-2 font-semibold text-white">
              Delete and reload
            </button>
            <button type="button" onClick={() => setConfirming(false)} className="rounded border border-graphite px-4 py-2 font-semibold">
              Keep my data
            </button>
          </div>
        ) : (
          <button type="button" disabled={consulting} onClick={() => setConfirming(true)} className="mt-2 rounded border border-stamp px-4 py-2 font-semibold text-stamp disabled:opacity-50">
            Reset demo data
          </button>
        )}
      </div>
    </div>
  );
}
