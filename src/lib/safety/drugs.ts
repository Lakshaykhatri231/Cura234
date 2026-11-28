// Drug-name matching against the lexicon, and medicine parsing from one
// spoken line. Pure functions; used by the simulated structurer, the safety
// policy and the voice edit commands.

import { DRUGS, SOUND_ALIKE_PAIRS, type DrugEntry } from "@/data/drugs";
import { findDuration, levenshtein, normalise, parseNumberToken } from "@/lib/text";

export interface DrugHit {
  entry: DrugEntry;
  spoken: string;
  /** Token span in the normalised line: [start, end). */
  start: number;
  end: number;
  exact: boolean;
}

const ALIAS_INDEX: { alias: string[]; entry: DrugEntry }[] = DRUGS.flatMap((entry) =>
  entry.aliases.map((a) => ({ alias: a.split(" "), entry })),
).sort((a, b) => b.alias.length - a.alias.length);

/** Lexicon entry for a name or alias, exact (case-insensitive) match only. */
export function lookupDrug(name: string): DrugEntry | null {
  const n = normalise(name);
  return (
    DRUGS.find((d) => d.name.toLowerCase() === n || d.aliases.includes(n)) ?? null
  );
}

/** Finds every lexicon drug mentioned in a line. Longest alias wins. */
export function findDrugs(text: string): DrugHit[] {
  const tokens = normalise(text).split(" ");
  const hits: DrugHit[] = [];
  const taken = new Array(tokens.length).fill(false);

  for (const { alias, entry } of ALIAS_INDEX) {
    for (let i = 0; i + alias.length <= tokens.length; i++) {
      if (taken.slice(i, i + alias.length).some(Boolean)) continue;
      if (alias.every((a, k) => tokens[i + k] === a)) {
        hits.push({ entry, spoken: alias.join(" "), start: i, end: i + alias.length, exact: true });
        for (let k = 0; k < alias.length; k++) taken[i + k] = true;
      }
    }
  }

  // One-letter slips from speech recognition ("augmentine", "metformine").
  tokens.forEach((tok, i) => {
    if (taken[i] || tok.length < 6 || /\d/.test(tok)) return;
    let best: DrugEntry | null = null;
    let bestCount = 0;
    for (const { alias, entry } of ALIAS_INDEX) {
      if (alias.length !== 1 || alias[0].length < 6) continue;
      if (levenshtein(tok, alias[0]) <= 1) {
        if (best !== entry) bestCount++;
        best = entry;
      }
    }
    // Only accept when exactly one drug is that close; otherwise it is ambiguous.
    if (best && bestCount === 1) {
      hits.push({ entry: best, spoken: tok, start: i, end: i + 1, exact: false });
      taken[i] = true;
    }
  });

  return hits.sort((a, b) => a.start - b.start);
}

/** The other member of a sound-alike pair, if this drug is in one. */
export function soundAlikeOf(name: string): string | null {
  const n = name.toLowerCase();
  for (const [a, b] of SOUND_ALIKE_PAIRS) {
    if (a.toLowerCase() === n) return b;
    if (b.toLowerCase() === n) return a;
  }
  return null;
}

export interface RawMedicine {
  nameAsSpoken: string;
  dose?: number;
  unit?: string;
  frequency?: string;
  duration?: string;
  instructions?: string;
  sources: number[];
}

const UNITS: Record<string, string> = {
  mg: "mg", milligram: "mg", milligrams: "mg", "मिलीग्राम": "mg", "एमजी": "mg",
  ml: "ml", "एमएल": "ml", mcg: "mcg", microgram: "mcg", micrograms: "mcg",
  g: "g", gm: "g", gram: "g", units: "units", unit: "units", iu: "units",
  puff: "puffs", puffs: "puffs", tablet: "tablet", tablets: "tablet", goli: "tablet", "गोली": "tablet",
};

