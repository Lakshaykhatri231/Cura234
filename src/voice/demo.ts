// Demo mode player. Emits the scripted lines word by word as interim text, then hands
// the final line to the same engine as live speech. Three ways to advance: the Next
// button (or the right arrow key), auto-play, or voice-keyed (the presenter actually
// says the line and the script advances when the mic hears them stop).
"use client";
import { DEMO, type ScenarioStep } from "@/data/scenario";
import { useSession } from "./session";
import { bindNavigatorForDemo } from "./demoNav";
import { chime, meter } from "./audio";
import { handleUtterance, login, setOffline } from "./engine";
import { stripWake } from "./commands";
import { db } from "@/lib/db/dexie";
import { keepBoth } from "@/lib/db/repos";

const S = () => useSession.getState();
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function nextStep(): ScenarioStep | undefined {
  return DEMO[S().demoIndex];
}

async function runAction(step: ScenarioStep) {
  const s = S();
  switch (step.action) {
    case "role:nurse":
      return login("nurse");
    case "offline:on":
      return setOffline(true);
    case "offline:off":
      return setOffline(false);
    case "wait":
      return wait(step.waitMs ?? 1000);
    case "keep-both": {
      const item = (await db.syncQueue.where("status").equals("conflict").toArray())[0];
      if (item && s.user) await keepBoth(item, s.user, await db.patients.get(item.patientId));
      return;
    }
    case "nav:/audit":
      return bindNavigatorForDemo.go("/audit");
  }
}

async function waitUntilQuiet(maxMs = 15000) {
  const t0 = Date.now();
  await wait(250);
  while (Date.now() - t0 < maxMs && (S().speaking || S().mode === "processing")) await wait(120);
}

/** Plays the next scripted step. Safe to call repeatedly: it ignores calls while busy. */
export async function demoNext(): Promise<void> {
  const s = S();
  const step = DEMO[s.demoIndex];
  if (!step || s.demoBusy) return;
  s.set({ demoBusy: true, demoIndex: s.demoIndex + 1 });
  try {
    if (step.action) {
      await runAction(step);
    } else if (step.say) {
      if (stripWake(step.say).wake) chime();
      const words = step.say.split(" ");
      for (let i = 0; i < words.length; i++) {
        S().set({ interim: words.slice(0, i + 1).join(" ") });
        if (!meter.running) meter.push(0.25 + Math.random() * 0.5);
        await wait(110);
      }
      if (!meter.running) meter.push(0);
      S().set({ interim: "" });
      await handleUtterance({ text: step.say, method: "voice", conf: 0.93, alts: step.alts, speaker: step.speaker, side: step.side, lowConf: step.lowConf, scripted: true });
    }
  } finally {
    S().set({ demoBusy: false });
  }
  if (S().demoAuto) {
    await waitUntilQuiet();
    if (step.action !== "wait") await wait(step.waitMs ?? 700);
    if (S().demoAuto) void demoNext();
  }
}

export function demoReset() {
  S().set({ demoIndex: 0, demoAuto: false });
}

export function demoToggleAuto() {
  const on = !S().demoAuto;
  S().set({ demoAuto: on });
  if (on) void demoNext();
}
