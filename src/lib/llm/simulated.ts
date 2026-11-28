// The simulated model: a deterministic Hinglish rule parser. Used when no LLM key is
// set, when offline, and as the fallback when the LLM call fails or times out.
// It also drives the live draft during a consultation. Pure, runs in browser and server.
// Its output goes through the same grounding + safety layer as LLM output.
import type { ConsultNote, Medication, Sourced, SymptomItem, TranscriptLine } from "@/types";
import { SYMPTOMS, TESTS, findDrugs, type Drug } from "@/data/drugs";
import { normalize, parseDuration, parseFrequency, parseStrength, parseTiming } from "@/lib/nlp/normalize";
import { parseVitals } from "@/lib/vitals/parse";

const NEG = /\b(no|not|nahi|nahin|nahee|without|denies|bina)\b|नहीं/i;
const QUESTION_START = /^(kya|koi|any|is there|do you|does|kab se|kitne|kaise|kahan|aur koi|bataiye)\b/i;
const DIAGNOSIS = /\b(?:impression|provisional diagnosis|diagnosis|dx)\b\s*(?:is|hai|:|-)?\s*(.+)/i;
const HISTORY = /history of|known case|k\/c\/o|pehle se|purana|purani|diabetic|hypertensive|allerg|operation hua|surgery/i;
const EXAM = /\b(throat|chest|abdomen|lungs?|heart sounds?|tonsils?|pallor|icterus|oedema|edema|air entry|tongue|pupils?|lymph nodes?|per abdomen|cvs|pharynx)\b/i;
const ORDER = /karwa|karva|karao|kara lo|\bget\b|order|send|advise|check|repeat|\badd\b|likh/i;
const FOLLOW = /\b(review|follow[- ]?up|dobara aana|wapas aana|phir dikhana|bulao|baad aana|baad aaiye)\b/i;
const ADVICE = /paani|fluids?|\brest\b|aaram|avoid|parhez|steam|gargle|garam|light diet|khichdi|\bors\b/i;

function sentences(text: string): string[] {
  return text.split(/(?<=[.?!।])\s+/).map((s) => s.trim()).filter(Boolean);
}
function clauses(text: string): string[] {
  return text.split(/[,.;!?।]|\s(?:aur|and|lekin|but|par)\s/i).map((s) => s.trim()).filter(Boolean);
}
function tidy(s: string): string {
  const t = s.replace(/[.?!।\s]+$/, "").trim();
  return t ? t[0].toUpperCase() + t.slice(1) : t;
}
function isQuestion(line: TranscriptLine, text: string): boolean {
  if (/\?\s*$/.test(text) || QUESTION_START.test(text)) return true;
  // "Khansi hai" from the doctor is a question even without punctuation.
  return line.speaker === "doctor" && text.split(/\s+/).length <= 3 && /\b(hai|hain|है)\s*$/i.test(text);
}

export interface MedParts {
  strength?: string;
  frequency?: string;
  duration?: string;
  timing?: string;
}

/** Dose parts spoken in one medicine phrase. Nothing is filled in that was not said. */
export function parseMedParts(phrase: string, drug?: Drug, brandText?: string): MedParts {
  let rest = normalize(phrase);
  if (brandText) rest = rest.replace(new RegExp(brandText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), " ");
  const parts: MedParts = {};
  const s = parseStrength(rest);
  if (s) {
    // The unit is taken from the drug list only when the spoken number is a strength that drug comes in.
    const unit = s.unit ?? (drug && drug.strengths.includes(s.value) ? drug.unit : undefined);
    parts.strength = unit ? `${s.value} ${unit}` : String(s.value);
  }
  parts.frequency = parseFrequency(rest);
  const forDur = rest.match(/(?:for|x|ke liye|tak)?\s*\d+(?:\.\d+)?\s*(?:din|dino|days?|hafte|hafta|weeks?|mahine|mahina|months?)\b/i);
  if (forDur) parts.duration = parseDuration(forDur[0]);
  parts.timing = parseTiming(rest);
  return parts;
}

export function symptomSummary(symptoms: SymptomItem[]): string {
  if (!symptoms.length) return "";
  const parts = symptoms.map((s) => {
    const name = s.name.toLowerCase();
    if (s.negated) return `no ${name}`;
    return s.duration ? `${name} for ${s.duration}` : name;
  });
  const out = parts.join(", ");
  return out[0].toUpperCase() + out.slice(1) + ".";
}

