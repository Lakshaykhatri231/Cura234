// A pretend hospital server, so sync, latency and conflicts can be shown
// without a backend. Simulated, and labelled so in the Dev panel.

import type { SyncItem } from "@/types";

export type PushResult = { ok: true } | { ok: false; serverLabel: string; serverBy: string };

/** Each patient's first offline vitals write meets a newer set another nurse saved. Once per page load. */
const conflictShown = new Set<string>();

export async function pushToServer(item: SyncItem): Promise<PushResult> {
  await new Promise((r) => setTimeout(r, 300 + Math.random() * 600));
  if (item.entity === "vitals" && item.offline && !conflictShown.has(item.patientId)) {
    conflictShown.add(item.patientId);
    return { ok: false, serverLabel: "Vitals at 14:00: BP 128/84 mmHg, pulse 88, temperature 99.4°F", serverBy: "Sr. Rekha Pillai" };
  }
  return { ok: true };
}
