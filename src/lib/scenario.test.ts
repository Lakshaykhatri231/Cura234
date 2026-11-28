// The demo script must work on the real pipeline, not only on stage.
// These tests feed the scripted consultation through the same structurer
// and command grammar that live speech uses.

import { describe, expect, it } from "vitest";
import { SCENARIOS } from "@/data/scenarios";
import { structureSimulated } from "@/lib/llm/structure";
import { parseCommand, parseYesNo } from "@/voice/commands";
import type { TranscriptLine } from "@/types";

const opd = SCENARIOS.find((s) => s.id === "opd")!;
const start = opd.steps.findIndex((s) => s.say === "Start consultation") + 1;
const end = opd.steps.findIndex((s) => s.say === "Cura, end consultation");
const dialogue: TranscriptLine[] = opd.steps.slice(start, end).map((s, idx) => ({
  idx,
  text: s.say,
  speaker: s.speaker ?? "unclear",
  confidence: 0.94,
  at: idx,
}));

describe("demo consultation through the simulated structurer", () => {
  const r = structureSimulated(dialogue, []);

  it("updates fever 3 → 5 days and keeps the old value", () => {
    const fever = r.note.symptoms.find((s) => s.text.startsWith("Fever"));
    expect(fever?.text).toBe("Fever for 5 days");
    expect(fever?.changedFrom).toBe("Fever for 3 days");
  });

  it("records the negated cough, and the doctor's question is not a finding", () => {
    const cough = r.note.symptoms.find((s) => s.text === "No cough");
    expect(cough).toBeDefined();
    expect(cough?.changedFrom).toBeUndefined();
    expect(cough?.sources).toEqual([3]);
  });

  it("keeps the side conversation out of every note line", () => {
    const side = dialogue.filter((l) => l.speaker === "side").map((l) => l.idx);
    expect(side.length).toBe(2);
    for (const items of Object.values(r.note)) {
      for (const item of items) expect(item.sources.some((i) => side.includes(i))).toBe(false);
    }
    expect(JSON.stringify(r.note)).not.toMatch(/platelet|lakh/i);
  });

  it("drafts exactly the two dictated medicines, Augmentin at 625 as heard", () => {
    expect(r.medicines.map((m) => m.name).sort()).toEqual(["Augmentin", "Dolo"].sort());
    const aug = r.medicines.find((m) => m.name === "Augmentin")!;
    expect(aug.dose).toBe(625);
    expect(aug.status).toBe("draft");
  });

  it("keeps the diagnosis as stated", () => {
    expect(r.note.diagnosis.map((d) => d.text.toLowerCase()).join(" ")).toMatch(/viral fever/);
  });
});

describe("new commands", () => {
  it("asks for pending items", () => {
    expect(parseCommand("What's pending?")?.type).toBe("pending");
    expect(parseCommand("kya baaki hai")?.type).toBe("pending");
  });

  it("answers record questions from records", () => {
    expect(parseCommand("Any ECG?")).toEqual({ type: "fact-question", topic: "ECG" });
    expect(parseCommand("allergies?")).toEqual({ type: "fact-question", topic: "allergies" });
  });

  it("still reads history trends and approvals", () => {
    expect(parseCommand("How has BP changed over six months?")?.type).toBe("history-question");
    expect(parseCommand("Approve prescription")?.type).toBe("approve");
    expect(parseCommand("Cura, back to patient")?.type).toBe("resume");
  });

  it("every scripted answer step is a yes or a known command", () => {
    for (const sc of SCENARIOS) {
      sc.steps.forEach((s, i) => {
        const inConsult = sc.id === "opd" && i >= start && i < end;
        if (inConsult || s.silenceMs || /^\d+$/.test(s.say) || s.say === "Losar") return;
        expect(parseYesNo(s.say) ?? parseCommand(s.say), `${sc.id} step ${i + 1}: ${s.say}`).not.toBeNull();
      });
    }
  });
});
