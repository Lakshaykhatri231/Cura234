"use client";
// What is real and what is simulated in this prototype, for the engine room (Ctrl+.).
import { CAPABILITIES, type CapStatus } from "@/lib/capabilities";

const STATUS_TONE: Record<CapStatus, string> = {
  Real: "text-ok",
  "Real with fallback": "text-accent",
  "Partly simulated": "text-amber-ink",
  Simulated: "text-saffron",
  Hardcoded: "text-ink-3",
};

export function Capabilities() {
  return (
    <ul className="divide-y divide-line rounded-xl border border-line">
      {CAPABILITIES.map((c) => (
        <li key={c.name} className="grid gap-x-4 px-3 py-2 sm:grid-cols-[1fr_auto]" title={c.how}>
          <span className="text-sm font-medium">{c.name}</span>
          <span className={`font-mono text-[0.65rem] font-semibold tracking-wide uppercase ${STATUS_TONE[c.status]}`}>● {c.status}</span>
        </li>
      ))}
    </ul>
  );
}
