import { describe, expect, it } from "vitest";
import type { TranscriptLine } from "@/types";
import { normalize, parseDuration, parseFrequency, stripFillers, wordsToNumbers } from "@/lib/nlp/normalize";
import { parseVitals, implausible, rangeFlag } from "@/lib/vitals/parse";
import { simulateNote, symptomSummary, parseMedParts } from "@/lib/llm/simulated";
import { groundNote } from "@/lib/llm/structure";
import { approvalBlock, can, medFlags } from "@/lib/safety/policy";
import { parseIntent, stripWake, yesNo } from "@/voice/commands";
import { answerFact, answerTrend, alertsFor, METRICS } from "@/lib/history/trends";
import { scoreWords } from "@/lib/nlp/confidence";
import { medLine, reply, vitalsLine } from "@/lib/i18n/replies";
import { drugByBrand, lasaPartner } from "@/data/drugs";
import { ENCOUNTERS, PATIENTS, REPORTS } from "@/data/seed";
import { DEMO } from "@/data/scenario";

const meta = { patientId: "CUR-1042", encounterId: "ENC-T" };
function lines(...rows: [TranscriptLine["speaker"], string, ("side" | "consult")?][]): TranscriptLine[] {
  return rows.map(([speaker, text, channel], i) => ({ id: `L${i + 1}`, speaker, channel: channel ?? "consult", text, words: scoreWords(text, 0.93), at: i }));
}
const demoLines = () => {
  const start = DEMO.findIndex((s) => s.say === "Start consultation") + 1;
  const end = DEMO.findIndex((s) => s.say === "End consultation");
  return DEMO.slice(start, end).map((s, i): TranscriptLine => ({
    id: `L${i + 1}`, speaker: s.speaker!, channel: s.side ? "side" : "consult", text: s.say!, words: scoreWords(s.say!, 0.93, s.lowConf), at: i,
  }));
};

describe("normalisation", () => {
  it("converts English and Hindi number words", () => {
    expect(wordsToNumbers("ek sau tees")).toBe("130");
    expect(wordsToNumbers("teen din se")).toBe("3 din se");
    expect(wordsToNumbers("fifty-four")).toBe("54");
    expect(wordsToNumbers("six fifty")).toBe("650");
    expect(wordsToNumbers("one lakh twenty thousand")).toBe("120000");
    expect(wordsToNumbers("paanch din ho gaye")).toBe("5 din ho gaye");
    expect(wordsToNumbers("for three days.")).toBe("for 3 days.");
  });
  it("does not turn ordinary words into numbers", () => {
    expect(wordsToNumbers("do a CBC")).toBe("do a CBC");
    expect(wordsToNumbers("khaane ke saath lena")).toBe("khaane ke saath lena");
    expect(wordsToNumbers("do baar")).toBe("2 baar");
  });
  it("always keeps decimals explicit", () => {
    expect(wordsToNumbers("point five mg")).toBe("0.5 mg");
    expect(wordsToNumbers("zero point five")).toBe("0.5");
    expect(wordsToNumbers("aadha tablet")).toBe("0.5 tablet");
  });
  it("normalises BP phrasings", () => {
    expect(normalize("BP 130 over 85")).toBe("BP 130/85");
    expect(normalize("BP ek sau tees bata pachaasi")).toBe("BP 130/85");
    expect(normalize("130 by 85")).toBe("130/85");
  });
  it("parses frequencies and durations", () => {
    expect(parseFrequency("din mein 2 baar")).toBe("BD");
    expect(parseFrequency("make it TDS")).toBe("TDS");
    expect(parseFrequency("once daily")).toBe("OD");
    expect(parseDuration("3 din se")).toBe("3 days");
    expect(parseDuration(normalize("do hafte"))).toBe("14 days");
    expect(parseDuration(normalize("ek mahina"))).toBe("1 month");
  });
  it("removes fillers but never negations", () => {
    expect(stripFillers("um, matlab bukhar hai")).toBe("Bukhar hai");
    expect(stripFillers("Nahi, cough nahi hai")).toBe("Nahi, cough nahi hai");
    expect(stripFillers("Haan")).toBe("Haan");
  });
});

