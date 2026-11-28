// History Q&A: answers come only from recorded values, each with its date and source.
// If the data is not there the answer is "Not found in records". Pure functions.
import type { Answer, Encounter, Lang, Patient, Report, TrendPoint, VitalsRecord } from "@/types";
import { fmtDate, fmtDayMonth, fmtNumber, monthName } from "@/lib/text";
import { reply } from "@/lib/i18n/replies";

export interface PatientData {
  patient: Patient;
  encounters: Encounter[];
  reports: Report[];
  vitals: VitalsRecord[];
}

export interface Metric {
  key: string;
  label: string;
  unit: string;
  match: RegExp;
  from: "vital" | "report";
  name: string;
  target?: { a: number; b?: number; label: string };
}

export const METRICS: Metric[] = [
  { key: "bp", label: "BP", unit: "mmHg", match: /\bbp\b|blood pressure|b\.p|बीपी/i, from: "vital", name: "BP", target: { a: 130, b: 80, label: "Target 130/80" } },
  { key: "hba1c", label: "HbA1c", unit: "%", match: /hba1c|hb a1c|a1c|sugar|diabetes/i, from: "report", name: "HbA1c" },
  { key: "weight", label: "Weight", unit: "kg", match: /weight|vajan|wazan/i, from: "vital", name: "Weight" },
  { key: "egfr", label: "eGFR", unit: "mL/min", match: /egfr|gfr/i, from: "report", name: "eGFR" },
  { key: "creatinine", label: "Creatinine", unit: "mg/dL", match: /creatinine|kidney|kft/i, from: "report", name: "Creatinine" },
  { key: "tsh", label: "TSH", unit: "mIU/L", match: /\btsh\b|thyroid/i, from: "report", name: "TSH" },
  { key: "platelets", label: "Platelets", unit: "/µL", match: /platelet/i, from: "report", name: "Platelets" },
  { key: "hb", label: "Hb", unit: "g/dL", match: /\bhb\b|ha?emoglobin|anaemia|anemia/i, from: "report", name: "Hb" },
  { key: "pulse", label: "Pulse", unit: "/min", match: /pulse|heart rate/i, from: "vital", name: "Pulse" },
];

export function metricFor(text: string): Metric | undefined {
  return METRICS.find((m) => m.match.test(text));
}

const visitSource = (e: Encounter) => `OPD visit ${fmtDate(e.date)} · ${e.doctor}`;
const reportSource = (r: Report) => `Lab report ${r.id} · ${fmtDate(r.date)}`;

export function seriesFor(metric: Metric, data: PatientData): TrendPoint[] {
  const pts: TrendPoint[] = [];
  if (metric.from === "report") {
    for (const r of data.reports) {
      const v = r.values.find((x) => x.name === metric.name);
      if (v) pts.push({ date: r.date, label: fmtDate(r.date, false), a: v.value, source: reportSource(r) });
    }
  } else {
    const add = (date: string, value: string, source: string) => {
      const [a, b] = value.split("/").map(Number);
      if (!Number.isNaN(a)) pts.push({ date, label: fmtDate(date, false), a, b: Number.isNaN(b) ? undefined : b, source });
    };
    for (const e of data.encounters) {
      if (e.status === "draft") continue;
      const v = e.vitals.find((x) => x.kind === metric.name);
      if (v) add(e.date, v.value, visitSource(e));
    }
    for (const rec of data.vitals) {
      const v = rec.readings.find((x) => x.kind === metric.name);
      if (v) add(rec.at, v.value, `Ward chart ${fmtDate(rec.at, false)} · ${rec.by}`);
    }
  }
  return pts.sort((x, y) => x.date.localeCompare(y.date));
}

function show(metric: Metric, p: TrendPoint): string {
  const v = p.b !== undefined ? `${p.a}/${p.b}` : fmtNumber(p.a);
  return metric.unit === "%" ? `${v}%` : v;
}

