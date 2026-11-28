// Medicine safety layer. Runs after whatever proposed the note (LLM or simulated)
// and on every voice edit. Pure functions. Never bypass (CLAUDE.md section 2).
import type { MedFlag, Medication, Role } from "@/types";
import { drugByBrand, lasaPartner } from "@/data/drugs";

/** Red flags block approval until the doctor resolves them. Amber ones are shown and acknowledged. */
const RED: MedFlag[] = ["LASA", "DECIMAL_DOSE", "UNIT_AMBIGUOUS", "MISSING_FREQUENCY", "CHANGED_IN_CONSULT"];

export function isRed(flag: MedFlag): boolean {
  return RED.includes(flag);
}

export const FLAG_TEXT: Record<MedFlag, string> = {
  LASA: "Sound-alike: confirm",
  DECIMAL_DOSE: "Decimal dose: confirm",
  UNIT_AMBIGUOUS: "Unit: confirm",
  MISSING_FREQUENCY: "Frequency not stated",
  MISSING_DURATION: "Duration not stated",
  MISSING_STRENGTH: "Strength not stated",
  LOW_CONFIDENCE: "Heard unclearly: check",
  NOT_IN_LEXICON: "Not in drug list: check",
  CHANGED_IN_CONSULT: "Changed while dictating: confirm",
};

/**
 * Flags for one medicine.
 * `confirmed` means the doctor has just answered a spoken read-back of this exact
 * line, which settles everything except parts that are still missing.
 */
export function medFlags(med: Omit<Medication, "flags">, opts: { confirmed?: boolean; lowConfidence?: boolean } = {}): MedFlag[] {
  const flags: MedFlag[] = [];
  if (!med.strength && (drugByBrand(med.brand)?.strengths.length ?? 1) > 0) flags.push("MISSING_STRENGTH");
  if (!med.frequency) flags.push("MISSING_FREQUENCY");
  if (!med.duration && med.frequency !== "SOS") flags.push("MISSING_DURATION");
  if (med.pendingChange) flags.push("CHANGED_IN_CONSULT");
  if (opts.confirmed) return flags;

  const drug = drugByBrand(med.brand);
  if (lasaPartner(med.brand)) flags.push("LASA");
  if (!drug) flags.push("NOT_IN_LEXICON");
  if (med.strength) {
    const m = med.strength.match(/^([\d.]+)\s*(\S+)?/);
    const value = m ? Number(m[1]) : NaN;
    const unit = m?.[2];
    if (m && m[1].includes(".")) flags.push("DECIMAL_DOSE");
    // no unit spoken, mcg (easily confused with mg), or a unit that differs from the drug list
    if (!unit || unit === "mcg" || (drug && unit !== drug.unit)) flags.push("UNIT_AMBIGUOUS");
    else if (drug && drug.strengths.length && !drug.strengths.includes(value)) flags.push("NOT_IN_LEXICON");
  }
  if (opts.lowConfidence) flags.push("LOW_CONFIDENCE");
  return [...new Set(flags)];
}

export function redFlagCount(meds: Medication[]): number {
  return meds.filter((m) => m.flags.some(isRed)).length;
}

export function approvalBlock(meds: Medication[]): string | undefined {
  if (!meds.length) return undefined;
  const lasa = meds.filter((m) => m.flags.includes("LASA")).length;
  const red = redFlagCount(meds);
  if (!red) return undefined;
  if (lasa === red) return `Resolve ${lasa} sound-alike ${lasa === 1 ? "check" : "checks"} to approve`;
  return `Resolve ${red} safety ${red === 1 ? "check" : "checks"} to approve`;
}

export type Action =
  | "view"
  | "consult"
  | "edit_rx"
  | "approve_rx"
  | "record_vitals"
  | "record_observation"
  | "record_med_given"
  | "resolve_note_conflict"
  | "resolve_vitals_conflict"
  | "view_all_audit";

const ALLOWED: Record<Role, Action[]> = {
  doctor: ["view", "consult", "edit_rx", "approve_rx", "record_vitals", "record_observation", "resolve_note_conflict", "resolve_vitals_conflict", "view_all_audit"],
  nurse: ["view", "record_vitals", "record_observation", "record_med_given", "resolve_vitals_conflict"],
};

/** Used by both the buttons and the voice intent router. */
export function can(role: Role | null | undefined, action: Action): boolean {
  return !!role && ALLOWED[role].includes(action);
}