describe("vitals", () => {
  it("parses the nurse demo line", () => {
    expect(parseVitals("Record BP 130 over 85, temperature 99, pulse 82")).toEqual([
      { kind: "BP", value: "130/85", unit: "mmHg" },
      { kind: "Temp", value: "99", unit: "°F" },
      { kind: "Pulse", value: "82", unit: "/min" },
    ]);
    expect(vitalsLine(parseVitals("Record BP 130 over 85, temperature 99, pulse 82"), "en")).toBe("BP 130/85 mmHg, temperature 99°F, pulse 82 per minute");
    expect(parseVitals("Record SpO2 96")).toEqual([{ kind: "SpO2", value: "96", unit: "%" }]);
    expect(parseVitals("temperature 38.5")[0].unit).toBe("°C");
  });
  it("asks to repeat only an impossible reading", () => {
    expect(implausible(parseVitals("BP 1300 over 85"))).toBe(undefined); // not parsed at all
    expect(implausible([{ kind: "SpO2", value: "196", unit: "%" }])).toBe("SpO2");
    expect(implausible(parseVitals("BP 130 over 85, pulse 82"))).toBe(undefined);
  });
  it("flags out-of-range values as plain text, not a diagnosis", () => {
    expect(rangeFlag({ kind: "SpO2", value: "91", unit: "%" })).toBe("SpO2 91 · below 94");
    expect(rangeFlag({ kind: "SpO2", value: "97", unit: "%" })).toBeUndefined();
  });
});

describe("simulated model", () => {
  it("turns Hinglish into the expected note line", () => {
    const note = simulateNote(lines(["patient", "Bukhar teen din se hai, body ache, no cough"]), meta);
    expect(symptomSummary(note.symptoms)).toBe("Fever for 3 days, myalgia, no cough.");
  });
  it("structures the demo consultation", () => {
    const all = demoLines();
    const note = groundNote(simulateNote(all, meta), all, meta);
    const fever = note.symptoms.find((s) => s.name === "Fever")!;
    expect(fever.duration).toBe("5 days");
    expect(fever.was).toBe("3 days");
    expect(note.symptoms.find((s) => s.name === "Cough")?.negated).toBe(true);
    expect(note.symptoms.map((s) => s.name)).toEqual(["Fever", "Myalgia", "Cough"]);
    expect(note.vitals).toMatchObject([{ kind: "Temp", value: "101", unit: "°F" }]);
    expect(note.examination.map((e) => e.text)).toEqual(["Throat congested", "Chest clear"]);
    expect(note.diagnosisAsStated.map((d) => d.text)).toEqual(["Viral fever with acute pharyngitis"]);
    expect(note.medications.map((m) => [m.brand, m.strength, m.frequency, m.duration])).toEqual([
      ["Dolo", "650 mg", "TDS", "3 days"],
      ["Augmentin", "625 mg", "BD", "5 days"],
    ]);
    expect(note.medications[0].generic).toBe("paracetamol");
    expect(note.medications[1].flags).toContain("LOW_CONFIDENCE");
    expect(note.investigations.map((t) => t.test)).toEqual(["CBC"]);
    expect(note.followUp?.interval).toBe("5 days");
    expect(note.chiefComplaint[0].text).toBe("Fever for 5 days");
    expect(approvalBlock(note.medications)).toBeUndefined();
  });
  it("keeps side conversation out of the note", () => {
    const all = demoLines();
    const note = groundNote(simulateNote(all, meta), all, meta);
    expect(note.excludedLines).toEqual(["L6", "L7"]);
    const cited = JSON.stringify(note).match(/"L\d+"/g)!.filter((id) => id === '"L6"' || id === '"L7"');
    expect(cited.length).toBe(2); // only in excludedLines
    expect(JSON.stringify(note)).not.toMatch(/platelet|120000/i);
  });
  it("does not treat the doctor's question as a symptom", () => {
    const note = simulateNote(lines(["doctor", "Khansi hai"], ["patient", "Nahi"]), meta);
    expect(note.symptoms).toEqual([]);
  });
  it("never applies a changed medicine by itself", () => {
    const all = lines(["doctor", "Augmentin 625 BD for five days."], ["doctor", "Augmentin 500 mg."]);
    const note = groundNote(simulateNote(all, meta), all, meta);
    expect(note.medications).toHaveLength(1);
    expect(note.medications[0].strength).toBe("625 mg");
    expect(note.medications[0].pendingChange).toMatchObject({ field: "strength", to: "500 mg" });
    expect(approvalBlock(note.medications)).toBeDefined();
  });
  it("leaves unspoken parts missing", () => {
    expect(parseMedParts("pantop 40", drugByBrand("Pantop"), "pantop")).toEqual({ strength: "40 mg", frequency: undefined, duration: undefined, timing: undefined });
    const all = lines(["doctor", "Augmentin de dijiye."]);
    const note = groundNote(simulateNote(all, meta), all, meta);
    const m = note.medications[0];
    expect([m.brand, m.strength, m.frequency, m.duration]).toEqual(["Augmentin", undefined, undefined, undefined]);
    expect(note.medications[0].flags).toEqual(expect.arrayContaining(["MISSING_STRENGTH", "MISSING_FREQUENCY", "MISSING_DURATION"]));
  });
});

