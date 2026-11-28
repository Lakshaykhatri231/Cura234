// Tolerant parsing of LLM output. Free models return messy JSON: fenced,
// with strings where arrays were asked for, or doses as "650 mg". Everything
// is coerced into the same Proposal shape the simulated model produces.

import { z } from "zod";
import { FREQUENCIES, INSTRUCTIONS, matchTable, type RawMedicine } from "@/lib/safety/drugs";
import { normalise } from "@/lib/text";
import { EMPTY_NOTE, NOTE_FIELD_ORDER, type NoteFields, type NoteItem } from "@/types";
import type { Proposal } from "@/lib/llm/simulated";

const sources = z
  .preprocess((v) => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]), z.array(z.coerce.number().int()))
  .catch([]);

const item = z.preprocess(
  (v) => (typeof v === "string" ? { text: v, sources: [] } : v),
  z.object({ text: z.string(), sources }),
);

const itemList = z
  .preprocess((v) => (v === undefined || v === null || v === "" ? [] : Array.isArray(v) ? v : [v]), z.array(item))
  .catch([]);

const optionalText = z.preprocess(
  (v) => (v === null || v === undefined || v === "" ? undefined : String(v)),
  z.string().optional(),
);

const medicine = z.object({
  name: z.string(),
  dose: z.preprocess((v) => (v === null || v === "" ? undefined : v), z.union([z.number(), z.string()]).optional()),
  unit: optionalText,
  frequency: optionalText,
  duration: optionalText,
  instructions: optionalText,
  sources,
});

const response = z.object({
  chiefComplaint: itemList,
  symptoms: itemList,
  history: itemList,
  examination: itemList,
  diagnosis: itemList,
  plan: itemList,
  followUp: itemList,
  medicines: z.preprocess((v) => (Array.isArray(v) ? v : []), z.array(medicine)).catch([]),
});

/** Pulls the first JSON object out of a model reply, fenced or not. */
export function extractJson(raw: string): unknown {
  const cleaned = raw.replace(/```(?:json)?/gi, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("No JSON object in model reply");
  return JSON.parse(cleaned.slice(start, end + 1));
}

function splitDose(dose: number | string | undefined, unit: string | undefined): { dose?: number; unit?: string } {
  if (dose === undefined) return { unit };
  if (typeof dose === "number") return { dose, unit };
  const m = dose.match(/(\d+(?:\.\d+)?)\s*([a-zA-Z]+)?/);
  if (!m) return { unit };
  return { dose: Number(m[1]), unit: unit ?? m[2]?.toLowerCase() };
}

export function parseModelReply(raw: string): Proposal {
  const data = response.parse(extractJson(raw));
  const note: NoteFields = { ...EMPTY_NOTE };
  for (const key of NOTE_FIELD_ORDER) {
    note[key] = data[key]
      .map((i): NoteItem => ({ text: i.text.trim(), sources: i.sources }))
      .filter((i) => i.text.length > 0);
  }
  const rawMedicines: RawMedicine[] = data.medicines.map((m) => {
    const { dose, unit } = splitDose(m.dose, m.unit);
    const freq = m.frequency ? normalise(m.frequency) : undefined;
    const instr = m.instructions ? normalise(m.instructions) : undefined;
    return {
      nameAsSpoken: m.name.trim(),
      dose,
      unit,
      frequency: freq ? (matchTable(freq, FREQUENCIES) ?? m.frequency) : undefined,
      duration: m.duration,
      instructions: instr ? (matchTable(instr, INSTRUCTIONS) ?? m.instructions) : undefined,
      sources: m.sources,
    };
  });
  return { note, rawMedicines };
}