const FREQUENCIES: [string[], string][] = [
  [["qid", "q i d", "four times a day", "four times daily", "din mein char baar", "din mein chaar baar"], "four times daily"],
  [["tds", "t d s", "tid", "thrice daily", "thrice a day", "three times a day", "three times daily", "din mein teen baar", "din me teen baar", "teen baar", "दिन में तीन बार", "तीन बार", "टीडीएस"], "three times daily"],
  [["bd", "b d", "bid", "twice daily", "twice a day", "two times a day", "din mein do baar", "din me do baar", "do baar", "subah shaam", "subah sham", "morning and evening", "दिन में दो बार", "दो बार", "सुबह शाम", "बीडी"], "twice daily"],
  [["hs", "at night", "at bedtime", "bedtime", "raat ko", "raat mein", "sone se pehle", "रात को", "सोने से पहले"], "at night"],
  [["sos", "s o s", "as needed", "when required", "if needed", "zaroorat padne par", "zarurat padne par", "jab zaroorat ho", "ज़रूरत पड़ने पर"], "as needed"],
  [["od", "o d", "once daily", "once a day", "one time a day", "din mein ek baar", "din me ek baar", "ek baar", "roz ek", "daily", "दिन में एक बार", "एक बार", "ओडी", "subah", "in the morning", "सुबह"], "once daily"],
];

const INSTRUCTIONS: [string[], string][] = [
  [["after food", "after meals", "after meal", "khane ke baad", "khana khane ke baad", "खाने के बाद"], "after food"],
  [["before food", "before meals", "before meal", "khane se pehle", "खाने से पहले"], "before food"],
  [["empty stomach", "khali pet", "खाली पेट"], "on an empty stomach"],
  [["with water", "paani ke saath", "pani ke saath"], "with water"],
  [["with milk", "doodh ke saath"], "with milk"],
];

function matchTable(segment: string, table: [string[], string][]): string | undefined {
  const padded = ` ${segment} `;
  for (const [phrases, value] of table) {
    if (phrases.some((p) => padded.includes(` ${p} `))) return value;
  }
  return undefined;
}

/** "5 mg" / "500" / "0.5 milligram" at the start of a token list. */
export function parseDose(tokens: string[]): { dose?: number; unit?: string } {
  for (let i = 0; i < Math.min(tokens.length, 3); i++) {
    const tok = tokens[i];
    // "650mg" as one token
    const glued = tok.match(/^(\d+(?:\.\d+)?)(mg|ml|mcg|g|gm)$/);
    if (glued) return { dose: Number(glued[1]), unit: UNITS[glued[2]] };
    if (/^\d+(\.\d+)?$/.test(tok)) {
      const next = tokens[i + 1] ?? "";
      // A number followed by a time word or "baar" is a duration or frequency.
      if (findDuration(`${tok} ${next}`) || ["baar", "bar", "times", "बार"].includes(next)) return {};
      return { dose: Number(tok), unit: UNITS[next] };
    }
    if (parseNumberToken(tok) !== null && UNITS[tokens[i + 1] ?? ""]) {
      return { dose: parseNumberToken(tok)!, unit: UNITS[tokens[i + 1]] };
    }
  }
  return {};
}

/** Phrases that mean the patient is reporting a medicine, not the doctor ordering one. */
const REPORTED = [
  "li thi", "liya tha", "le raha", "le rahi", "le rahe", "leta hoon", "leti hoon", "kha raha", "kha rahi", "khaya tha",
  "already taking", "was taking", "i took", "i take", "i am taking", "took", "chal rahi hai", "chal raha hai",
  "pehle se", "ले रहा", "ले रही", "ली थी", "लिया था", "पहले से",
];

export function isReportedUse(text: string): boolean {
  const n = ` ${normalise(text)} `;
  return REPORTED.some((p) => n.includes(` ${p} `));
}

/** Every medicine dictated in one line, with whatever details were said. */
export function parseMedicines(text: string, sourceIdx: number): RawMedicine[] {
  const norm = normalise(text);
  const tokens = norm.split(" ");
  const hits = findDrugs(text);
  return hits.map((hit, k) => {
    const segEnd = hits[k + 1]?.start ?? tokens.length;
    const after = tokens.slice(hit.end, segEnd);
    const segment = after.join(" ");
    const { dose, unit } = parseDose(after);
    // Skip past the dose so "650" is not also read as part of a duration.
    const rest = dose !== undefined ? segment.replace(String(dose), " ") : segment;
    return {
      nameAsSpoken: hit.spoken,
      dose,
      unit,
      frequency: matchTable(segment, FREQUENCIES),
      duration: findDuration(rest)?.text,
      instructions: matchTable(segment, INSTRUCTIONS),
      sources: [sourceIdx],
    };
  });
}

export { matchTable, FREQUENCIES, INSTRUCTIONS, UNITS };