export function simulateNote(lines: TranscriptLine[], meta: { patientId: string; encounterId: string }): ConsultNote {
  const note: ConsultNote = {
    patientId: meta.patientId,
    encounterId: meta.encounterId,
    createdAt: new Date().toISOString(),
    language: "en",
    chiefComplaint: [], symptoms: [], history: [], examination: [], vitals: [],
    diagnosisAsStated: [], investigations: [], medications: [], advice: [],
    unclear: [], excludedLines: [],
  };
  let hindi = false;
  let english = false;

  for (const line of lines) {
    if (line.channel === "side") {
      note.excludedLines.push(line.id);
      continue;
    }
    if (/[ऀ-ॿ]/.test(line.text) || /\b(hai|nahi|se|ka|ko|din|kya|bhi)\b/i.test(line.text)) hindi = true;
    if (/\b(the|for|is|days|with|after)\b/i.test(line.text)) english = true;
    const fromDoctor = line.speaker === "doctor";
    const src = [line.id];

    for (const raw of sentences(line.text)) {
      const sent = normalize(raw);
      const drugs = findDrugs(sent);
      const dx = sent.match(DIAGNOSIS);

      if (dx && line.speaker !== "patient") {
        note.diagnosisAsStated.push({ text: tidy(dx[1]), source: src });
        continue;
      }

      if (drugs.length && fromDoctor && !isQuestion(line, sent)) {
        drugs.forEach((hit, i) => {
          const end = drugs[i + 1]?.index ?? sent.length;
          const phrase = sent.slice(hit.index, end);
          const parts = parseMedParts(phrase, hit.drug, sent.slice(hit.index, hit.index + hit.length));
          const existing = note.medications.find((m) => m.brand === hit.drug.brand);
          if (existing) {
            // A second dictation of the same drug never overwrites the first.
            const field = (["strength", "frequency", "duration"] as const).find((f) => parts[f] && parts[f] !== existing[f]);
            if (field) existing.pendingChange = { field, to: parts[field]!, source: src };
            if (!existing.source.includes(line.id)) existing.source.push(line.id);
            return;
          }
          const med: Medication = {
            id: `M${note.medications.length + 1}`,
            brand: hit.drug.brand,
            ...parts,
            flags: [],
            source: [...src],
          };
          note.medications.push(med);
        });
        continue;
      }

      if (fromDoctor || line.speaker === "unclear") {
        const tests = TESTS.filter(([re]) => re.test(sent)).map(([, name]) => name);
        if (tests.length && ORDER.test(sent)) {
          for (const test of tests) if (!note.investigations.some((t) => t.test === test)) note.investigations.push({ test, source: src });
          continue;
        }
        if (FOLLOW.test(sent)) {
          const interval = parseDuration(sent);
          if (interval) {
            note.followUp = { interval, source: src };
            continue;
          }
        }
      }

      if (line.speaker !== "patient") {
        for (const v of parseVitals(sent)) {
          const i = note.vitals.findIndex((x) => x.kind === v.kind);
          if (i >= 0) note.vitals[i] = { ...v, source: src };
          else note.vitals.push({ ...v, source: src });
        }
      }

      if (isQuestion(line, sent)) continue;

      for (const clause of clauses(sent)) {
        if (HISTORY.test(clause)) {
          note.history.push({ text: tidy(clause), source: src });
          continue;
        }
        if (line.speaker !== "patient" && EXAM.test(clause) && !parseVitals(clause).length) {
          note.examination.push({ text: tidy(clause), source: src });
          continue;
        }
        if (fromDoctor && ADVICE.test(clause) && !findDrugs(clause).length) {
          note.advice.push({ text: tidy(clause), source: src });
          continue;
        }
        let rest = clause;
        const found: string[] = [];
        for (const [re, name] of SYMPTOMS) {
          if (re.test(rest)) {
            found.push(name);
            rest = rest.replace(re, " ");
          }
        }
        if (!found.length) continue;
        const negated = NEG.test(rest);
        const duration = negated ? undefined : parseDuration(clause);
        for (const name of found) {
          const prev = note.symptoms.find((s) => s.name === name);
          if (!prev) {
            note.symptoms.push({ name, duration, negated, source: [...src] });
            continue;
          }
          if (duration && prev.duration && duration !== prev.duration) {
            prev.was = prev.was ?? prev.duration;
            prev.duration = duration;
          } else if (duration && !prev.duration) prev.duration = duration;
          prev.negated = negated;
          if (!prev.source.includes(line.id)) prev.source.push(line.id);
        }
      }
    }
  }

  const present = note.symptoms.filter((s) => !s.negated);
  if (present.length) {
    const lead: Sourced<SymptomItem> = present[0];
    note.chiefComplaint.push({ text: lead.duration ? `${lead.name} for ${lead.duration}` : lead.name, source: [...lead.source] });
  }
  note.language = hindi && english ? "mixed" : hindi ? "hi" : "en";
  return note;
}
