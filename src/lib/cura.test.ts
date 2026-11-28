import { describe, expect, it } from "vitest";
import { answerTrend, parseHistoryQuestion } from "@/lib/history/trends";
import { parseModelReply } from "@/lib/llm/schema";
import { ground, structureSimulated } from "@/lib/llm/structure";
import { parseMedicines } from "@/lib/safety/drugs";
import { applySafety, openFlags, readBack } from "@/lib/safety/policy";
import { parseVitals, vitalsReadBack } from "@/lib/vitals/parse";
import { guessSpeaker, parseChoice, parseCommand, parseYesNo, stripWake } from "@/voice/commands";
import { buildSeed } from "@/data/seed";
import type { Speaker, TranscriptLine } from "@/types";

function lines(...texts: (string | [string, Speaker])[]): TranscriptLine[] {
  return texts.map((t, idx) => {
    const [text, speaker] = typeof t === "string" ? [t, "unclear" as Speaker] : t;
    return { idx, text, speaker, confidence: 1, at: idx };
  });
}

describe("simulated structurer", () => {
  it("turns Hinglish symptoms into clinical English", () => {
    const r = structureSimulated(lines("Bukhar teen din se hai, body ache, no cough"), []);
    expect(r.note.symptoms.map((s) => s.text)).toEqual(["Fever for 3 days", "Myalgia", "No cough"]);
    expect(r.note.chiefComplaint[0].text).toBe("Fever for 3 days");
    expect(r.note.symptoms.every((s) => s.sources[0] === 0)).toBe(true);
    expect(r.model).toBe("simulated");
  });

  it("reads Devanagari speech", () => {
    const r = structureSimulated(lines("बुखार तीन दिन से है"), []);
    expect(r.note.symptoms[0].text).toBe("Fever for 3 days");
  });

  it("drafts only medicines the doctor dictates", () => {
    const r = structureSimulated(lines("Patient ko Dolo 650 TDS dena hai", "Maine kal Crocin li thi"), []);
    expect(r.medicines.map((m) => m.name)).toEqual(["Dolo"]);
    expect(r.medicines[0]).toMatchObject({ dose: 650, unit: "mg", frequency: "three times daily", status: "draft" });
    expect(r.note.history.map((h) => h.text)).toContain("Reports taking Crocin");
  });

  it("uses the later value when a fact changes, and keeps the old one", () => {
    const r = structureSimulated(lines("bukhar teen din se hai", "nahi, bukhar paanch din se hai"), []);
    const fever = r.note.symptoms.find((s) => s.text.includes("ever"))!;
    expect(fever.sources).toEqual([0, 1]);
  });

  it("keeps side conversation out of the note", () => {
    const r = structureSimulated(lines(["Sister, isko Lasix 40 de do", "side"], "sir dard do din se hai"), []);
    expect(r.medicines).toEqual([]);
    expect(r.note.symptoms.map((s) => s.text)).toEqual(["Headache for 2 days"]);
  });

  it("records a diagnosis only when it is stated", () => {
    expect(structureSimulated(lines("bukhar hai aur khansi hai"), []).note.diagnosis).toEqual([]);
    expect(structureSimulated(lines("ye viral fever lag raha hai"), []).note.diagnosis[0].text).toBe("Viral fever");
  });

  it("captures plan and follow-up", () => {
    const r = structureSimulated(lines("CBC karwa lijiye, aaram kijiye aur paanch din baad dikhaiye"), []);
    expect(r.note.plan.map((p) => p.text)).toEqual(["Investigations: CBC", "Rest"]);
    expect(r.note.followUp[0].text).toBe("Review after 5 days");
  });
});

