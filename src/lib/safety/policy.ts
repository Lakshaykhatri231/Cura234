// The safety layer. Whatever proposes medicines (the LLM or the simulated
// structurer), this decides what may appear as a draft and what must be
// asked about. It never corrects a name or dose on its own.

import { findDrugs, lookupDrug, soundAlikeOf, type RawMedicine } from "@/lib/safety/drugs";
import { normalise, uid } from "@/lib/text";
import type { Flag, Medicine, TranscriptLine } from "@/types";

export interface SafetyResult {
  medicines: Medicine[];
  /** Proposed medicines dropped because no transcript line supports them. */
  notHeard: string[];
}

/** Does this line actually mention the drug (by any alias)? */
function lineMentions(line: TranscriptLine, spoken: string): boolean {
  const norm = normalise(line.text);
  const target = normalise(spoken);
  if ((` ${norm} `).includes(` ${target} `)) return true;
  const entry = lookupDrug(spoken);
  if (!entry) return false;
  return findDrugs(line.text).some((h) => h.entry === entry);
}

export function buildFlags(
  med: Pick<Medicine, "name" | "dose" | "unit" | "frequency">,
  allergies: string[],
  keepResolved: Flag[] = [],
): Flag[] {
  const flags: Flag[] = [];
  const entry = lookupDrug(med.name);
  const wasResolved = (kind: Flag["kind"]) => keepResolved.some((f) => f.kind === kind && f.resolved);

  if (!entry) {
    flags.push({ kind: "unknown-drug", message: `"${med.name}" is not in the drug list. Check the name.` });
  } else {
    const other = soundAlikeOf(entry.name);
    if (other) {
      flags.push({
        kind: "soundalike",
        message: `Did you say ${entry.name} or ${other}?`,
        options: [entry.name, other],
        resolved: wasResolved("soundalike"),
      });
    }
    const cls = entry.drugClass;
    if (cls && allergies.some((a) => a.toLowerCase().includes(cls))) {
      flags.push({ kind: "allergy", message: `Patient record lists a ${cls} allergy.` });
    }
    if (entry.strengths.length) {
      if (med.dose === undefined) {
        flags.push({ kind: "dose-missing", message: "Dose not heard. Please say the dose." });
      } else if (!entry.strengths.includes(med.dose)) {
        flags.push({
          kind: "dose-unusual",
          message: `${med.dose} ${med.unit ?? entry.unit} is not a usual strength of ${entry.name} (${entry.strengths.join(", ")} ${entry.unit}).`,
        });
      }
    }
  }
  if (med.dose !== undefined && !med.unit) {
    flags.push({ kind: "unit-missing", message: "Unit not heard. Please say the unit." });
  }
  if (!med.frequency) {
    flags.push({ kind: "frequency-missing", message: "Frequency not heard. Please say how often." });
  }
  return flags;
}

/**
 * Turns proposed medicines into drafts.
 * 1. Kept only if a real, non-side transcript line mentions the drug.
 * 2. Name matched to the lexicon; sound-alikes produce a question.
 * 3. Dose, unit and frequency gaps produce flags.
 * 4. A later mention of the same drug replaces the earlier one.
 */
export function applySafety(
  raw: RawMedicine[],
  lines: TranscriptLine[],
  allergies: string[] = [],
): SafetyResult {
  const usable = lines.filter((l) => l.speaker !== "side");
  const byName = new Map<string, Medicine>();
  const notHeard: string[] = [];

  for (const r of raw) {
    if (!r.nameAsSpoken?.trim()) continue;
    let sources = (r.sources ?? []).filter((i) => {
      const line = usable.find((l) => l.idx === i);
      return line ? lineMentions(line, r.nameAsSpoken) : false;
    });
    if (!sources.length) {
      sources = usable.filter((l) => lineMentions(l, r.nameAsSpoken)).map((l) => l.idx);
    }
    if (!sources.length) {
      notHeard.push(r.nameAsSpoken);
      continue;
    }

    const entry = lookupDrug(r.nameAsSpoken);
    const name = entry?.name ?? r.nameAsSpoken.trim();
    // A bare number that is one of this product's strengths takes the product's
    // unit ("Dolo 650" is 650 mg). Anything else stays unit-less and is flagged.
    const unit = r.unit ?? (entry && r.dose !== undefined && entry.strengths.includes(r.dose) ? entry.unit : undefined);

    const previous = byName.get(name.toLowerCase());
    const merged: Medicine = {
      id: previous?.id ?? uid("med"),
      nameAsSpoken: r.nameAsSpoken,
      name,
      dose: r.dose ?? previous?.dose,
      unit: unit ?? previous?.unit,
      frequency: r.frequency ?? previous?.frequency,
      duration: r.duration ?? previous?.duration,
      instructions: r.instructions ?? previous?.instructions,
      sources: Array.from(new Set([...(previous?.sources ?? []), ...sources])).sort((a, b) => a - b),
      flags: [],
      status: "draft",
    };
    merged.flags = buildFlags(merged, allergies);
    byName.set(name.toLowerCase(), merged);
  }

  return { medicines: Array.from(byName.values()), notHeard };
}

/** Flags that still block confirmation. */
export function openFlags(med: Medicine): Flag[] {
  return med.flags.filter((f) => !f.resolved && f.kind !== "allergy" && f.kind !== "dose-unusual" && f.kind !== "unknown-drug");
}

/** Short spoken read-back: "Augmentin 625 mg, twice daily, 5 days, after food." */
export function readBack(med: Medicine): string {
  const parts = [
    [med.name, med.dose !== undefined ? `${med.dose}${med.unit ? ` ${med.unit}` : ""}` : ""].filter(Boolean).join(" "),
    med.frequency,
    med.duration,
    med.instructions,
  ].filter(Boolean);
  return parts.join(", ");
}
