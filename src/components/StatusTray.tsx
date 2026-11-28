"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useRef, useState } from "react";
import { db } from "@/lib/db/dexie";
import { keepBoth, setOffline, syncNow } from "@/lib/sync/queue";
import { askPending, confirmFromTray, discardFromTray, say } from "@/voice/engine";
import { useSession } from "@/voice/session";

/** Distance from the bottom of the window to just above the mic dock, whatever height it wraps to. */
export function useDockOffset(): number {
  const [bottom, setBottom] = useState(120);
  useEffect(() => {
    const dock = document.querySelector<HTMLElement>("[data-mic-dock]");
    if (!dock) return;
    const ro = new ResizeObserver(() => setBottom(dock.offsetHeight + 10));
    ro.observe(dock);
    return () => ro.disconnect();
  }, []);
  return bottom;
}

/**
 * The states that must always be visible, floating just above the mic dock:
 * offline, pending sync, sync conflicts, and items awaiting confirmation.
 * Each has a text label; colour is never the only signal.
 */
export function StatusTray() {
  const tray = useSession((s) => s.tray ?? []);
  const offline = useSession((s) => Boolean(s.offline));
  const pendingCount = useLiveQuery(() => db.syncQueue.where("status").equals("pending").count(), [], 0);
  const conflicts = useLiveQuery(() => db.syncQueue.where("status").equals("conflict").toArray(), [], []);
  const [open, setOpen] = useState<"tray" | "conflict" | null>(null);
  const bottom = useDockOffset();
  const saidOffline = useRef(false);

  // Real network changes count too, not only the Dev panel switch.
  useEffect(() => {
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    if (!navigator.onLine) setOffline(true);
    void syncNow();
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  useEffect(() => {
    if (offline && !saidOffline.current) {
      saidOffline.current = true;
      void say("You're offline. Saving on this device.", "ऑफ़लाइन हैं। इसी डिवाइस पर सेव हो रहा है।");
    }
    if (!offline) saidOffline.current = false;
  }, [offline]);

  useEffect(() => {
    if (conflicts.length) void say(conflicts.length === 1 ? "One record needs review." : `${conflicts.length} records need review.`, "एक रिकॉर्ड देखना है।");
  }, [conflicts.length]);


  const nothing = !offline && !pendingCount && !conflicts.length && !tray.length;
  if (nothing) return null;

  return (
    <div className="no-print fixed right-3 z-30 flex max-w-[calc(100vw-1.5rem)] flex-col items-end gap-2" style={{ bottom }}>
      {open === "tray" && tray.length > 0 && (
        <section aria-label="Awaiting confirmation" className="rise-in dock-material w-[min(26rem,calc(100vw-1.5rem))] rounded-lg border border-amber p-3 shadow-lg">
          <h2 className="display text-lg font-semibold text-amber">Awaiting confirmation</h2>
          <p className="text-sm text-muted">Not saved. Say “What’s pending?” or answer here.</p>
          <ul className="mt-2 divide-y divide-rule">
            {tray.map((t) => (
              <li key={t.id} className="py-2">
                <p className="font-medium tabular-nums">{t.trayLabel}</p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  <button type="button" onClick={() => void confirmFromTray(t.id)} className="rounded bg-register px-4 py-2 font-semibold text-white">
                    Confirm and save
                  </button>
                  <button type="button" onClick={() => void askPending(t.id)} className="rounded border border-graphite px-4 py-2 font-semibold">
                    Read back
                  </button>
                  <button type="button" onClick={() => void discardFromTray(t.id)} className="rounded border border-rule px-4 py-2">
                    Discard
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {open === "conflict" && conflicts.length > 0 && (
        <section aria-label="Sync conflict" className="rise-in dock-material w-[min(28rem,calc(100vw-1.5rem))] rounded-lg border-2 border-stamp p-3 shadow-lg">
          <h2 className="display text-lg font-semibold text-stamp">Record needs review</h2>
          <p className="text-sm text-muted">The server has a newer entry for this patient. Nothing was overwritten.</p>
          {conflicts.map((c) => (
            <div key={c.seq} className="mt-2">
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[0.95rem]">
                <dt className="font-semibold">On this device</dt>
                <dd className="tabular-nums">{c.label}</dd>
                <dt className="font-semibold">On server</dt>
                <dd className="tabular-nums">
                  {c.serverLabel} <span className="text-muted">· {c.serverBy}</span>
                </dd>
              </dl>
              <button
                type="button"
                onClick={async () => {
                  await keepBoth(c.seq!);
                  setOpen(null);
                  await say("Kept both. Synced.", "दोनों रखे। सिंक हो गया।");
                }}
                className="mt-2 rounded bg-graphite px-4 py-2 font-semibold text-white"
              >
                Keep both as separate entries
              </button>
            </div>
          ))}
        </section>
      )}

      <div className="flex flex-wrap justify-end gap-2">
        {offline && (
          <span className="dock-material rounded-full border border-graphite px-3 py-1.5 text-sm font-semibold" role="status">
            <span aria-hidden="true">⊘ </span>Offline · saving on this device
          </span>
        )}
        {pendingCount > 0 && (
          <span className="dock-material rounded-full border border-rule px-3 py-1.5 text-sm font-semibold tabular-nums" role="status">
            <span aria-hidden="true">◷ </span>
            {offline ? `Pending sync · ${pendingCount}` : `Syncing ${pendingCount}…`}
          </span>
        )}
        {conflicts.length > 0 && (
          <button
            type="button"
            onClick={() => setOpen(open === "conflict" ? null : "conflict")}
            aria-expanded={open === "conflict"}
            className="rounded-full border-2 border-stamp bg-stamp-soft px-3 py-1.5 text-sm font-semibold text-stamp"
          >
            ! {conflicts.length} conflict{conflicts.length === 1 ? "" : "s"}
          </button>
        )}
        {tray.length > 0 && (
          <button
            type="button"
            onClick={() => setOpen(open === "tray" ? null : "tray")}
            aria-expanded={open === "tray"}
            className="rounded-full border-2 border-amber bg-amber-soft px-3 py-1.5 text-sm font-semibold text-amber tabular-nums"
          >
            Awaiting confirmation · {tray.length}
          </button>
        )}
      </div>
    </div>
  );
}
