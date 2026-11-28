// Pure text normalisation: fillers, number words (English + Hindi), BP, frequencies,
// durations. No React, no browser APIs. Tested in src/lib/cura.test.ts.

const UNITS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19,
  ek: 1, do: 2, teen: 3, chaar: 4, char: 4, paanch: 5, panch: 5, chhe: 6, chhah: 6, saat: 7,
  aath: 8, nau: 9, das: 10, gyarah: 11, barah: 12, baarah: 12, terah: 13, chaudah: 14,
  pandrah: 15, solah: 16, satrah: 17, atharah: 18, unnis: 19,
};
const TENS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  bees: 20, pachees: 25, pachis: 25, tees: 30, paintees: 35, chaalis: 40, chalis: 40,
  paintalis: 45, pachaas: 50, pachas: 50, pachpan: 55, saath: 60, sattar: 70, pachattar: 75,
  assi: 80, pachaasi: 85, pachasi: 85, nabbe: 90, pachanve: 95,
};
const MULT: Record<string, number> = {
  hundred: 100, sau: 100, thousand: 1000, hazaar: 1000, hazar: 1000, lakh: 100000, lac: 100000,
};
const FRACTIONS: Record<string, string> = { aadha: "0.5", adha: "0.5", dedh: "1.5", dhai: "2.5", half: "0.5" };

// "do" and "saath" are also ordinary words ("do a CBC", "ke saath"). Only read them as
// numbers when a counting word or another number sits next to them.
const COUNT_NEXT = /^(din|dino|dinon|baar|bar|hafte|hafta|mahine|mahina|goli|goliyan|tablet|tablets|saal|ghante|boond|chammach|mg|ml)$/i;

type Tok = { type: "unit" | "tens" | "mult"; v: number } | null;

function bare(tok: string) {
  return tok.toLowerCase().replace(/[.,;:?!।]+$/, "");
}
function ends(tok: string) {
  return /[.,;:?!।]$/.test(tok);
}
function numTok(toks: string[], i: number, inRun: boolean): Tok {
  const k = bare(toks[i] ?? "");
  if (!k) return null;
  if (k === "do" || k === "saath") {
    const next = bare(toks[i + 1] ?? "");
    const nextIsNum = next in UNITS || next in TENS || next in MULT;
    if (!(inRun || COUNT_NEXT.test(next) || (nextIsNum && next !== "do"))) return null;
  }
  if (k in UNITS) return { type: "unit", v: UNITS[k] };
  if (k in TENS) return { type: "tens", v: TENS[k] };
  if (k in MULT) return { type: "mult", v: MULT[k] };
  return null;
}

function trail(tok: string) {
  return tok.match(/[.,;:?!।]+$/)?.[0] ?? "";
}

/** "ek sau tees" -> "130", "six fifty" -> "650", "point five" -> "0.5". */
export function wordsToNumbers(input: string): string {
  const toks: string[] = [];
  for (const t of input.split(/\s+/).filter(Boolean)) {
    const parts = t.split("-");
    if (parts.length > 1 && parts.every((p) => bare(p) in UNITS || bare(p) in TENS)) toks.push(...parts);
    else toks.push(t);
  }
  const out: string[] = [];
  let i = 0;
  while (i < toks.length) {
    const k = bare(toks[i]);
    // decimals: "point five", "zero point five", "0 point 5"
    const isPoint = (j: number) => bare(toks[j] ?? "") === "point";
    const digit = (j: number) => {
      const b = bare(toks[j] ?? "");
      if (/^\d$/.test(b)) return b;
      return b in UNITS && UNITS[b] < 10 ? String(UNITS[b]) : null;
    };
    if (isPoint(i) && digit(i + 1) !== null) {
      out.push(`0.${digit(i + 1)}${trail(toks[i + 1])}`);
      i += 2;
      continue;
    }
    if ((k in UNITS || /^\d+$/.test(k)) && isPoint(i + 1) && digit(i + 2) !== null && !ends(toks[i])) {
      const whole = k in UNITS ? UNITS[k] : Number(k);
      out.push(`${whole}.${digit(i + 2)}${trail(toks[i + 2])}`);
      i += 3;
      continue;
    }
    if (k in FRACTIONS) {
      out.push(FRACTIONS[k] + trail(toks[i]));
      i++;
      continue;
    }
    // "1 lakh 20 thousand": a digit token joins a run only when a multiplier follows
    const digitBeforeMult = (j: number) => /^\d+$/.test(bare(toks[j] ?? "")) && bare(toks[j + 1] ?? "") in MULT && !ends(toks[j]);

    let total = 0;
    let cur = 0;
    let seen = false;
    let j = i;
    let lastTrail = "";
    while (j < toks.length) {
      let t = numTok(toks, j, seen);
      if (!t && digitBeforeMult(j)) t = { type: "unit", v: Number(bare(toks[j])) };
      if (!t) break;
      const low = cur % 100;
      if (t.type === "mult") {
        if (t.v === 100) cur = Math.max(1, cur) * 100;
        else {
          total += Math.max(1, cur) * t.v;
          cur = 0;
        }
      } else if (t.type === "tens" || t.v >= 10) {
        if (low === 0) cur += t.v;
        else if (cur > 0 && cur < 10 && total === 0) cur = cur * 100 + t.v; // "six fifty"
        else break;
      } else {
        if (low === 0 && !(seen && cur === 0 && total === 0)) cur += t.v;
        else if (low >= 20 && low % 10 === 0) cur += t.v;
        else if (!seen) cur += t.v;
        else break;
      }
      seen = true;
      lastTrail = trail(toks[j]);
      j++;
      if (lastTrail) break;
    }
    if (seen) {
      out.push(String(total + cur) + lastTrail);
      i = j;
    } else {
      out.push(toks[i]);
      i++;
    }
  }
  return out.join(" ");
}

