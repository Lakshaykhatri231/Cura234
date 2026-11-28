"use client";

import { useEffect, useState } from "react";
import { SCENARIOS } from "@/data/scenarios";
import { resetDemoData } from "@/lib/db/dexie";
import { setOffline } from "@/lib/sync/queue";
import { currentScenario, playAll, playStep, resetScenario, setAdvanceMode, setDemo, stopPlayback, usePlayer } from "@/voice/scenario";
import { useSession } from "@/voice/session";
import { useDockOffset } from "@/components/StatusTray";

/** What is real in this prototype and what is simulated. Shown to judges as is. */
const CAPABILITIES: [string, "Real" | "Simulated" | "Real + fallback" | "Heuristic", string][] = [
  ["Speech to text (en-IN, hi-IN)", "Real", "Browser Web Speech API; needs Chrome/Edge and internet"],
  ["Spoken replies", "Real", "speechSynthesis, always mirrored on screen"],
  ["Mic level ring", "Real", "getUserMedia + AnalyserNode, noise suppression on"],
  ["Command grammar (EN/Hindi/Hinglish)", "Real", "Deterministic rules, no model in the command path"],
  ["Notes structuring", "Real + fallback", "LLM when a key is set; built-in rule parser otherwise"],
  ["Grounding + medicine safety", "Real", "Every line needs a source; sound-alikes and dose gaps become questions"],
  ["Per-word confidence", "Simulated", "Browsers give one score per phrase; scripted per word in Demo mode"],
  ["Speaker labels", "Heuristic", "Cue words in Live mode, scripted in Demo mode; tap to correct"],
  ["“Hey Cura” wake word", "Heuristic", "Matched in the recogniser’s text; tap the mic is primary"],
  ["Server sync + conflicts", "Simulated", "Mock server with latency and one seeded conflict per patient"],
];

export function DevPanel() {
  const [open, setOpen] = useState(false);
  const demo = useSession((s) => Boolean(s.demo));
  const offline = useSession((s) => Boolean(s.offline));
  const model = useSession((s) => s.model);
  const { scenarioId, index, mode, playing } = usePlayer();
  const sc = currentScenario();
  const dockOffset = useDockOffset();

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("demo")) {
      setDemo(true);
      setOpen(true);
    }
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === ".") {
        e.preventDefault();
        setOpen((o) => !o);
        return;
      }
      // A presenter's clicker sends → or PageDown: one scripted line each.
      const typing = e.target instanceof HTMLElement && (e.target.closest("input, textarea, select, [contenteditable]") !== null);
      if (!typing && useSession.getState().demo && (e.key === "ArrowRight" || e.key === "PageDown")) {
        e.preventDefault();
        if (!usePlayer.getState().playing) void playStep();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!open) {
    return demo ? (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="no-print dock-material fixed left-3 z-40 rounded-full border border-graphite px-3 py-1.5 text-sm font-semibold tabular-nums"
        style={{ bottom: dockOffset }}
        title="Demo controls (Ctrl + .)"
      >
        Demo · {index}/{sc.steps.length}
      </button>
    ) : null;
  }

  const next = sc.steps[index];

  return (
    <aside aria-label="Developer panel" className="no-print rise-in fixed left-3 top-3 z-40 flex max-h-[calc(100vh-1.5rem)] w-[min(27rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-lg border border-graphite bg-sheet shadow-xl">
      <header className="flex items-center gap-2 border-b border-rule px-3 py-2">
        <h2 className="display text-lg font-semibold">Dev panel</h2>
        <span className="text-xs text-muted">Ctrl + .</span>
        <button type="button" onClick={() => setOpen(false)} className="ml-auto rounded px-2 py-1 text-sm hover:bg-ink-soft">
          Close
        </button>
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto px-3 py-3 text-sm">
        <section>
          <label className="flex items-center gap-2 font-semibold">
            <input type="checkbox" checked={demo} onChange={(e) => setDemo(e.target.checked)} className="h-4 w-4" />
            Demo mode (scripted lines through the real pipeline)
          </label>
          {demo && (
            <div className="mt-2 space-y-2">
              <label className="block">
                <span className="text-muted">Scenario</span>
                <select value={scenarioId} onChange={(e) => resetScenario(e.target.value)} className="mt-0.5 block w-full rounded border border-rule bg-white px-2 py-1.5">
                  {SCENARIOS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="How lines advance">
                {(
                  [
                    ["step", "Step (→)"],
                    ["voice", "When I stop talking"],
                    ["auto", "Auto-play"],
                  ] as const
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={mode === m}
                    onClick={() => (m === "auto" ? void playAll() : setAdvanceMode(m))}
                    className={`rounded border px-2.5 py-1.5 ${mode === m ? "border-ink bg-ink-soft font-semibold text-ink" : "border-rule"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {mode === "voice" && <p className="text-muted">Turn the mic on, then say each line. The scripted text appears when you pause.</p>}
              <div className="flex gap-2">
                <button type="button" disabled={playing || !next} onClick={() => void playStep()} className="rounded bg-graphite px-3 py-1.5 font-semibold text-white disabled:opacity-40">
                  Play next line
                </button>
                {mode === "auto" && (
                  <button type="button" onClick={stopPlayback} className="rounded border border-graphite px-3 py-1.5">
                    Stop
                  </button>
                )}
                <button type="button" onClick={() => resetScenario()} className="rounded border border-rule px-3 py-1.5">
                  Restart script
                </button>
              </div>
              <ol className="max-h-56 overflow-y-auto rounded border border-rule bg-paper">
                {sc.steps.map((st, i) => (
                  <li key={i} className={`grid grid-cols-[1.8rem_1fr] gap-1 px-2 py-1 ${i === index ? "bg-ink-soft" : ""} ${i < index ? "text-muted" : ""}`}>
                    <span className="tabular-nums">{i + 1}</span>
                    <span>
                      {st.silenceMs ? <em className="not-italic font-semibold">[stay silent {st.silenceMs / 1000} s]</em> : `“${st.say}”`}
                      {st.cue && <span className="block text-xs text-muted">{st.cue}</span>}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </section>

        <section className="space-y-2">
          <label className="flex items-center gap-2 font-semibold">
            <input type="checkbox" checked={offline} onChange={(e) => setOffline(e.target.checked)} className="h-4 w-4" />
            Simulate offline
          </label>
          <button
            type="button"
            onClick={async () => {
              await resetDemoData();
              window.location.reload();
            }}
            className="rounded border border-stamp px-3 py-1.5 text-stamp"
          >
            Reset demo data
          </button>
          <p className="text-muted">Notes model: {model ?? "checking…"}</p>
        </section>

        <section>
          <h3 className="font-semibold">What is real in this prototype</h3>
          <table className="mt-1 w-full text-left text-xs">
            <tbody>
              {CAPABILITIES.map(([what, status, how]) => (
                <tr key={what} className="border-t border-rule align-top">
                  <th scope="row" className="py-1 pr-2 font-medium">{what}</th>
                  <td className={`py-1 pr-2 font-semibold ${status === "Real" ? "text-register" : status === "Simulated" ? "text-amber" : ""}`}>{status}</td>
                  <td className="py-1 text-muted">{how}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </aside>
  );
}
