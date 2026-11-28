// Transcript → structured note + medicine drafts. Whatever proposes the
// content, the same grounding and safety steps run before anything is returned.

import { applySafety } from "@/lib/safety/policy";
import { simulateStructure, type Proposal } from "@/lib/llm/simulated";
import { NOTE_FIELD_ORDER, type Medicine, type NoteFields, type TranscriptLine } from "@/types";

export interface StructureResponse {
  note: NoteFields;
  medicines: Medicine[];
  /** Proposed content left out because no transcript line supports it. */
  notHeard: string[];
  /** "simulated" or the LLM model id. */
  model: string;
  /** Why the simulated model was used when an LLM was configured. */
  fallbackReason?: string;
}

/**
 * Grounding: drop source indices that do not exist (or point at side
 * conversation), then drop any note line left with no source at all.
 */
export function ground(proposal: Proposal, lines: TranscriptLine[], allergies: string[]): Omit<StructureResponse, "model"> {
  const valid = new Set(lines.filter((l) => l.speaker !== "side").map((l) => l.idx));
  const notHeard: string[] = [];
  const note = {} as NoteFields;
  for (const key of NOTE_FIELD_ORDER) {
    note[key] = [];
    for (const item of proposal.note[key] ?? []) {
      const sources = Array.from(new Set(item.sources.filter((i) => valid.has(i)))).sort((a, b) => a - b);
      if (sources.length) note[key].push({ ...item, sources });
      else notHeard.push(item.text);
    }
  }
  const safety = applySafety(proposal.rawMedicines, lines, allergies);
  return { note, medicines: safety.medicines, notHeard: [...notHeard, ...safety.notHeard] };
}

export function structureSimulated(lines: TranscriptLine[], allergies: string[], fallbackReason?: string): StructureResponse {
  return { ...ground(simulateStructure(lines), lines, allergies), model: "simulated", fallbackReason };
}