describe("safety layer", () => {
  it("asks about sound-alike drugs instead of choosing", () => {
    const l = lines("Losar 50 once daily");
    const { medicines } = applySafety(parseMedicines(l[0].text, 0), l);
    const flag = medicines[0].flags.find((f) => f.kind === "soundalike")!;
    expect(flag.options).toEqual(["Losar", "Lasix"]);
    expect(flag.message).toBe("Did you say Losar or Lasix?");
  });

  it("drops a medicine no transcript line mentions", () => {
    const l = lines("bukhar hai");
    const r = applySafety([{ nameAsSpoken: "Augmentin", dose: 625, unit: "mg", sources: [0] }], l);
    expect(r.medicines).toEqual([]);
    expect(r.notHeard).toEqual(["Augmentin"]);
  });

  it("flags a missing dose and frequency and blocks confirmation", () => {
    const l = lines("Pantop dena hai");
    const { medicines } = applySafety(parseMedicines(l[0].text, 0), l);
    expect(openFlags(medicines[0]).map((f) => f.kind)).toEqual(["dose-missing", "frequency-missing"]);
  });

  it("flags an unusual strength without changing it", () => {
    const l = lines("Dolo 65 BD");
    const { medicines } = applySafety(parseMedicines(l[0].text, 0), l);
    expect(medicines[0].dose).toBe(65);
    expect(medicines[0].flags.map((f) => f.kind)).toContain("dose-unusual");
    expect(medicines[0].flags.map((f) => f.kind)).toContain("unit-missing");
  });

  it("warns on a recorded allergy", () => {
    const l = lines("Augmentin 625 BD 5 din");
    const { medicines } = applySafety(parseMedicines(l[0].text, 0), l, ["Penicillin"]);
    expect(medicines[0].flags.map((f) => f.kind)).toContain("allergy");
    expect(readBack(medicines[0])).toBe("Augmentin 625 mg, twice daily, 5 days");
  });

  it("parses Hindi frequency, duration and instructions", () => {
    const [m] = parseMedicines("Augmentin 625 mg din mein do baar paanch din khane ke baad", 3);
    expect(m).toMatchObject({ dose: 625, unit: "mg", frequency: "twice daily", duration: "5 days", instructions: "after food", sources: [3] });
  });
});

describe("LLM output handling", () => {
  it("parses fenced, loosely typed JSON", () => {
    const reply = '```json\n{"chiefComplaint":"Fever","symptoms":[{"text":"Fever for 3 days","sources":[0]},"Cough"],"medicines":[{"name":"dolo","dose":"650 mg","frequency":"TDS","sources":["1"]}]}\n```';
    const p = parseModelReply(reply);
    expect(p.note.chiefComplaint).toEqual([{ text: "Fever", sources: [] }]);
    expect(p.rawMedicines[0]).toMatchObject({ dose: 650, unit: "mg", frequency: "three times daily", sources: [1] });
  });

  it("grounding removes lines with no real source", () => {
    const l = lines("bukhar teen din se hai", "Dolo 650 TDS");
    const p = parseModelReply('{"symptoms":[{"text":"Fever for 3 days","sources":[0]},{"text":"Chest pain","sources":[9]}],"diagnosis":["Malaria"],"medicines":[{"name":"Dolo","dose":650,"sources":[1]},{"name":"Azithromycin","dose":500,"sources":[1]}]}');
    const g = ground(p, l, []);
    expect(g.note.symptoms.map((s) => s.text)).toEqual(["Fever for 3 days"]);
    expect(g.note.diagnosis).toEqual([]);
    expect(g.medicines.map((m) => m.name)).toEqual(["Dolo"]);
    expect(g.notHeard).toEqual(["Chest pain", "Malaria", "Azithromycin"]);
  });
});