const FILLERS = /(^|\s)(um+|uh+|hmm+|matlab|basically|you know|dekhiye|kya bolte hain|toh)(?=[\s,.]|$),?/gi;

/** Removes fillers. Never touches haan / nahi / no / not. */
export function stripFillers(text: string): string {
  let out = text.replace(FILLERS, "$1");
  // "achha" is a filler unless it is the whole answer
  if (!/^\s*a+ch+a+[.!]?\s*$/i.test(out)) out = out.replace(/(^|\s)a+ch+a+,?(?=\s)/gi, "$1");
  out = out.replace(/\s{2,}/g, " ").replace(/^[\s,]+/, "").trim();
  return out ? out[0].toUpperCase() + out.slice(1) : out;
}

/** Numbers, decimals and BP into one canonical form. Keeps the words otherwise. */
export function normalize(text: string): string {
  return wordsToNumbers(text)
    .replace(/(\d{2,3})\s*(?:over|by|bata|upon|बटा)\s*(\d{2,3})/gi, "$1/$2")
    .replace(/\bsp\s?o\s?2\b|\bspo\s2\b/gi, "SpO2")
    .replace(/(\d)\s*(?:percent|%)/gi, "$1%")
    .trim();
}

export type Freq = "OD" | "BD" | "TDS" | "QID" | "SOS" | "HS";

const FREQ: [RegExp, Freq][] = [
  [/\b(qid|four times|4 times|4 baar|char baar|chaar baar)\b/i, "QID"],
  [/\b(tds|tid|thrice|three times|3 times|3 baar|teen baar)\b/i, "TDS"],
  [/\b(bd|bid|twice|two times|2 times|2 baar|do baar|subah[- ]shaam)\b/i, "BD"],
  [/\b(od|once|one time|1 time|1 baar|ek baar)\b/i, "OD"],
  [/\b(sos|prn|zarurat|as needed|when required|if needed)\b/i, "SOS"],
  [/\b(hs|at bedtime|bedtime|sote waqt)\b/i, "HS"],
];

export function parseFrequency(text: string): Freq | undefined {
  for (const [re, f] of FREQ) if (re.test(text)) return f;
  return undefined;
}

export function parseTiming(text: string): string | undefined {
  if (/khaa?ne ke baad|after (food|meals?)/i.test(text)) return "after food";
  if (/khaali pet|khali pet|empty stomach/i.test(text)) return "empty stomach";
  if (/before breakfast|nashte se pehle/i.test(text)) return "before breakfast";
  if (/khaa?ne se pehle|before (food|meals?)/i.test(text)) return "before food";
  return undefined;
}

const DUR = /(\d+(?:\.\d+)?)\s*(din|dino|dinon|days?|hafte|hafta|hafton|weeks?|mahine|mahina|months?|saal|years?)\b/i;

/** "teen din se" -> "3 days", "do hafte" -> "14 days", "ek mahina" -> "1 month". Expects normalised text. */
export function parseDuration(text: string): string | undefined {
  const m = text.match(DUR);
  if (!m) return undefined;
  const n = Number(m[1]);
  const u = m[2].toLowerCase();
  if (/^(din|day)/.test(u)) return `${n} ${n === 1 ? "day" : "days"}`;
  if (/^(haft|week)/.test(u)) return `${n * 7} days`;
  if (/^(mahin|month)/.test(u)) return `${n} ${n === 1 ? "month" : "months"}`;
  return `${n} ${n === 1 ? "year" : "years"}`;
}

export interface Strength {
  value: number;
  unit?: string;
  decimal: boolean;
}

/** The first dose number in a medicine phrase, ignoring durations and "3 times". */
export function parseStrength(text: string): Strength | undefined {
  const cleaned = text
    .replace(new RegExp(DUR.source, "gi"), " ")
    .replace(/\b\d+\s*(times|baar|bar)\b/gi, " ")
    .replace(/\b(bed|line|l)\s*\d+/gi, " ");
  const m = cleaned.match(/(\d+(?:\.\d+)?)\s*(mcg|microgram|micrograms|mg|milligram|milligrams|ml|iu|units?|g|gm)?\b/i);
  if (!m) return undefined;
  let unit = m[2]?.toLowerCase();
  if (unit?.startsWith("microgram")) unit = "mcg";
  if (unit?.startsWith("milligram")) unit = "mg";
  if (unit === "gm") unit = "g";
  return { value: Number(m[1]), unit, decimal: m[1].includes(".") };
}

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
/** Small numbers as words for spoken read-backs ("five days"). */
export function spokenNumber(n: number): string {
  return Number.isInteger(n) && n >= 0 && n <= 10 ? ONES[n] : String(n);
}