/** "How has BP changed over six months?" */
export function answerTrend(metric: Metric, months: number, data: PatientData, lang: Lang, latestOnly = false): Answer {
  const all = seriesFor(metric, data);
  if (!all.length) return { text: reply("not_found", lang), found: false, sources: [] };
  // The window is counted back from the newest record, so "six months" means the last six months of data.
  const end = new Date(all[all.length - 1].date);
  const start = new Date(end);
  start.setMonth(start.getMonth() - months);
  const points = all.filter((p) => new Date(p.date) >= start);
  const first = points[0];
  const last = points[points.length - 1];
  const base: Omit<Answer, "text"> = {
    found: true, metric: metric.label, unit: metric.unit, points,
    seriesNames: metric.key === "bp" ? ["Systolic", "Diastolic"] : [metric.label],
    sources: [...new Set(points.map((p) => p.source))], target: metric.target,
  };
  if (latestOnly || points.length === 1) {
    const t = `${show(metric, last)} on ${fmtDayMonth(last.date)}`;
    return {
      ...base,
      text: reply("raw", lang, {
        en: `Last ${metric.label}: ${t}.`,
        hinglish: `Last ${metric.label}: ${show(metric, last)}, ${fmtDayMonth(last.date)} ko.`,
        hi: `पिछला ${metric.label}: ${show(metric, last)}, ${new Date(last.date).getDate()} ${monthName(last.date, true)} को।`,
      }),
    };
  }
  const sameMonth = monthName(first.date) === monthName(last.date);
  const when = (p: TrendPoint, hi = false) => (sameMonth ? (hi ? `${new Date(p.date).getDate()} ${monthName(p.date, true)}` : fmtDayMonth(p.date)) : monthName(p.date, hi));
  const verb = last.a > first.a ? "rose" : last.a < first.a ? "fell" : "stayed level";
  const prep = sameMonth ? "on" : "in";
  return {
    ...base,
    text: reply("raw", lang, {
      en: `${metric.label} ${verb} from ${show(metric, first)} ${prep} ${when(first)} to ${show(metric, last)} ${prep} ${when(last)}. Chart on screen.`,
      hinglish: `${metric.label} ${when(first)} mein ${show(metric, first)} tha, ${when(last)} mein ${show(metric, last)}. Chart screen par hai.`,
      hi: `${metric.label} ${when(first, true)} में ${show(metric, first)} था, ${when(last, true)} में ${show(metric, last)}। चार्ट स्क्रीन पर है।`,
    }),
  };
}

/** "Any ECG?", "Allergies?", "Last prescription?" */
export function answerFact(topic: string, data: PatientData, lang: Lang): Answer {
  const notFound: Answer = { text: reply("not_found", lang), found: false, sources: [] };
  if (/allerg/i.test(topic)) {
    if (!data.patient.allergies.length) return notFound;
    const list = data.patient.allergies.join(", ");
    return { text: reply("raw", lang, { en: `Allergies on record: ${list}.`, hinglish: `Record mein allergy: ${list}.`, hi: `रिकॉर्ड में एलर्जी: ${list}।` }), found: true, sources: ["Patient record"] };
  }
  if (/prescription|medicines?|dawai|rx\b/i.test(topic)) {
    const last = [...data.encounters].filter((e) => e.status !== "draft" && e.medications.length).sort((a, b) => b.date.localeCompare(a.date))[0];
    if (!last) return notFound;
    const meds = last.medications.map((m) => [m.brand, m.strength, m.frequency].filter(Boolean).join(" ")).join(", ");
    return {
      text: reply("raw", lang, { en: `Last prescription, ${fmtDayMonth(last.date)}: ${meds}.`, hinglish: `Last prescription, ${fmtDayMonth(last.date)}: ${meds}.`, hi: `पिछला प्रिस्क्रिप्शन, ${new Date(last.date).getDate()} ${monthName(last.date, true)}: ${meds}।` }),
      found: true, sources: [visitSource(last)],
    };
  }
  const wanted = topic.toLowerCase().replace(/[^a-z0-9 ]/g, "").trim();
  const report = [...data.reports]
    .filter((r) => wanted && (r.type.toLowerCase().replace(/[^a-z0-9 ]/g, "").includes(wanted) || r.values.some((v) => v.name.toLowerCase() === wanted)))
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  if (!report) return notFound;
  const vals = report.values.map((v) => `${v.name} ${fmtNumber(v.value)}`).join(", ") || report.summary || "";
  return {
    text: reply("raw", lang, { en: `${report.type}, ${fmtDayMonth(report.date)}: ${vals}`, hinglish: `${report.type}, ${fmtDayMonth(report.date)}: ${vals}`, hi: `${report.type}, ${new Date(report.date).getDate()} ${monthName(report.date, true)}: ${vals}` }).replace(/\.?$/, "."),
    found: true, sources: [reportSource(report)],
  };
}

/** Short factual alerts: rules over recorded values. Never a diagnosis. */
export function alertsFor(data: PatientData): string[] {
  const out: string[] = [];
  const bp = seriesFor(METRICS[0], { ...data, vitals: [] }).slice(-2);
  if (bp.length === 2 && bp.every((p) => p.a >= 140 || (p.b ?? 0) >= 90)) out.push("BP ≥140/90 on last 2 visits");
  const latest = (name: string) => {
    const m = METRICS.find((x) => x.name === name)!;
    return seriesFor(m, data).slice(-1)[0];
  };
  const egfr = latest("eGFR");
  if (egfr && egfr.a < 60) out.push(`eGFR ${egfr.a} · ${fmtDate(egfr.date, false)}`);
  const plt = latest("Platelets");
  if (plt && plt.a < 150000) out.push(`Platelets ${fmtNumber(plt.a)} · ${fmtDate(plt.date, false)}`);
  const hb = latest("Hb");
  if (hb && hb.a < 12) out.push(`Hb ${hb.a} · ${fmtDate(hb.date, false)}`);
  const a1c = latest("HbA1c");
  if (a1c && a1c.a >= 7.5) out.push(`HbA1c ${a1c.a}% · ${fmtDate(a1c.date, false)}`);
  return out;
}
