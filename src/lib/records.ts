import type { Consultation, LabResult, Patient, Prescription, VitalReading } from './types';

/* ---------- formatting ---------- */
export const fmtDate = (iso: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  new Date(iso).toLocaleDateString('en-IN', opts);
export const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
export const fmtShort = (iso: string) => fmtDate(iso, { day: 'numeric', month: 'short' });
export function relDay(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const diff = Math.round((new Date(today.toDateString()).getTime() - new Date(d.toDateString()).getTime()) / 86_400_000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff < 7) return `${diff} days ago`;
  if (diff < 60) { const w = Math.round(diff / 7); return `${w} week${w === 1 ? '' : 's'} ago`; }
  return fmtDate(iso);
}
export const sexLabel = (s: Patient['sex']) => (s === 'M' ? 'Male' : s === 'F' ? 'Female' : 'Other');
export const initials = (name: string) => name.split(' ').map((n) => n[0]).slice(0, 2).join('');
export const isToday = (iso: string) => new Date(iso).toDateString() === new Date().toDateString();

export function lastVisit(p: Patient, consultations: Consultation[]) {
  const dates = [...consultations.filter((c) => c.patientId === p.id).map((c) => c.startedAt), ...p.vitals.map((v) => v.date)].sort();
  return dates[dates.length - 1];
}

export const STAGE_LABEL: Record<Consultation['status'], string> = {
  live: 'Recording in progress', notes: 'Notes awaiting review', rx: 'Prescription awaiting approval', approved: 'Completed',
};
export function consultationHref(c: Consultation) {
  if (c.status === 'notes') return `/app/consultations/${c.id}/notes`;
  if (c.status === 'rx') return `/app/consultations/${c.id}/prescription`;
  if (c.status === 'approved' && c.prescriptionId) return `/app/prescriptions/${c.prescriptionId}`;
  return `/app/consultations/${c.id}`;
}

/* ---------- timeline ---------- */
export type EventKind = 'consultation' | 'prescription' | 'lab' | 'vitals';
export interface TimelineEvent { id: string; kind: EventKind; date: string; title: string; detail: string; href?: string; flag?: string }

export function timeline(p: Patient, consultations: Consultation[], prescriptions: Prescription[]): TimelineEvent[] {
  const ev: TimelineEvent[] = [];
  for (const c of consultations.filter((x) => x.patientId === p.id)) {
    ev.push({ id: c.id, kind: 'consultation', date: c.startedAt, title: c.reason ?? 'Consultation', detail: c.status === 'approved' ? c.summary ?? 'Completed' : STAGE_LABEL[c.status], href: consultationHref(c), flag: c.status !== 'approved' ? 'In progress' : undefined });
  }
  for (const r of prescriptions.filter((x) => x.patientId === p.id)) {
    ev.push({ id: r.id, kind: 'prescription', date: r.approvedAt, title: `Prescription approved · ${r.items.length} medicine${r.items.length === 1 ? '' : 's'}`, detail: r.items.map((i) => i.name).join(', ') || r.tests.join(', '), href: `/app/prescriptions/${r.id}` });
  }
  const byDate = new Map<string, LabResult[]>();
  for (const l of p.labs) byDate.set(l.date.slice(0, 10), [...(byDate.get(l.date.slice(0, 10)) ?? []), l]);
  for (const [, ls] of byDate) {
    ev.push({ id: ls[0].id, kind: 'lab', date: ls[0].date, title: `Lab report · ${ls.map((l) => l.test).join(', ')}`, detail: ls.map((l) => `${l.test} ${l.value} ${l.unit}`).join(' · '), flag: ls.some((l) => l.flag) ? 'Out of range' : undefined });
  }
  for (const v of p.vitals) ev.push({ id: v.id, kind: 'vitals', date: v.date, title: 'Vitals recorded', detail: vitalsText(v) });
  return ev.sort((a, b) => b.date.localeCompare(a.date));
}

export function vitalsText(v: VitalReading) {
  return [v.bp && `BP ${v.bp[0]}/${v.bp[1]}`, v.pulse && `Pulse ${v.pulse}`, v.temp && `Temp ${v.temp} °F`, v.spo2 && `SpO₂ ${v.spo2}%`, v.sugar && `Sugar ${v.sugar} mg/dL`, v.weight && `Wt ${v.weight} kg`].filter(Boolean).join(' · ');
}
export const latestVitals = (p: Patient) => [...p.vitals].sort((a, b) => b.date.localeCompare(a.date))[0];
