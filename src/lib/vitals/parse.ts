// Vitals from speech: "Record BP 130 over 85, temperature 99, pulse 82". Pure functions.
import type { VitalKind, VitalReading } from "@/types";
import { normalize } from "@/lib/nlp/normalize";

const PATTERNS: [VitalKind, RegExp][] = [
  ["BP", /(?:\bbp\b|b\.p\.?|blood pressure)[^\d]{0,14}(\d{2,3})\s*\/\s*(\d{2,3})/i],
  ["Temp", /(?:\btemp(?:erature)?\b|taapmaan|तापमान)[^\d]{0,12}(\d{2,3}(?:\.\d)?)/i],
  ["Pulse", /(?:\bpulse\b|heart rate|\bhr\b|nabz)[^\d]{0,12}(\d{2,3})/i],
  ["SpO2", /(?:spo2|oxygen|saturation|o2 sat)[^\d]{0,14}(\d{2,3})/i],
  ["RR", /(?:\brr\b|resp(?:iratory)? rate|respiration)[^\d]{0,12}(\d{1,2})/i],
  ["RBS", /(?:\brbs\b|\bgrbs\b|random sugar|blood sugar|\bsugar\b|glucose)[^\d]{0,12}(\d{2,3})/i],
  ["Pain", /\bpain(?: score)?[^\d]{0,10}(\d{1,2})\b/i],
  ["Weight", /(?:\bweight\b|vajan|wazan)[^\d]{0,12}(\d{2,3}(?:\.\d)?)/i],
];

const UNIT: Record<VitalKind, string> = {
  BP: "mmHg", Temp: "°F", Pulse: "/min", SpO2: "%", RR: "/min", RBS: "mg/dL", Pain: "/10", Weight: "kg",
};

export function parseVitals(spoken: string): VitalReading[] {
  const text = normalize(spoken);
  const out: VitalReading[] = [];
  for (const [kind, re] of PATTERNS) {
    const m = text.match(re);
    if (!m) continue;
    if (kind === "BP") out.push({ kind, value: `${m[1]}/${m[2]}`, unit: UNIT.BP });
    else if (kind === "Temp") {
      const n = Number(m[1]);
      // A bare temperature of 35-42 is Celsius, 95-108 is Fahrenheit.
      out.push({ kind, value: m[1], unit: n < 50 ? "°C" : "°F" });
    } else out.push({ kind, value: m[1], unit: UNIT[kind] });
  }
  return out;
}

const PLAUSIBLE: Record<VitalKind, [number, number]> = {
  BP: [60, 260], Temp: [32, 110], Pulse: [30, 220], SpO2: [50, 100], RR: [5, 60], RBS: [20, 700], Pain: [0, 10], Weight: [2, 250],
};

export const VITAL_NAME: Record<VitalKind, string> = {
  BP: "BP", Temp: "temperature", Pulse: "pulse", SpO2: "SpO2", RR: "respiratory rate", RBS: "sugar", Pain: "pain score", Weight: "weight",
};

/** The first reading that cannot be right. Cura asks to repeat only that one. */
export function implausible(readings: VitalReading[]): VitalKind | undefined {
  for (const r of readings) {
    const [lo, hi] = PLAUSIBLE[r.kind];
    if (r.kind === "BP") {
      const [s, dia] = r.value.split("/").map(Number);
      if (s < lo || s > hi || dia < 30 || dia > 160 || dia >= s) return "BP";
    } else {
      const n = Number(r.value);
      if (Number.isNaN(n) || n < lo || n > hi) return r.kind;
      if (r.kind === "Temp" && n > 43 && n < 90) return "Temp";
    }
  }
  return undefined;
}

/** A plain statement about a recorded value against a reference range. Not a diagnosis. */
export function rangeFlag(r: VitalReading): string | undefined {
  const n = Number(r.value);
  switch (r.kind) {
    case "BP": {
      const [s, dia] = r.value.split("/").map(Number);
      if (s >= 140 || dia >= 90) return `BP ${r.value} · at or above 140/90`;
      if (s < 90 || dia < 60) return `BP ${r.value} · below 90/60`;
      return undefined;
    }
    case "Temp": {
      const f = r.unit === "°C" ? n * 1.8 + 32 : n;
      return f > 100.4 ? `Temp ${r.value}${r.unit} · above ${r.unit === "°C" ? "38°C" : "100.4°F"}` : undefined;
    }
    case "Pulse":
      return n > 100 ? `Pulse ${n} · above 100` : n < 60 ? `Pulse ${n} · below 60` : undefined;
    case "SpO2":
      return n < 94 ? `SpO2 ${n} · below 94` : undefined;
    case "RR":
      return n > 20 ? `RR ${n} · above 20` : n < 12 ? `RR ${n} · below 12` : undefined;
    case "RBS":
      return n > 200 ? `RBS ${n} · above 200` : n < 70 ? `RBS ${n} · below 70` : undefined;
    default:
      return undefined;
  }
}

export function formatReading(r: VitalReading): string {
  const tight = r.unit.startsWith("°") || r.unit === "%" || r.unit === "/10";
  return `${r.value}${tight ? "" : " "}${r.unit}`;
}
