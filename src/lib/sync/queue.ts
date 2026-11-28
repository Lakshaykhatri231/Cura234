// Offline-first sync. Every confirmed clinical write is already in IndexedDB
// before the screen says "Saved"; this queue then carries it to the server.
// The server is simulated (mockServer.ts). A conflict never overwrites
// anything: the clinician chooses, and "Keep both" keeps both.

import { db } from "@/lib/db/dexie";
import { audit } from "@/lib/db/repos";
import { pushToServer } from "@/lib/sync/mockServer";
import { useSession, USERS } from "@/voice/session";
import type { SyncItem, VitalRecord } from "@/types";

export async function enqueueSync(item: Omit<SyncItem, "createdAt" | "status" | "seq">): Promise<void> {
  const offline = Boolean(useSession.getState().offline);
  await db.syncQueue.add({ ...item, createdAt: new Date().toISOString(), status: "pending", offline });
  if (!offline) void syncNow();
}

let running: Promise<void> | null = null;

/** Sends pending items in order. Safe to call any time; one run at a time. */
export function syncNow(): Promise<void> {
  if (running) return running;
  running = (async () => {
    try {
      while (!useSession.getState().offline) {
        const next = await db.syncQueue.where("status").equals("pending").first();
        if (!next) break;
        const result = await pushToServer(next);
        if (useSession.getState().offline) break; // went offline mid-flight: retry later
        if (result.ok) {
          await db.syncQueue.update(next.seq!, { status: "synced" });
        } else {
          await db.syncQueue.update(next.seq!, { status: "conflict", serverLabel: result.serverLabel, serverBy: result.serverBy });
          const { name, role } = actorNow();
          await audit({ name, role }, { action: "sync.conflict", patientId: next.patientId, resourceId: next.entityId, detail: `Server has a newer record: ${result.serverLabel}`, newValue: next.label });
        }
      }
    } finally {
      running = null;
    }
  })();
  return running;
}

function actorNow() {
  const role = useSession.getState().role;
  return { name: USERS[role], role };
}

/**
 * "Keep both": the server's record is added beside ours as its own entry,
 * with its author and time. Nothing is merged or overwritten.
 */
export async function keepBoth(seq: number): Promise<void> {
  const item = await db.syncQueue.get(seq);
  if (!item || item.status !== "conflict") return;
  if (item.entity === "vitals") {
    const server = serverVitals(item.patientId);
    await db.vitals.put(server);
  }
  await db.syncQueue.update(seq, { status: "synced" });
  await audit(actorNow(), {
    action: "sync.keep-both",
    patientId: item.patientId,
    resourceId: item.entityId,
    detail: "Conflict resolved: kept both versions",
    oldValue: item.serverLabel,
    newValue: item.label,
    confirmedBy: "tap",
  });
  void syncNow();
}

/** The other nurse's 14:00 set that the simulated server already holds. */
function serverVitals(patientId: string): VitalRecord {
  const at = new Date();
  at.setHours(14, 0, 0, 0);
  return {
    id: `server-${patientId}-1400`,
    patientId,
    date: at.toISOString(),
    systolic: 128,
    diastolic: 84,
    pulse: 88,
    tempF: 99.4,
    recordedBy: "Sr. Rekha Pillai",
    source: "Nurse observation, 14:00 (from server)",
  };
}

/** Going offline or online. Says it once, then the badge keeps showing it. */
export function setOffline(offline: boolean) {
  const s = useSession.getState();
  if (Boolean(s.offline) === offline) return;
  s.set({ offline });
  if (!offline) void syncNow();
}
