// History Assistant. Answers come only from this patient's stored records; there is no model behind it.
// A question is matched to a record type by keywords (English, Hinglish, Hindi). If nothing matches,
// the answer says so instead of guessing.
import type { Consultation, Patient, Prescription } from './types';
import { fmtDate, fmtShort } from './records';

export interface SourceRef { id: string; tab: 'timeline' | 'consultations' | 'prescriptions' | 'labs' | 'vitals'; label: string }
export interface Series { label: string; unit: string; points: { date: string; value: number }[]; ref?: [number, number] }
export interface Answer {
  question: string;
  text: string;
  chart?: { series: Series[] };
  table?: { head: string[]; rows: { cells: string[]; source: SourceRef }[] };
  sources: SourceRef[];
  found: boolean;
}

export const SUGGESTIONS = ['How has BP changed?', 'HbA1c trend', 'Current medicines', 'Allergies', 'Last visit', 'Recent labs'];

const has = (q: string, re: RegExp) => re.test(q);

export function ask(question: string, p: Patient, consultations: Consultation[], prescriptions: Prescription[]): Answer {
  const q = question.toLowerCase();
  const vit = [...p.vitals].sort((a, b) => a.date.localeCompare(b.date));
  const vRef = (id: string, date: string): SourceRef => ({ id, tab: 'vitals', label: `Vitals · ${fmtShort(date)}` });
  const lRef = (id: string, date: string, test: string): SourceRef => ({ id, tab: 'labs', label: `${test} · ${fmtShort(date)}` });
  const none = (what: string): Answer => ({ question, text: `No ${what} found in ${p.name}'s records.`, sources: [], found: false });

  if (has(q, /\bbp\b|blood pressure|pressure|बीपी|रक्तचाप/)) {
    const rows = vit.filter((v) => v.bp);
    if (!rows.length) return none('blood pressure readings');
    const a = rows[0], b = rows[rows.length - 1];
    const dir = b.bp![0] < a.bp![0] ? 'fell' : b.bp![0] > a.bp![0] ? 'rose' : 'stayed';
    return {
      question, found: true,
      text: `Blood pressure ${dir} from ${a.bp![0]}/${a.bp![1]} mmHg on ${fmtDate(a.date)} to ${b.bp![0]}/${b.bp![1]} mmHg on ${fmtDate(b.date)}, across ${rows.length} readings.`,
      chart: { series: [
        { label: 'Systolic', unit: 'mmHg', points: rows.map((v) => ({ date: v.date, value: v.bp![0] })), ref: [90, 130] },
        { label: 'Diastolic', unit: 'mmHg', points: rows.map((v) => ({ date: v.date, value: v.bp![1] })) },
      ] },
      table: { head: ['Date', 'BP (mmHg)', 'Pulse'], rows: rows.slice().reverse().map((v) => ({ cells: [fmtDate(v.date), `${v.bp![0]}/${v.bp![1]}`, v.pulse ? `${v.pulse} /min` : '—'], source: vRef(v.id, v.date) })) },
      sources: rows.map((v) => vRef(v.id, v.date)),
    };
  }
  const labQ: [RegExp, string][] = [
    [/hba1c|a1c|diabetes|sugar control/, 'HbA1c'], [/fasting|fbs|glucose|sugar|शुगर/, 'Fasting blood sugar'], [/ldl|cholesterol|lipid/, 'LDL cholesterol'],
    [/tsh|thyroid|थायराइड/, 'TSH'], [/\bhb\b|haemoglobin|hemoglobin|anaemia|anemia|खून/, 'Haemoglobin'], [/ferritin|iron/, 'Serum ferritin'],
    [/creatinine|kidney|kft/, 'Serum creatinine'], [/vitamin d/, 'Vitamin D (25-OH)'], [/eosinophil/, 'Absolute eosinophil count'],
  ];
  for (const [re, test] of labQ) {
    if (!has(q, re)) continue;
    const rows = p.labs.filter((l) => l.test === test).sort((a, b) => a.date.localeCompare(b.date));
    if (!rows.length) {
      if (test === 'Fasting blood sugar' && vit.some((v) => v.sugar)) {
        const s = vit.filter((v) => v.sugar);
        return { question, found: true, text: `No fasting sugar lab reports, but ${s.length} clinic sugar readings: ${s[0].sugar} mg/dL on ${fmtDate(s[0].date)} to ${s[s.length - 1].sugar} mg/dL on ${fmtDate(s[s.length - 1].date)}.`,
          chart: { series: [{ label: 'Clinic sugar', unit: 'mg/dL', points: s.map((v) => ({ date: v.date, value: v.sugar! })) }] },
          table: { head: ['Date', 'Sugar (mg/dL)'], rows: s.slice().reverse().map((v) => ({ cells: [fmtDate(v.date), String(v.sugar)], source: vRef(v.id, v.date) })) }, sources: s.map((v) => vRef(v.id, v.date)) };
      }
      continue;
    }
    const a = rows[0], b = rows[rows.length - 1];
    const text = rows.length === 1
      ? `${test} was ${b.value} ${b.unit} on ${fmtDate(b.date)} (reference ${b.range})${b.flag ? `, ${b.flag === 'high' ? 'above' : 'below'} range` : ', within range'}.`
      : `${test} went from ${a.value} ${a.unit} on ${fmtDate(a.date)} to ${b.value} ${b.unit} on ${fmtDate(b.date)} (reference ${b.range}). The latest value is ${b.flag ? `${b.flag === 'high' ? 'above' : 'below'} range` : 'within range'}.`;
    return {
      question, found: true, text,
      chart: rows.length > 1 ? { series: [{ label: test, unit: b.unit, points: rows.map((l) => ({ date: l.date, value: l.value })) }] } : undefined,
      table: { head: ['Date', test, 'Reference'], rows: rows.slice().reverse().map((l) => ({ cells: [fmtDate(l.date), `${l.value} ${l.unit}${l.flag ? (l.flag === 'high' ? ' ↑' : ' ↓') : ''}`, l.range], source: lRef(l.id, l.date, test) })) },
      sources: rows.map((l) => lRef(l.id, l.date, test)),
    };
  }
  if (has(q, /weight|wajan|वजन/)) {
    const rows = vit.filter((v) => v.weight);
    if (!rows.length) return none('weight readings');
    return { question, found: true, text: `Weight went from ${rows[0].weight} kg on ${fmtDate(rows[0].date)} to ${rows[rows.length - 1].weight} kg on ${fmtDate(rows[rows.length - 1].date)}.`,
      chart: { series: [{ label: 'Weight', unit: 'kg', points: rows.map((v) => ({ date: v.date, value: v.weight! })) }] },
      table: { head: ['Date', 'Weight'], rows: rows.slice().reverse().map((v) => ({ cells: [fmtDate(v.date), `${v.weight} kg`], source: vRef(v.id, v.date) })) }, sources: rows.map((v) => vRef(v.id, v.date)) };
  }
  if (has(q, /allerg|एलर्जी/)) {
    if (!p.allergies.length) return { question, found: true, text: `No drug allergies are recorded for ${p.name}.`, sources: [] };
    return { question, found: true, text: `${p.allergies.length} recorded allerg${p.allergies.length === 1 ? 'y' : 'ies'}: ${p.allergies.map((a) => a.substance).join(', ')}.`,
      table: { head: ['Substance', 'Reaction'], rows: p.allergies.map((a) => ({ cells: [a.substance, a.reaction], source: { id: 'allergies', tab: 'timeline', label: 'Patient record · allergies' } })) },
      sources: [{ id: 'allergies', tab: 'timeline', label: 'Patient record · allergies' }] };
  }
  if (has(q, /medic|medicine|drug|dawa|dawai|tablet|दवा|दवाई|prescri/)) {
    const last = prescriptions.filter((r) => r.patientId === p.id).sort((a, b) => b.approvedAt.localeCompare(a.approvedAt))[0];
    const src: SourceRef[] = [{ id: 'medicines', tab: 'timeline', label: 'Patient record · current medicines' }, ...(last ? [{ id: last.id, tab: 'prescriptions' as const, label: `${last.id} · ${fmtShort(last.approvedAt)}` }] : [])];
    if (!p.medicines.length) return { question, found: true, text: `No current medicines are recorded for ${p.name}.`, sources: src.slice(1) };
    return { question, found: true, text: `${p.name} is recorded as taking ${p.medicines.length} medicine${p.medicines.length === 1 ? '' : 's'}.${last ? ` The last approved prescription is ${last.id} from ${fmtDate(last.approvedAt)}.` : ''}`,
      table: { head: ['Medicine', 'Dose', 'Frequency', 'Since'], rows: p.medicines.map((m) => ({ cells: [m.name, m.dose, m.frequency, m.since ?? '—'], source: src[0] })) }, sources: src };
  }
  if (has(q, /last visit|previous|pichli|pichhli|last time|पिछली|consultation|visit/)) {
    const cs = consultations.filter((c) => c.patientId === p.id).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    if (!cs.length) return none('consultations');
    const c = cs.find((x) => x.status === 'approved') ?? cs[0];
    return { question, found: true, text: `Last completed visit: ${fmtDate(c.startedAt)}, ${c.reason ?? 'consultation'}. ${c.summary ?? ''}`.trim(),
      table: { head: ['Date', 'Reason', 'Status'], rows: cs.slice(0, 5).map((x) => ({ cells: [fmtDate(x.startedAt), x.reason ?? 'Consultation', x.status === 'approved' ? 'Completed' : 'In progress'], source: { id: x.id, tab: 'consultations', label: `${x.id} · ${fmtShort(x.startedAt)}` } })) },
      sources: [{ id: c.id, tab: 'consultations', label: `${c.id} · ${fmtShort(c.startedAt)}` }] };
  }
  if (has(q, /lab|report|test|जांच|रिपोर्ट/)) {
    const rows = [...p.labs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
    if (!rows.length) return none('lab reports');
    return { question, found: true, text: `${rows.length} most recent lab results, newest first. ${rows.filter((r) => r.flag).length} outside the reference range.`,
      table: { head: ['Date', 'Test', 'Result', 'Reference'], rows: rows.map((l) => ({ cells: [fmtDate(l.date), l.test, `${l.value} ${l.unit}${l.flag ? (l.flag === 'high' ? ' ↑' : ' ↓') : ''}`, l.range], source: lRef(l.id, l.date, l.test) })) },
      sources: rows.map((l) => lRef(l.id, l.date, l.test)) };
  }
  return { question, text: `Not found in ${p.name}'s records. The History Assistant answers only from recorded vitals, labs, medicines, allergies and visits. Try one of the suggestions.`, sources: [], found: false };
}
