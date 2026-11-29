import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Activity, AlertTriangle, ArrowRight, ChevronRight, FileText, FlaskConical, Mic, Pill, Search, Stethoscope } from 'lucide-react';
import { AllergyChips, Avatar, EASE, LineChart, Tabs, useTitle } from '../../components/ui';
import { HistoryAssistant } from '../../components/HistoryAssistant';
import { useStore } from '../../lib/store';
import { consultationHref, fmtDate, latestVitals, sexLabel, timeline, vitalsText, type EventKind } from '../../lib/records';
import type { SourceRef } from '../../lib/history';
import NotFound from '../NotFound';
import { StatusChip } from './Overview';

type Tab = 'timeline' | 'consultations' | 'prescriptions' | 'labs' | 'vitals';
const KIND_ICON: Record<EventKind, typeof Activity> = { consultation: Stethoscope, prescription: FileText, lab: FlaskConical, vitals: Activity };
const KIND_LABEL: Record<EventKind, string> = { consultation: 'Consultation', prescription: 'Prescription', lab: 'Lab report', vitals: 'Vitals' };

export default function PatientProfile() {
  const { id } = useParams();
  const { patients, consultations, prescriptions, startConsultation } = useStore();
  const p = patients.find((x) => x.id === id);
  useTitle(p ? `${p.name} · Cura` : 'Patient not found · Cura');
  const nav = useNavigate();
  const [tab, setTab] = useState<Tab>('timeline');
  const [flash, setFlash] = useState<string | null>(null);
  const [tq, setTq] = useState('');

  const events = useMemo(() => (p ? timeline(p, consultations, prescriptions) : []), [p, consultations, prescriptions]);
  useEffect(() => {
    if (!flash) return;
    const t1 = setTimeout(() => document.getElementById(`rec-${flash}`)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' }), 80);
    const t2 = setTimeout(() => setFlash(null), 2200);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [flash]);

  if (!p) return <NotFound inApp what="patient" />;
  const pc = consultations.filter((c) => c.patientId === p.id).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const pr = prescriptions.filter((r) => r.patientId === p.id).sort((a, b) => b.approvedAt.localeCompare(a.approvedAt));
  const labs = [...p.labs].sort((a, b) => b.date.localeCompare(a.date));
  const vit = [...p.vitals].sort((a, b) => b.date.localeCompare(a.date));
  const lv = latestVitals(p);
  const open = pc.find((c) => c.status !== 'approved');
  const filteredEvents = events.filter((e) => !tq.trim() || `${e.title} ${e.detail} ${KIND_LABEL[e.kind]} ${fmtDate(e.date)}`.toLowerCase().includes(tq.toLowerCase()));

  const start = () => nav(`/app/consultations/${startConsultation(p.id)}`);
  const onSource = (s: SourceRef) => {
    if (s.id === 'allergies' || s.id === 'medicines') { setFlash(s.id); return; }
    setTab(s.tab); setFlash(s.id);
  };
  const flashCls = (rid: string) => (flash === rid ? 'bg-voice-soft/70 ring-2 ring-voice/50' : '');

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-1.5 text-[13px] text-quiet">
        <Link to="/app/patients" className="font-medium hover:text-ink">Patients</Link><ChevronRight className="size-3.5" aria-hidden="true" /><span className="text-ink-2">{p.name}</span>
      </nav>

      <header className="flex flex-wrap items-start justify-between gap-5">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar name={p.name} size={60} />
          <div className="min-w-0">
            <h1 className="font-display text-[clamp(1.9rem,1.5rem+1.2vw,2.6rem)] leading-[1.05] tracking-[-0.015em]" style={{ fontVariationSettings: '"opsz" 48' }}>{p.name}</h1>
            <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[13.5px] text-ink-2">
              <span className="mono">{p.id}</span><span>{p.age} years</span><span>{sexLabel(p.sex)}</span>{p.bloodGroup && <span>Blood group {p.bloodGroup}</span>}<span className="mono">{p.phone}</span><span>{p.city}</span>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {open && <Link to={consultationHref(open)} className="btn btn-secondary btn-lg">Continue consultation<ArrowRight className="arrow size-4" aria-hidden="true" /></Link>}
          <button type="button" onClick={start} className="btn btn-primary btn-lg"><Mic className="size-[18px]" aria-hidden="true" />Start consultation</button>
        </div>
      </header>

      <div className="mt-8 grid gap-4 lg:grid-cols-3">
        <section id="rec-allergies" aria-labelledby="h-all" className={`rounded-[14px] border p-5 transition-shadow ${p.allergies.length ? 'border-clay/30 bg-clay-soft/40' : 'hair bg-sheet'} ${flashCls('allergies')}`}>
          <h2 id="h-all" className="mb-3 flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.05em] text-ink-2">
            <AlertTriangle className={`size-4 ${p.allergies.length ? 'text-clay' : 'text-quiet'}`} aria-hidden="true" />Allergies
          </h2>
          {p.allergies.length ? (
            <ul className="space-y-2">{p.allergies.map((a) => <li key={a.substance}><span className="font-semibold text-clay">{a.substance}</span><span className="block text-[13px] text-ink-2">{a.reaction}</span></li>)}</ul>
          ) : <AllergyChips allergies={[]} />}
        </section>
        <section id="rec-medicines" aria-labelledby="h-med" className={`rounded-[14px] border hair bg-sheet p-5 ${flashCls('medicines')}`}>
          <h2 id="h-med" className="mb-3 flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.05em] text-ink-2"><Pill className="size-4 text-quiet" aria-hidden="true" />Current medicines</h2>
          {p.medicines.length ? (
            <ul className="space-y-2">{p.medicines.map((m) => <li key={m.name} className="flex items-baseline justify-between gap-3"><span className="font-semibold">{m.name}</span><span className="text-right text-[13px] text-ink-2"><span className="mono">{m.dose}</span> · {m.frequency}</span></li>)}</ul>
          ) : <p className="text-sm text-quiet">No current medicines recorded.</p>}
        </section>
        <section aria-labelledby="h-vit" className="rounded-[14px] border hair bg-sheet p-5">
          <h2 id="h-vit" className="mb-3 flex items-center justify-between gap-2 text-[13px] font-semibold uppercase tracking-[0.05em] text-ink-2">
            <span className="flex items-center gap-2"><Activity className="size-4 text-quiet" aria-hidden="true" />Latest vitals</span>
            {lv && <span className="mono text-[11.5px] font-medium normal-case tracking-normal text-quiet">{fmtDate(lv.date)}</span>}
          </h2>
          {lv ? (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
              {lv.bp && <Vital k="BP" v={`${lv.bp[0]}/${lv.bp[1]}`} u="mmHg" />}
              {lv.pulse && <Vital k="Pulse" v={lv.pulse} u="/min" />}
              {lv.sugar && <Vital k="Sugar" v={lv.sugar} u="mg/dL" />}
              {lv.weight && <Vital k="Weight" v={lv.weight} u="kg" />}
              {lv.spo2 && <Vital k="SpO₂" v={lv.spo2} u="%" />}
            </dl>
          ) : <p className="text-sm text-quiet">No vitals recorded yet.</p>}
        </section>
      </div>

      <div className="mt-6"><HistoryAssistant patient={p} onSource={onSource} /></div>

      <section aria-label="Records" className="mt-10">
        <div className="mb-4 rounded-xl bg-band/70 p-1">
          <Tabs label="Patient records" value={tab} onChange={setTab} tabs={[
            { id: 'timeline', label: 'Timeline', count: events.length }, { id: 'consultations', label: 'Consultations', count: pc.length },
            { id: 'prescriptions', label: 'Prescriptions', count: pr.length }, { id: 'labs', label: 'Labs', count: labs.length }, { id: 'vitals', label: 'Vitals', count: vit.length },
          ]} />
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={tab} role="tabpanel" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.22, ease: EASE } }} exit={{ opacity: 0, transition: { duration: 0.14 } }}>
            {tab === 'timeline' && (
              <div>
                <div className="relative mb-4 max-w-sm">
                  <label htmlFor="tl-q" className="sr-only">Search the timeline</label>
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-quiet" aria-hidden="true" />
                  <input id="tl-q" type="search" value={tq} onChange={(e) => setTq(e.target.value)} placeholder="Search the timeline" className="field pl-9" />
                </div>
                {filteredEvents.length === 0 && <p className="py-6 text-sm text-quiet">Nothing on the timeline matches “{tq}”.</p>}
                <ol className="relative ml-3 border-l hair">
                  {filteredEvents.map((e) => {
                    const Icon = KIND_ICON[e.kind];
                    const body = (
                      <>
                        <span className={`absolute -left-[15px] top-3.5 grid size-[29px] place-items-center rounded-full border-2 border-canvas ${e.kind === 'prescription' ? 'bg-pine text-sheet' : e.kind === 'consultation' ? 'bg-ink text-sheet' : 'bg-band text-ink-2'}`}><Icon className="size-3.5" aria-hidden="true" /></span>
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                          <span className="mono text-[12px] text-quiet">{fmtDate(e.date)}</span>
                          <span className="text-[11.5px] font-semibold uppercase tracking-[0.05em] text-quiet">{KIND_LABEL[e.kind]}</span>
                          {e.flag && <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${e.flag === 'Out of range' ? 'bg-clay-soft text-clay' : 'bg-voice-soft text-voice-ink'}`}>{e.flag}</span>}
                        </div>
                        <div className="mt-0.5 font-semibold">{e.title}</div>
                        <div className="text-[13.5px] text-ink-2">{e.detail}</div>
                      </>
                    );
                    return (
                      <li key={e.id} id={`rec-${e.id}`} className={`relative rounded-xl py-3 pl-8 pr-3 transition-colors ${flashCls(e.id)}`}>
                        {e.href ? <Link to={e.href} className="block rounded-lg hover:[&_.font-semibold]:text-pine">{body}</Link> : body}
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}
            {tab === 'consultations' && (
              <ul className="divide-y divide-line overflow-hidden rounded-[14px] border hair bg-sheet">
                {pc.length === 0 && <li className="px-5 py-8 text-sm text-quiet">No consultations yet. Start one above.</li>}
                {pc.map((c) => (
                  <li key={c.id} id={`rec-${c.id}`} className={flashCls(c.id)}>
                    <Link to={consultationHref(c)} className="row-link flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-4">
                      <span className="mono w-[110px] text-[12.5px] text-quiet">{fmtDate(c.startedAt)}</span>
                      <span className="min-w-0 flex-1"><span className="block font-semibold">{c.reason ?? 'Consultation'}</span><span className="block text-[13.5px] text-ink-2">{c.summary ?? `${c.transcript.length} transcript lines`}</span></span>
                      <StatusChip status={c.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {tab === 'prescriptions' && (
              <ul className="divide-y divide-line overflow-hidden rounded-[14px] border hair bg-sheet">
                {pr.length === 0 && <li className="px-5 py-8 text-sm text-quiet">No approved prescriptions yet.</li>}
                {pr.map((r) => (
                  <li key={r.id} id={`rec-${r.id}`} className={flashCls(r.id)}>
                    <Link to={`/app/prescriptions/${r.id}`} className="row-link flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-4">
                      <span className="mono w-[110px] text-[12.5px] text-quiet">{fmtDate(r.approvedAt)}</span>
                      <span className="min-w-0 flex-1"><span className="block font-semibold">{r.diagnosis || 'Prescription'}</span><span className="block text-[13.5px] text-ink-2">{r.items.map((i) => `${i.name} ${i.dose}`).join(' · ') || r.tests.join(', ')}</span></span>
                      <span className="mono text-[12px] text-quiet">{r.id}</span><ArrowRight className="size-4 text-quiet" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {tab === 'labs' && (
              <div className="overflow-x-auto rounded-[14px] border hair bg-sheet">
                <table className="w-full min-w-[560px] text-[13.5px]">
                  <thead><tr className="border-b hair bg-band/50 text-left text-[12px] uppercase tracking-[0.05em] text-quiet"><th className="px-5 py-2.5 font-semibold">Date</th><th className="px-3 py-2.5 font-semibold">Test</th><th className="px-3 py-2.5 font-semibold">Result</th><th className="px-3 py-2.5 font-semibold">Reference</th><th className="px-5 py-2.5 font-semibold">Source</th></tr></thead>
                  <tbody>
                    {labs.length === 0 && <tr><td colSpan={5} className="px-5 py-8 text-quiet">No lab results recorded.</td></tr>}
                    {labs.map((l) => (
                      <tr key={l.id} id={`rec-${l.id}`} className={`border-b hair last:border-b-0 ${flashCls(l.id)}`}>
                        <td className="mono px-5 py-3 text-[12.5px] text-quiet">{fmtDate(l.date)}</td><td className="px-3 py-3 font-semibold">{l.test}</td>
                        <td className={`mono px-3 py-3 font-medium ${l.flag ? 'text-clay' : ''}`}>{l.value} {l.unit}{l.flag && <span className="ml-1.5 font-sans text-[11.5px] font-semibold">{l.flag === 'high' ? 'High' : 'Low'}</span>}</td>
                        <td className="mono px-3 py-3 text-ink-2">{l.range}</td><td className="px-5 py-3 text-ink-2">{l.source}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {tab === 'vitals' && (
              <div className="space-y-4">
                {vit.filter((v) => v.bp).length > 1 && (
                  <div className="rounded-[14px] border hair bg-sheet p-5">
                    <h3 className="mb-3 text-[13px] font-semibold uppercase tracking-[0.05em] text-ink-2">Blood pressure</h3>
                    <LineChart label="Blood pressure over time" series={[
                      { label: 'Systolic', unit: 'mmHg', points: [...vit].reverse().filter((v) => v.bp).map((v) => ({ date: v.date, value: v.bp![0] })) },
                      { label: 'Diastolic', unit: 'mmHg', points: [...vit].reverse().filter((v) => v.bp).map((v) => ({ date: v.date, value: v.bp![1] })) },
                    ]} />
                  </div>
                )}
                <ul className="divide-y divide-line overflow-hidden rounded-[14px] border hair bg-sheet">
                  {vit.length === 0 && <li className="px-5 py-8 text-sm text-quiet">No vitals recorded.</li>}
                  {vit.map((v) => (
                    <li key={v.id} id={`rec-${v.id}`} className={`flex flex-wrap items-baseline gap-x-4 gap-y-1 px-5 py-3.5 ${flashCls(v.id)}`}>
                      <span className="mono w-[110px] text-[12.5px] text-quiet">{fmtDate(v.date)}</span>
                      <span className="mono flex-1 text-[13.5px]">{vitalsText(v)}</span>
                      <span className="text-[12.5px] text-quiet">{v.source}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </section>
    </div>
  );
}

function Vital({ k, v, u }: { k: string; v: string | number; u: string }) {
  return (
    <div>
      <dt className="text-[12px] font-medium text-quiet">{k}</dt>
      <dd className="mt-0.5"><span className="mono text-[19px] font-semibold tracking-[-0.01em]">{v}</span> <span className="text-[12px] text-quiet">{u}</span></dd>
    </div>
  );
}
