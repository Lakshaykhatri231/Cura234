// Demo mode. Plays a scripted scenario into the same pipeline as the
// recogniser: interim words appear one by one in grey, then the final line
// goes to handleUtterance() with its confidence and speaker. The engine,
// safety layer and confirmations are exactly the ones live speech uses.
//
// Three ways to advance:
//   step   → the presenter presses → / PageDown (or a clicker), one line at a time
//   auto   → plays through on its own
//   voice  → the presenter actually says each line; when they stop talking
//            (mic level, not recognition) the scripted line appears

import { create } from "zustand";
import { SCENARIOS, type Scenario, type ScenarioStep } from "@/data/scenarios";
import { handleUtterance, setLineHint, stopMic } from "@/voice/engine";
import { onSpeechEnd } from "@/voice/meter";
import { useSession } from "@/voice/session";

export type AdvanceMode = "step" | "auto" | "voice";

interface PlayerState {
  scenarioId: string;
  index: number;
  mode: AdvanceMode;
  playing: boolean;
  set: (p: Partial<PlayerState>) => void;
}

export const usePlayer = create<PlayerState>((set) => ({
  scenarioId: SCENARIOS[0].id,
  index: 0,
  mode: "step",
  playing: false,
  set: (p) => set(p),
}));

const P = () => usePlayer.getState();
export const currentScenario = (): Scenario => SCENARIOS.find((s) => s.id === P().scenarioId) ?? SCENARIOS[0];

const WORD_MS = 180;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The per-word confidences the recogniser would have reported. */
function wordsFor(step: ScenarioStep) {
  return step.say.split(/\s+/).filter(Boolean).map((w) => {
    const bare = w.replace(/[.,?!]/g, "");
    const low = step.low?.[bare];
    return low ? { w, conf: low.conf, alts: low.alts } : { w, conf: 0.95 };
  });
}

let stopRequested = false;

/** Plays one step. Resolves when Cura has finished replying to it. */
export async function playStep(): Promise<boolean> {
  const sc = currentScenario();
  const step = sc.steps[P().index];
  if (!step) return false;
  P().set({ index: P().index + 1, playing: true });
  const session = useSession.getState();
  try {
    if (step.silenceMs) {
      await sleep(step.silenceMs);
      return true;
    }
    const words = step.say.split(/\s+/);
    for (let i = 1; i <= words.length; i++) {
      session.set({ interim: words.slice(0, i).join(" ") });
      await sleep(WORD_MS);
    }
    session.set({ interim: "" });
    const perWord = wordsFor(step);
    const lineConf = step.conf ?? Math.min(0.94, ...perWord.map((w) => w.conf));
    setLineHint({ speaker: step.speaker, words: step.low ? perWord : undefined });
    await handleUtterance(step.say, lineConf, "voice");
    setLineHint(null);
    return true;
  } finally {
    P().set({ playing: false });
  }
}

/** Plays the rest of the scenario on its own. */
export async function playAll() {
  stopRequested = false;
  P().set({ mode: "auto" });
  while (!stopRequested && (await playStep())) await sleep(700);
}

export function stopPlayback() {
  stopRequested = true;
  P().set({ mode: "step" });
}

export function resetScenario(id?: string) {
  stopPlayback();
  const sc = SCENARIOS.find((s) => s.id === id) ?? currentScenario();
  P().set({ scenarioId: sc.id, index: 0 });
  useSession.getState().set({ role: sc.role, interim: "" });
}

let unlistenVoice: (() => void) | null = null;

/** Voice-keyed: each time the presenter finishes speaking a line, the scripted one appears. */
export function setAdvanceMode(mode: AdvanceMode) {
  unlistenVoice?.();
  unlistenVoice = null;
  if (mode !== "auto") stopRequested = true;
  P().set({ mode });
  if (mode === "voice") {
    unlistenVoice = onSpeechEnd(() => {
      if (!P().playing) void playStep();
    });
  }
}

export function setDemo(on: boolean) {
  const s = useSession.getState();
  // Never mix scripted and live input: the mic restarts in the new mode on the next tap.
  if (s.micOn) stopMic();
  s.set({ demo: on, interim: "" });
  if (!on) setAdvanceMode("step");
}