describe("grounding validator (adversarial model output)", () => {
  const all = lines(["patient", "Bukhar teen din se hai."], ["doctor", "Dolo 650 TDS for three days."], ["doctor", "Sister, Lasix 40 dena bed twelve ko.", "side"]);
  const evil = {
    language: "mixed",
    symptoms: [
      { name: "Fever", duration: "3 days", negated: false, source: ["L1"] },
      { name: "Chest pain", negated: false, source: ["L1"] }, // not said
      { name: "Vomiting", negated: false, source: ["L9"] }, // line does not exist
    ],
    diagnosisAsStated: [{ text: "Malaria", source: ["L1"] }], // derived, never stated
    medications: [
      { brand: "Dolo", strength: "650 mg", frequency: "TDS", duration: "3 days", source: ["L2"] },
      { brand: "Dolo", strength: "1000 mg", frequency: "QID", duration: "10 days", source: ["L2"] }, // invented dose
      { brand: "Azithral", strength: "500 mg", frequency: "OD", duration: "3 days", source: ["L2"] }, // invented drug
      { brand: "Lasix", strength: "40 mg", source: ["L3"] }, // from the side conversation
    ],
    vitals: [{ kind: "BP", value: "150/95", unit: "mmHg", source: ["L1"] }],
    followUp: { interval: "7 days", source: ["L2"] },
  };
  const note = groundNote(evil, all, meta);
  it("drops what was not said", () => {
    expect(note.symptoms.map((s) => s.name)).toEqual(["Fever"]);
    expect(note.diagnosisAsStated).toEqual([]);
    expect(note.vitals).toEqual([]);
    expect(note.followUp).toBeUndefined();
  });
  it("drops invented and side-conversation medicines, and invented doses", () => {
    expect(note.medications.map((m) => m.brand)).toEqual(["Dolo", "Dolo"]);
    expect(note.medications[0]).toMatchObject({ strength: "650 mg", frequency: "TDS", duration: "3 days" });
    const invented = note.medications[1];
    expect([invented.strength, invented.frequency, invented.duration]).toEqual([undefined, undefined, undefined]);
    expect(note.medications.some((m) => m.brand === "Lasix" || m.brand === "Azithral")).toBe(false);
  });
  it("lists every dropped item under Unclear", () => {
    expect(note.unclear.map((u) => u.text)).toEqual(expect.arrayContaining(["Symptom: Chest pain", "Symptom: Vomiting", "Diagnosis: Malaria", "Medicine: Azithral", "Medicine: Lasix", "BP 150/95"]));
    expect(note.excludedLines).toEqual(["L3"]);
  });
});

