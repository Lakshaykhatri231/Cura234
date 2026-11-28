// Nurse vitals by voice: "Record BP 130 over 85, temperature 99, pulse 82".
// Parses what was said, flags values that cannot be right, and builds the
// read-back. Nothing here saves anything.

import { normalise } from "@/lib/text";

export interface ParsedVitals {
  systolic?: number;
  diastolic?: number;
  pulse?: number;
  tempF?: number;
  spo2?: number;
  weightKg?: number;
  respRate?: number;
  /** Parts that were heard but look wrong, e.g. "BP". Ask to repeat only these. */
  issues: string[];
  /** True when the temperature was said in Celsius and converted. */
  tempWasCelsius?: boolean;
}

const NUM = "(\\d{1,3}(?:\\.\\d)?)";
const GAP = "\\s*(?:is|hai|=|of|rate|level|:)?\\s*";

function grab(norm: string, words: string): number | undefined {
  const m = norm.match(new RegExp(`(?:${words})${GAP}${NUM}`));
  return m ? Number(m[1]) : undefined;
}

export function parseVitals(text: string): ParsedVitals {
  const norm = normalise(text);
  const v: ParsedVitals = { issues: [] };

  const bp = norm.match(
    new RegExp(`(?:bp|b p|blood pressure|बीपी|ब्लड प्रेशर)${GAP}${NUM}\\s*(?:\\/|over|by|upon|bata|baai|बटा|ओवर)\\s*${NUM}`),
  );
  if (bp) {
    v.systolic = Number(bp[1]);
    v.diastolic = Number(bp[2]);
    const ok = v.systolic >= 60 && v.systolic <= 260 && v.diastolic >= 30 && v.diastolic <= 160 && v.systolic > v.diastolic;
    if (!ok) v.issues.push("BP");
  } else if (/(?:bp|b p|blood pressure|बीपी)/.test(norm)) {
    v.issues.push("BP");
  }

  const temp = grab(norm, "temperature|temp|taapmaan|bukhar|टेम्परेचर|तापमान|बुखार");
  if (temp !== undefined) {
    if (temp >= 34 && temp <= 43) {
      v.tempF = Math.round(((temp * 9) / 5 + 32) * 10) / 10;
      v.tempWasCelsius = true;
    } else {
      v.tempF = temp;
      if (temp < 93 || temp > 108) v.issues.push("temperature");
    }
  }

  const pulse = grab(norm, "pulse|heart rate|nabz|पल्स|नब्ज");
  if (pulse !== undefined) {
    v.pulse = pulse;
    if (pulse < 30 || pulse > 220) v.issues.push("pulse");
  }

  const spo2 = grab(norm, "spo2|sp o2|s p o 2|oxygen|saturation|ऑक्सीजन");
  if (spo2 !== undefined) {
    v.spo2 = spo2;
    if (spo2 < 50 || spo2 > 100) v.issues.push("SpO2");
  }

  const weight = grab(norm, "weight|wajan|vajan|wazan|वजन|वज़न");
  if (weight !== undefined) {
    v.weightKg = weight;
    if (weight < 2 || weight > 250) v.issues.push("weight");
  }

  const rr = grab(norm, "respiratory rate|resp rate|respiration|r r");
  if (rr !== undefined) {
    v.respRate = rr;
    if (rr < 6 || rr > 60) v.issues.push("respiratory rate");
  }

  return v;
}

export function hasVitals(v: ParsedVitals): boolean {
  return [v.systolic, v.pulse, v.tempF, v.spo2, v.weightKg, v.respRate].some((x) => x !== undefined) || v.issues.length > 0;
}

/** "BP 130/85 mmHg, temperature 99°F, pulse 82 per minute" */
export function vitalsReadBack(v: ParsedVitals): string {
  const parts: string[] = [];
  if (v.systolic !== undefined && v.diastolic !== undefined) parts.push(`BP ${v.systolic}/${v.diastolic} mmHg`);
  if (v.tempF !== undefined) parts.push(`temperature ${v.tempF}°F`);
  if (v.pulse !== undefined) parts.push(`pulse ${v.pulse} per minute`);
  if (v.spo2 !== undefined) parts.push(`SpO2 ${v.spo2}%`);
  if (v.respRate !== undefined) parts.push(`respiratory rate ${v.respRate} per minute`);
  if (v.weightKg !== undefined) parts.push(`weight ${v.weightKg} kg`);
  return parts.join(", ");
}

/** Same values, phrased so a speech synthesiser reads them naturally. */
export function vitalsSpoken(v: ParsedVitals): string {
  return vitalsReadBack(v)
    .replace(/(\d+)\/(\d+) mmHg/, "$1 over $2")
    .replace(/°F/, " Fahrenheit")
    .replace(/SpO2 (\d+)%/, "S P O 2 $1 percent")
    .replace(/ kg/, " kilograms");
}
