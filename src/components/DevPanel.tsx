"use client";
// Dev panel (5 taps on the logo, or Ctrl+.). Shows honestly what is real and what is
// simulated, and holds the switches a presenter needs.
import { useEffect, useState } from "react";
import { useSession } from "@/voice/session";
import { setOffline } from "@/voice/engine";
import { demoReset } from "@/voice/demo";
import { resetDatabase } from "@/lib/db/dexie";
import { seedConflict } from "@/lib/db/sync";
import { Sheet, Toggle, btn } from "./ui";
import { Pipeline, STAGES, engineLabel, type StageId, type StageState } from "./Pipeline";
import { Capabilities } from "./Showcase";

const ALL_DONE = Object.fromEntries(STAGES.map((st) => [st.id, "done"])) as Record<StageId, StageState>;

export function DevPanel() {
  const s = useSession();
  const [status, setStatus] = useState<{ keySet: boolean; model: string | null } | null>(null);
  useEffect(() => {
    fetch("/api/status").then((r) => r.json()).then(setStatus).catch(() => setStatus(null));
  }, []);

  return (
    <Sheet title="Engine room" wide onClose={() => s.set({ devOpen: false })}>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-semibold ${status?.keySet ? "border-ok/40 text-ok" : "border-saffron/45 text-saffron"}`}>
          <span className="size-1.5 rounded-full bg-current" />
          {status ? engineLabel(status) : "status unavailable"}
          {status && !status.keySet ? " · LLM key not set" : ""}
        </span>
        <span className="text-sm text-ink-3">The grounding and safety layer runs after either one.</span>
      </div>
      <div className="panel mb-6 p-4">
        <Pipeline state={ALL_DONE} engine={status ? engineLabel(status) : undefined} />
      </div>
      <h3 className="label mb-1">Presenter switches</h3>
      <Toggle label="Demo mode" hint="Scripted speech through the same pipeline as live voice." checked={s.settings.demo} onChange={(v) => s.setSettings({ demo: v })} />
      <Toggle label="Voice-keyed demo" hint="Say the line yourself; the script advances when you stop speaking." checked={s.settings.voiceKeyed} onChange={(v) => s.setSettings({ voiceKeyed: v })} />
      <Toggle label="Simulate offline" hint="Writes stay on this device and queue for sync." checked={s.settings.simulateOffline} onChange={(v) => setOffline(v)} />
      <Toggle label="Force simulated model" hint="Skip the LLM even when a key is set." checked={s.settings.forceMock} onChange={(v) => s.setSettings({ forceMock: v })} />
      <Toggle label="Show line ids" checked={s.settings.showLineIds} onChange={(v) => s.setSettings({ showLineIds: v })} />
      <label className="flex min-h-12 items-center justify-between gap-4 border-b border-line py-2">
        <span className="font-medium">Low-confidence threshold</span>
        <span className="flex items-center gap-3">
          <input type="range" min={0.5} max={0.95} step={0.05} value={s.settings.threshold} onChange={(e) => s.setSettings({ threshold: Number(e.target.value) })} className="accent-[var(--accent)]" aria-label="Low-confidence threshold" />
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

      <h3 className="label mt-8 mb-3">What is real in this prototype</h3>
      <Capabilities compact />
    </Sheet>
  );
}