describe("medicine safety", () => {
  it("always questions sound-alike pairs", () => {
    expect(lasaPartner("Losar")).toBe("Lasix");
    expect(lasaPartner("metformin")).toBe("Metoprolol");
    expect(lasaPartner("Met XL")).toBe("Metformin");
    expect(medFlags({ id: "1", brand: "Losar", strength: "50 mg", frequency: "OD", duration: "1 month", source: [] })).toContain("LASA");
    expect(medFlags({ id: "1", brand: "Metformin", strength: "500 mg", frequency: "BD", duration: "1 month", source: [] })).toContain("LASA");
  });
  it("flags decimals, mcg and missing parts", () => {
    expect(medFlags({ id: "1", brand: "Clonazepam", strength: "0.5 mg", frequency: "HS", duration: "5 days", source: [] })).toContain("DECIMAL_DOSE");
    expect(medFlags({ id: "1", brand: "Thyronorm", strength: "50 mcg", frequency: "OD", duration: "1 month", source: [] })).toContain("UNIT_AMBIGUOUS");
    expect(medFlags({ id: "1", brand: "Thyronorm", strength: "50 mg", frequency: "OD", duration: "1 month", source: [] })).toContain("UNIT_AMBIGUOUS");
    expect(medFlags({ id: "1", brand: "Dolo", strength: "650 mg", source: [] })).toEqual(expect.arrayContaining(["MISSING_FREQUENCY", "MISSING_DURATION"]));
    expect(medFlags({ id: "1", brand: "Dolo", strength: "650 mg", frequency: "TDS", duration: "3 days", source: [] })).toEqual([]);
  });
  it("a spoken read-back settles everything except missing parts", () => {
    expect(medFlags({ id: "1", brand: "Losar", strength: "50 mg", frequency: "OD", source: [] }, { confirmed: true })).toEqual(["MISSING_DURATION"]);
  });
  it("only doctors approve", () => {
    expect(can("doctor", "approve_rx")).toBe(true);
    expect(can("nurse", "approve_rx")).toBe(false);
    expect(can("nurse", "record_vitals")).toBe(true);
    expect(can("doctor", "record_med_given")).toBe(false);
  });
});

describe("command grammar", () => {
  it("strips the wake phrase", () => {
    expect(stripWake("Hey Cura, open Ramesh Sharma")).toEqual({ wake: true, rest: "open Ramesh Sharma" });
    expect(stripWake("hey kura start consultation").wake).toBe(true);
    expect(stripWake("Haan Ramesh ji").wake).toBe(false);
  });
  it("reads short yes / no answers only", () => {
    expect(yesNo("Haan")).toBe("yes");
    expect(yesNo("theek hai")).toBe("yes");
    expect(yesNo("Nahi.")).toBe("no");
    expect(yesNo("Haan Ramesh ji, bataiye kya problem hai?")).toBeNull();
  });
  it("parses every command in the demo script", () => {
    const name = (t: string, ctx = {}) => parseIntent(stripWake(t).rest, ctx)?.name;
    expect(parseIntent("open Ramesh Sharma")).toEqual({ name: "open_patient", slots: { name: "ramesh sharma" } });
    expect(parseIntent("open bed twelve")).toEqual({ name: "open_patient", slots: { bed: "12" } });
    expect(parseIntent("Ramesh Sharma ka record kholo")?.slots.name).toBe("ramesh sharma");
    expect(parseIntent("Fifty-four", { disambig: true })).toEqual({ name: "disambiguate", slots: { n: "54" } });
    expect(name("Start consultation")).toBe("start_consult");
    expect(name("consultation shuru karo")).toBe("start_consult");
    expect(name("End consultation")).toBe("end_consult");
    expect(name("Change Augmentin dose to 500 mg")).toBe("edit_med");
    expect(name("Add Losar 50 once daily", { hasDraft: true })).toBe("add_med");
    expect(name("Dolo hata do")).toBe("remove_med");
    expect(name("Add follow-up after seven days")).toBe("add_followup");
    expect(name("Add CBC and LFT")).toBe("add_investigation");
    expect(name("Approve prescription")).toBe("approve_rx");
    expect(name("Read in Hindi")).toBe("read_in_lang");
    expect(parseIntent("How has BP changed over six months?")).toEqual({ name: "query_trend", slots: { metric: "bp", months: "6", latest: "" } });
    expect(parseIntent("Any ECG?")).toEqual({ name: "query_fact", slots: { topic: "ECG" } });
    expect(name("Record BP 130 over 85, temperature 99, pulse 82")).toBe("record_vitals");
    expect(name("Record SpO2 96")).toBe("record_vitals");
    expect(name("What's pending?")).toBe("whats_pending");
    expect(name("Undo")).toBe("undo");
    expect(name("Next patient")).toBe("next_patient");
    expect(name("Dolo given at 2 pm")).toBe("record_observation");
    expect(name("Hindi mein suno")).toBe("listen_lang");
    for (const step of DEMO) if (step.say && !step.speaker && !["Losar", "Fifty-four"].includes(step.say)) expect(name(step.say, { hasDraft: true }), step.say).toBeTruthy();
  });
});