describe("command grammar", () => {
  it("strips the wake word", () => {
    expect(stripWake("Hey Cura, open Ramesh Sharma")).toEqual({ addressed: true, rest: "open ramesh sharma" });
    expect(stripWake("bukhar hai").addressed).toBe(false);
  });

  it("reads yes and no in Hindi and English", () => {
    for (const y of ["Haan", "haan ji", "yes", "confirm", "हाँ", "theek hai"]) expect(parseYesNo(y)).toBe("yes");
    for (const n of ["Nahi", "no", "cancel", "नहीं"]) expect(parseYesNo(n)).toBe("no");
    expect(parseYesNo("no cough and no fever since yesterday")).toBeNull();
  });

  it("parses the main commands", () => {
    expect(parseCommand("Hey Cura, open Ramesh Sharma")).toEqual({ type: "open-patient", name: "ramesh sharma" });
    expect(parseCommand("Sunita Devi ko kholo")).toEqual({ type: "open-patient", name: "sunita devi" });
    expect(parseCommand("start consultation")?.type).toBe("start-consultation");
    expect(parseCommand("Cura, end consultation")?.type).toBe("end-consultation");
    expect(parseCommand("change dose to 500 mg")).toMatchObject({ type: "change-dose", dose: 500, unit: "mg" });
    expect(parseCommand("Augmentin ka dose 625 kar do")).toMatchObject({ type: "change-dose", dose: 625, drug: "Augmentin" });
    expect(parseCommand("make it twice daily")).toMatchObject({ type: "change-frequency", frequency: "twice daily" });
    expect(parseCommand("remove Pantop")).toEqual({ type: "remove-medicine", drug: "Pantop" });
    expect(parseCommand("undo")?.type).toBe("undo");
    expect(parseCommand("approve")?.type).toBe("approve");
    expect(parseCommand("next patient")?.type).toBe("next-patient");
    expect(parseCommand("print prescription")?.type).toBe("print");
    expect(parseCommand("read in Hindi")?.type).toBe("read-hindi");
  });

  it("tells a history question from a vitals dictation", () => {
    expect(parseCommand("How has BP changed over six months?")).toMatchObject({ type: "history-question", query: { metric: "bp", months: 6 } });
    expect(parseCommand("Record BP 130 over 85, temperature 99, pulse 82")).toMatchObject({ type: "vitals", vitals: { systolic: 130, diastolic: 85, tempF: 99, pulse: 82 } });
  });

  it("picks a sound-alike option by name or position", () => {
    expect(parseChoice("Losar", ["Losar", "Lasix"])).toBe("Losar");
    expect(parseChoice("lasix bola tha", ["Losar", "Lasix"])).toBe("Lasix");
    expect(parseChoice("doosra", ["Losar", "Lasix"])).toBe("Lasix");
    expect(parseChoice("pata nahi", ["Losar", "Lasix"])).toBeNull();
  });

  it("guesses the speaker conservatively", () => {
    expect(guessSpeaker("mujhe teen din se bukhar hai")).toBe("patient");
    expect(guessSpeaker("Dolo 650 TDS dena hai")).toBe("doctor");
    expect(guessSpeaker("Sister, agla patient bhejo")).toBe("side");
  });
});

describe("vitals", () => {
  it("reads back what was said", () => {
    const v = parseVitals("Record BP 130 over 85, temperature 99, pulse 82");
    expect(v.issues).toEqual([]);
    expect(vitalsReadBack(v)).toBe("BP 130/85 mmHg, temperature 99°F, pulse 82 per minute");
  });

  it("asks to repeat only the part that cannot be right", () => {
    expect(parseVitals("BP 85 over 130, pulse 82").issues).toEqual(["BP"]);
    expect(parseVitals("BP 130 over 85, pulse 820").issues).toEqual(["pulse"]);
  });
});

describe("history answers", () => {
  const now = new Date(2026, 10, 28);
  const seed = buildSeed(now);
  const of = (id: string) => ({ v: seed.vitals.filter((x) => x.patientId === id), l: seed.labs.filter((x) => x.patientId === id) });

  it("answers the BP question from the records", () => {
    const { v, l } = of("P-1001");
    const a = answerTrend(parseHistoryQuestion("How has BP changed over six months?")!, v, l, now);
    expect(a.text).toBe("BP rose from 128/82 in May to 142/90 in October. Chart on screen.");
    expect(a.points).toHaveLength(6);
    expect(a.points.every((p) => p.source.startsWith("OPD visit"))).toBe(true);
  });

  it("says so when the data is missing", () => {
    const { v, l } = of("P-1002");
    expect(answerTrend({ metric: "hba1c", months: 6 }, v, l, now).text).toBe("Not found in records.");
  });

  it("has two patients named Ramesh Sharma", () => {
    expect(seed.patients.filter((p) => p.name === "Ramesh Sharma")).toHaveLength(2);
  });
});
