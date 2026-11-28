// History questions are answered by reading the records, not by a model.
// "How has BP changed over six months?" → values, dates and sources.

import { findDuration, formatDate, hasAny, monthName, normalise } from "@/lib/text";
import type { LabRecord, VitalRecord } from "@/types";

export type Metric = "bp" | "pulse" | "weight" | "temperature" | "spo2" | "hba1c" | "sugar" | "hb" | "creatinine" | "tsh";

export const METRIC_LABELS: Record<Metric, string> = {
  bp: "BP",
  pulse: "Pulse",
  weight: "Weight",
  temperature: "Temperature",
  spo2: "SpO2",
  hba1c: "HbA1c",
  sugar: "Fasting sugar",
  hb: "Haemoglobin",
  creatinine: "Creatinine",
  tsh: "TSH",
};

const METRIC_WORDS: [Metric, string[]][] = [
  ["hba1c", ["hba1c", "hb a1c", "a1c", "h b a 1 c", "एचबीए1सी"]],
  ["bp", ["bp", "b p", "blood pressure", "बीपी", "ब्लड प्रेशर"]],
  ["sugar", ["sugar", "fasting", "fbs", "glucose", "शुगर"]],
  ["weight", ["weight", "wajan", "vajan", "wazan", "वजन", "वज़न"]],
  ["pulse", ["pulse", "heart rate", "पल्स"]],
  ["temperature", ["temperature", "fever chart", "bukhar", "टेम्परेचर"]],
  ["spo2", ["spo2", "oxygen", "saturation", "ऑक्सीजन"]],
  ["hb", ["hb", "haemoglobin", "hemoglobin", "khoon", "हीमोग्लोबिन"]],
  ["creatinine", ["creatinine", "kidney", "kft", "क्रिएटिनिन"]],
  ["tsh", ["tsh", "thyroid", "थायराइड"]],
];

const QUESTION_CUES = [
  "how", "what", "kaise", "kaisa", "kaisi", "kitna", "kitni", "kya", "trend", "change", "changed", "badla", "badli",
  "last", "pichle", "pichhle", "history", "show", "dikhao", "dikhaiye", "batao", "bataiye", "over", "past", "chart", "graph",
  "कैसे", "कैसा", "कितना", "पिछले", "दिखाओ", "बताओ", "क्या",
];

export interface HistoryQuery {
  metric: Metric;
  months: number;
}

/** Rule parser for spoken history questions. Null when it is not one. */
export function parseHistoryQuestion(text: string): HistoryQuery | null {
  const norm = normalise(text);
  if (!hasAny(norm, QUESTION_CUES)) return null;
  const metric = METRIC_WORDS.find(([, words]) => hasAny(norm, words))?.[0];
  if (!metric) return null;
  const d = findDuration(norm);
  let months = 6;
  if (d) {
    months = d.unit === "year" ? d.count * 12 : d.unit === "month" ? d.count : d.unit === "week" ? Math.max(1, Math.round(d.count / 4)) : 1;
  }
  return { metric, months };
}

export interface TrendPoint {
  date: string;
  value: number;
  /** Diastolic, for BP. */
  value2?: number;
  label: string; // "128/82"
  source: string;
}

export interface TrendAnswer {
  metric: Metric;
  months: number;
  points: TrendPoint[];
  unit: string;
  /** Short sentence for screen and speech. */
  text: string;
  found: boolean;
}

const VITAL_UNITS: Partial<Record<Metric, string>> = { bp: "mmHg", pulse: "/min", weight: "kg", temperature: "°F", spo2: "%" };
const LAB_TESTS: Partial<Record<Metric, string>> = { hba1c: "HbA1c", sugar: "FBS", hb: "Hb", creatinine: "Creatinine", tsh: "TSH" };

export function answerTrend(
  query: HistoryQuery,
  vitals: VitalRecord[],
  labs: LabRecord[],
  now: Date = new Date(),
): TrendAnswer {
  const since = new Date(now);
  since.setMonth(since.getMonth() - query.months);
  since.setDate(1);
  const inWindow = (iso: string) => new Date(iso) >= since && new Date(iso) <= now;

  let points: TrendPoint[] = [];
  let unit = VITAL_UNITS[query.metric] ?? "";

  if (query.metric === "bp") {
    points = vitals
      .filter((v) => v.systolic !== undefined && v.diastolic !== undefined && inWindow(v.date))
      .map((v) => ({ date: v.date, value: v.systolic!, value2: v.diastolic!, label: `${v.systolic}/${v.diastolic}`, source: v.source }));
  } else if (query.metric in VITAL_UNITS) {
    const key = ({ pulse: "pulse", weight: "weightKg", temperature: "tempF", spo2: "spo2" } as const)[query.metric as "pulse" | "weight" | "temperature" | "spo2"];
    points = vitals
      .filter((v) => v[key] !== undefined && inWindow(v.date))
      .map((v) => ({ date: v.date, value: v[key]!, label: String(v[key]), source: v.source }));
  } else {
    const test = LAB_TESTS[query.metric]!;
    const rows = labs.filter((l) => l.test === test && inWindow(l.date));
    unit = rows[0]?.unit ?? "";
    points = rows.map((l) => ({ date: l.date, value: l.value, label: String(l.value), source: l.source }));
  }
  points.sort((a, b) => a.date.localeCompare(b.date));

  const name = METRIC_LABELS[query.metric];
  if (points.length === 0) {
    return { ...query, points, unit, found: false, text: "Not found in records." };
  }
  if (points.length === 1) {
    return { ...query, points, unit, found: true, text: `Only one ${name} reading: ${points[0].label} on ${formatDate(points[0].date)}.` };
  }
  const first = points[0];
  const last = points[points.length - 1];
  const diff = last.value - first.value;
  const flat = Math.abs(diff) < Math.abs(first.value) * 0.02;
  const verb = flat ? "stayed near" : diff > 0 ? "rose from" : "fell from";
  const text = flat
    ? `${name} ${verb} ${last.label} from ${monthName(first.date)} to ${monthName(last.date)}. Chart on screen.`
    : `${name} ${verb} ${first.label} in ${monthName(first.date)} to ${last.label} in ${monthName(last.date)}. Chart on screen.`;
  return { ...query, points, unit, found: true, text };
}