describe("history answers", () => {
  const data = (id: string) => ({
    patient: PATIENTS.find((p) => p.id === id)!,
    encounters: ENCOUNTERS.filter((e) => e.patientId === id),
    reports: REPORTS.filter((r) => r.patientId === id),
    vitals: [],
  });
  it("answers the BP trend exactly from the seed, with sources", () => {
    const a = answerTrend(METRICS[0], 6, data("CUR-1042"), "en");
    expect(a.text).toBe("BP rose from 128/82 in May to 142/90 in October. Chart on screen.");
    expect(a.points).toHaveLength(6);
    expect(a.sources[5]).toBe("OPD visit 22 Oct 2026 · Dr. Ananya Rao");
    expect(answerTrend(METRICS[0], 6, data("CUR-1042"), "hi").text).toBe("BP मई में 128/82 था, अक्टूबर में 142/90। चार्ट स्क्रीन पर है।");
  });
  it("says not found instead of guessing", () => {
    expect(answerFact("ECG", data("CUR-1042"), "en")).toMatchObject({ text: "Not found in records.", found: false });
    expect(answerFact("allergies", data("CUR-1042"), "en").found).toBe(false);
    expect(answerTrend(METRICS.find((m) => m.key === "tsh")!, 6, data("CUR-1042"), "en").found).toBe(false);
  });
  it("finds reports and alerts", () => {
    expect(answerFact("KFT", data("CUR-1178"), "en").text).toBe("KFT, 7 October: Creatinine 1.4, eGFR 52.");
    expect(alertsFor(data("CUR-1042"))).toContain("BP ≥140/90 on last 2 visits");
    expect(alertsFor(data("CUR-1178"))).toContain("eGFR 52 · 7 Oct");
  });
});

describe("replies", () => {
  it("matches the copy deck", () => {
    expect(reply("patient_confirm", "en", { name: "Ramesh Sharma", age: 54, sex: "male", bed: "" })).toBe("Ramesh Sharma, 54, male. Correct?");
    expect(reply("patient_duplicate", "en", { n: 2, name: "Ramesh Sharma" })).toBe("Two patients named Ramesh Sharma. Age or patient ID?");
    expect(reply("notes_ready", "en", { n: 2 })).toBe("Notes ready. Two medicines drafted. Review now?");
    expect(reply("confirm_q", "en", { line: medLine({ brand: "Augmentin", strength: "500 mg", frequency: "BD", duration: "5 days" }, "en") })).toBe("Augmentin 500 mg, twice daily, five days. Confirm?");
    expect(medLine({ brand: "Augmentin", strength: "500 mg", frequency: "BD", duration: "5 days" }, "hi")).toBe("Augmentin 500 mg, दिन में दो बार, 5 दिन");
    expect(medLine({ brand: "Clonazepam", strength: "0.5 mg", frequency: "HS" }, "en")).toBe("Clonazepam zero point 5 mg, at bedtime");
  });
});
