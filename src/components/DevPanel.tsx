"use client";
// Dev panel (5 taps on the logo, or Ctrl+.). Shows honestly what is real and what is
// simulated, and holds the switches a presenter needs.
import { useEffect, useState } from "react";
import { useSession } from "@/voice/session";
import { setOffline } from "@/voice/engine";
import { demoReset } from "@/voice/demo";
import { CAPABILITIES } from "@/lib/capabilities";
import { resetDatabase } from "@/lib/db/dexie";
import { seedConflict } from "@/lib/db/sync";
import { Sheet, Toggle, btn } from "./ui";

export function DevPanel() {
  const s = useSession();
  const [status, setStatus] = useState<{ keySet: boolean; model: string | null } | null>(null);
  useEffect(() => {
    fetch("/api/status").then((r) => r.json()).then(setStatus).catch(() => setStatus(null));
  }, []);

  return (
    <Sheet title="Dev panel" wide onClose={() => s.set({ devOpen: false })}>
      <p className="mb-4 text-base text-ink-2">
        Notes model: {status ? (status.keySet ? `LLM (${status.model})` : "simulated rule parser · LLM key not set") : "status unavailable"}. The grounding and safety layer runs either way.
      </p>
      <Toggle label="Demo mode" hint="Scripted speech through the same pipeline as live voice." checked={s.settings.demo} onChange={(v) => s.setSettings({ demo: v })} />
      <Toggle label="Voice-keyed demo" hint="Say the line yourself; the script advances when you stop speaking." checked={s.settings.voiceKeyed} onChange={(v) => s.setSettings({ voiceKeyed: v })} />
      <Toggle label="Simulate offline" hint="Writes stay on this device and queue for sync." checked={s.settings.simulateOffline} onChange={(v) => setOffline(v)} />
      <Toggle label="Force simulated model" hint="Skip the LLM even when a key is set." checked={s.settings.forceMock} onChange={(v) => s.setSettings({ forceMock: v })} />
      <Toggle label="Show line ids" checked={s.settings.showLineIds} onChange={(v) => s.setSettings({ showLineIds: v })} />
      <label className="flex min-h-12 items-center justify-between gap-4 border-b border-line py-2">
        <span className="font-medium">Low-confidence threshold</span>
        <span className="flex items-center gap-3">
          <input type="range" min={0.5} max={0.95} step={0.05} value={s.settings.threshold} onChange={(e) => s.setSettings({ threshold: Number(e.target.value) })} className="accent-[var(--accent)]" />
          <span className="mono w-12 text-right">{Math.round(s.settings.threshold * 100)}%</span>
        </span>
      </label>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className={btn.secondary} onClick={() => void seedConflict()}>
          Seed a sync conflict
        </button>
        <button type="button" className={btn.secondary} onClick={demoReset}>
          Restart demo script
        </button>
        <button
          type="button"
          className={btn.secondary}
          onClick={async () => {
            await resetDatabase();
            localStorage.removeItem("cura-session");
            window.location.reload();
          }}
        >
          Reset database on this device
        </button>
      </div>

      <h3 className="label mt-8 mb-2">What is real in this prototype</h3>
      <table className="w-full text-left text-base">
        <thead>
          <tr className="border-b border-ink">
            <th className="py-1 pr-3 font-semibold">Capability</th>
            <th className="py-1 pr-3 font-semibold">Status</th>
            <th className="py-1 font-semibold">How</th>
          </tr>
        </thead>
        <tbody>
          {CAPABILITIES.map((c) => (
            <tr key={c.name} className="border-b border-line align-top">
              <td className="py-1.5 pr-3 font-medium">{c.name}</td>
              <td className="py-1.5 pr-3 whitespace-nowrap">{c.status}</td>
              <td className="py-1.5 text-ink-2">{c.how}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Sheet>
  );
}
