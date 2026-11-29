import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AlertTriangle, ArrowLeft, Check, ChevronRight, Eye, PenLine, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import { EASE, Modal, SPRING, useTitle } from '../../components/ui';
import { DOCTOR_INFO, useStore } from '../../lib/store';
import { allergyConflict, findDrugs, missingFields, validateRx, DRUGS } from '../../lib/clinical';
import { fmtDate, sexLabel } from '../../lib/records';
import type { Patient, RxDraft, RxItem } from '../../lib/types';
import NotFound from '../NotFound';
import { Stepper } from './NotesReview';

const FREQS = ['Once a day (1-0-0)', 'Once in the morning (1-0-0)', 'Once at night (0-0-1)', 'Twice a day (1-0-1)', 'Three times a day (1-1-1)', 'Four times a day (1-1-1-1)', 'When needed (SOS)'];
const DURS = ['1 day', '3 days', '5 days', '7 days', '10 days', '14 days', '1 month', '3 months'];
const ACK = 'I have reviewed every medicine, dose, frequency, duration and instruction on this prescription, and I take clinical responsibility for it.';

export default function PrescriptionReview() {
  const { id } = useParams();
  const store = useStore();
  const c = store.consultations.find((x) => x.id === id);
  const p = c && store.patients.find((x) => x.id === c.patientId);
  useTitle(p ? `Prescription review · ${p.name} · Cura` : 'Prescription review · Cura');
  if (!c || !p) return <NotFound inApp what="consultation" />;
  if (c.status === 'approved' && c.prescriptionId) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center">
        <h1 className="font-display text-3xl">This prescription is already approved</h1>
        <p className="mt-2 text-ink-2">Approved prescriptions are read-only.</p>
        <Link to={`/app/prescriptions/${c.prescriptionId}`} className="btn btn-primary mt-6">Open prescription {c.prescriptionId}</Link>
      </div>
    );
  }
  if (!c.rx) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center">
        <h1 className="font-display text-3xl">No prescription draft yet</h1>
        <p className="mt-2 text-ink-2">Review the clinical notes first, then generate the draft from them.</p>
        <Link to={c.notes ? `/app/consultations/${c.id}/notes` : `/app/consultations/${c.id}`} className="btn btn-primary mt-6">{c.notes ? 'Review notes' : 'Back to the consultation'}</Link>
      </div>
    );
  }
  return <Review key={c.id} cid={c.id} patient={p} rx={c.rx} />;
}

function Review({ cid, patient, rx }: { cid: string; patient: Patient; rx: RxDraft }) {
  const store = useStore();
  const nav = useNavigate();
  const reduce = useReducedMotion();
  const [mode, setMode] = useState<'view' | 'edit'>('view');
  const [ack, setAck] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [approving, setApproving] = useState(false);
  const [overriding, setOverriding] = useState<string | null>(null);
  const [nudge, setNudge] = useState(0);
  const focusRef = useRef<string | null>(null);
  const checks = useMemo(() => validateRx(rx, ack), [rx, ack]);
  const failing = checks.filter((x) => !x.ok && x.blocking);
  const failingClinical = failing.filter((x) => x.id !== 'ack');

  const editField = (itemId: string, field: string) => {
    focusRef.current = `${field}-${itemId}`;
    setMode('edit');
    setTimeout(() => document.getElementById(`${field}-${itemId}`)?.focus(), 60);
  };
  const setName = (it: RxItem, name: string) => {
    const d = findDrugs(name)[0]?.drug;
    store.patchRxItem(cid, it.id, { name, generic: d && d.generic !== d.brand ? d.generic : undefined, form: d?.form ?? it.form, allergy: d ? allergyConflict(d, patient) : undefined, override: undefined });
  };
  const approve = () => {
    setConfirm(false); setApproving(true);
    setTimeout(() => {
      const rxId = store.approve(cid, ACK);
      if (rxId) nav(`/app/prescriptions/${rxId}?approved=1`);
    }, reduce ? 300 : 1250);
  };

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1.5 text-[13px] text-quiet">
        <Link to={`/app/patients/${patient.id}`} className="font-medium hover:text-ink">{patient.name}</Link><ChevronRight className="size-3.5" aria-hidden="true" />
        <Link to={`/app/consultations/${cid}/notes`} className="font-medium hover:text-ink">Notes</Link><ChevronRight className="size-3.5" aria-hidden="true" /><span className="text-ink-2">Prescription</span>
      </nav>
      <Stepper current={3} />

      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-voice/70 bg-voice-soft px-2.5 py-1 text-[11.5px] font-bold uppercase tracking-[0.08em] text-voice-ink"><span className="size-1.5 rounded-full bg-voice" aria-hidden="true" />{approving ? 'Approving · saving to the record' : 'Draft · not saved to the record'}</span>
          </div>
          <h1 className="font-display text-[clamp(1.85rem,1.5rem+1vw,2.5rem)] leading-[1.08] tracking-[-0.015em]">Prescription review</h1>
          <p className="mt-1.5 text-[14.5px] text-ink-2">Check every flag. Cura has not filled in anything that was not said.</p>
        </div>
        <div role="radiogroup" aria-label="Mode" className="flex rounded-xl bg-band/80 p-1">
          {([['view', 'View', Eye], ['edit', 'Edit', PenLine]] as const).map(([k, label, Icon]) => (
            <button key={k} type="button" role="radio" aria-checked={mode === k} onClick={() => setMode(k)} disabled={approving}
              className={`relative flex min-h-9 items-center gap-2 rounded-lg px-4 text-sm font-semibold ${mode === k ? 'text-ink' : 'text-quiet hover:text-ink'}`}>
              {mode === k && <motion.span layoutId="rx-mode" transition={SPRING} className="absolute inset-0 rounded-lg bg-sheet shadow-[0_1px_2px_rgb(18_29_26/0.08),0_0_0_1px_var(--color-line)]" />}
              <Icon className="relative size-4" aria-hidden="true" /><span className="relative">{label}</span>
            </button>
          ))}
        </div>
      </header>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* the prescription sheet */}
        <motion.article aria-label="Prescription draft" animate={{ borderColor: approving ? 'var(--color-pine)' : 'var(--color-line)' }} transition={{ duration: 0.4 }}
          className="relative overflow-hidden rounded-[18px] border-2 bg-sheet shadow-sheet">
          <AnimatePresence>
            {!approving && (
              <motion.div key="draft" aria-hidden="true" exit={{ opacity: 0, transition: { duration: 0.3 } }} className="pointer-events-none absolute inset-0 grid place-items-center overflow-hidden">
                <span className="-rotate-[18deg] select-none font-display text-[clamp(5rem,14vw,10rem)] font-semibold tracking-[0.08em] text-ink/[0.035]">DRAFT</span>
              </motion.div>
            )}
          </AnimatePresence>
          <AnimatePresence>
            {approving && (
              <motion.div key="stamp" aria-hidden="true" initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 1.25, rotate: -14 }} animate={{ opacity: 1, scale: 1, rotate: -8, transition: { duration: 0.42, ease: EASE, delay: 0.15 } }}
                className="pointer-events-none absolute left-1/2 top-[200px] z-10 -ml-[110px] w-[220px] rounded-lg border-[3px] border-pine bg-sheet/90 px-4 py-2 text-center text-pine shadow-sheet">
                <div className="font-display text-[28px] font-semibold leading-none tracking-[0.06em]">APPROVED</div>
                <div className="mono mt-1 text-[11px]">{DOCTOR_INFO.name} · {fmtDate(new Date().toISOString())}</div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="relative border-b hair px-6 py-5 sm:px-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="font-display text-[20px] leading-tight">{DOCTOR_INFO.name}</div>
                <div className="text-[12.5px] text-quiet">{DOCTOR_INFO.qualification} · {DOCTOR_INFO.registration}</div>
              </div>
              <div className="text-right text-[13px]">
                <div className="font-semibold">{patient.name} <span className="mono text-[11.5px] font-normal text-quiet">{patient.id}</span></div>
                <div className="text-quiet">{patient.age} · {sexLabel(patient.sex)} · {fmtDate(new Date().toISOString())}</div>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[12.5px]">
              <span className="font-semibold text-ink-2">Allergies:</span>
              {patient.allergies.length ? patient.allergies.map((a) => <span key={a.substance} className="rounded-md bg-clay-soft px-2 py-0.5 font-semibold text-clay">{a.substance}</span>) : <span className="text-quiet">No known drug allergies</span>}
            </div>
          </div>

          <div className="relative space-y-6 px-6 py-6 sm:px-8">
            <Field label="Diagnosis">
              {mode === 'edit' ? (
                <><label htmlFor="dx" className="sr-only">Diagnosis</label><input id="dx" className="field" value={rx.diagnosis} onChange={(e) => store.patchRx(cid, { diagnosis: e.target.value })} placeholder="Diagnosis as you state it" /></>
              ) : rx.diagnosis ? <p className="text-[16px] font-semibold">{rx.diagnosis}</p> : <MissingPill label="Diagnosis missing" onFix={() => { setMode('edit'); setTimeout(() => document.getElementById('dx')?.focus(), 60); }} />}
            </Field>

            <Field label={<span className="flex items-baseline gap-2"><span className="font-display text-[26px] normal-case leading-none tracking-normal text-ink"><span className="italic">Rx</span></span>Medicines</span>}>
              {rx.items.length === 0 && <p className="text-[14px] text-quiet">No medicines on this draft.</p>}
              <ol className="space-y-3">
                <AnimatePresence initial={false}>
                  {rx.items.map((it, i) => (
                    <MedRow key={it.id} n={i + 1} it={it} mode={mode} overriding={overriding === it.id}
                      onPatch={(patch) => store.patchRxItem(cid, it.id, patch)} onName={(name) => setName(it, name)} onRemove={() => store.removeRxItem(cid, it.id)}
                      onFix={(f) => editField(it.id, f)} onOverride={(v) => setOverriding(v ? it.id : null)} />
                  ))}
                </AnimatePresence>
              </ol>
              {mode === 'edit' && <button type="button" className="btn btn-sm btn-secondary mt-3" onClick={() => store.addRxItem(cid)}><Plus className="size-3.5" aria-hidden="true" />Add medicine</button>}
              <datalist id="drug-list">{DRUGS.map((d) => <option key={d.key} value={d.brand} />)}</datalist>
              <datalist id="freq-list">{FREQS.map((f) => <option key={f} value={f} />)}</datalist>
              <datalist id="dur-list">{DURS.map((f) => <option key={f} value={f} />)}</datalist>
            </Field>

            <Field label="Investigations">
              {mode === 'edit' ? (
                <><label htmlFor="tests" className="sr-only">Investigations</label><input id="tests" className="field" value={rx.tests.join(', ')} onChange={(e) => store.patchRx(cid, { tests: e.target.value.split(',').map((s) => s.trimStart()) })} placeholder="Comma separated" /></>
              ) : rx.tests.filter(Boolean).length ? <div className="flex flex-wrap gap-1.5">{rx.tests.filter(Boolean).map((t) => <span key={t} className="rounded-md bg-slate-soft px-2 py-1 text-[13px] font-semibold text-slate">{t}</span>)}</div> : <p className="text-[14px] text-quiet">None</p>}
            </Field>
            <Field label="Advice">
              {mode === 'edit' ? (
                <><label htmlFor="adv" className="sr-only">Advice</label><textarea id="adv" rows={3} className="field resize-y" value={rx.advice.join('\n')} onChange={(e) => store.patchRx(cid, { advice: e.target.value.split('\n') })} placeholder="One item per line" /></>
              ) : rx.advice.filter(Boolean).length ? <ul className="list-disc space-y-0.5 pl-5 text-[14.5px]">{rx.advice.filter(Boolean).map((a) => <li key={a}>{a}</li>)}</ul> : <p className="text-[14px] text-quiet">None</p>}
            </Field>
            <Field label="Follow-up">
              {mode === 'edit' ? (
                <><label htmlFor="fu" className="sr-only">Follow-up</label><input id="fu" className="field" value={rx.followUp} onChange={(e) => store.patchRx(cid, { followUp: e.target.value })} placeholder="e.g. Review after 3 days" /></>
              ) : rx.followUp ? <p className="text-[14.5px]">{rx.followUp}</p> : <p className="text-[14px] text-quiet">Not set</p>}
            </Field>
          </div>
        </motion.article>

        {/* validation rail */}
        <aside aria-label="Safety checks and approval" className="xl:sticky xl:top-8 xl:self-start">
          <div className="rounded-[16px] border hair bg-sheet">
            <div className="flex items-center justify-between gap-3 border-b hair px-5 py-4">
              <h2 className="flex items-center gap-2 text-[15px] font-semibold"><ShieldCheck className="size-[18px] text-pine" aria-hidden="true" />Safety checks</h2>
              <span className={`rounded-full px-2 py-0.5 text-[12px] font-bold ${failingClinical.length ? 'bg-clay-soft text-clay' : 'bg-pine-soft text-pine'}`} aria-live="polite">{failingClinical.length ? `${failingClinical.length} blocking` : 'All clear'}</span>
            </div>
            <ul id="checks-list" className="space-y-0.5 px-3 py-3">
              {checks.filter((x) => x.id !== 'ack').map((x, i) => (
                <motion.li key={x.id} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0, transition: { delay: i * 0.06, duration: 0.3, ease: EASE } }} className="flex items-start gap-2.5 rounded-lg px-2 py-1.5">
                  <span className="relative mt-0.5 grid size-[18px] shrink-0 place-items-center">
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.span key={x.ok ? 'ok' : 'no'} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0, transition: { duration: 0.1 } }} transition={{ duration: 0.22, ease: EASE }}
                        className={`grid size-[18px] place-items-center rounded-full ${x.ok ? 'bg-pine text-sheet' : 'border-2 border-clay text-clay'}`}>
                        {x.ok ? <Check className="size-3" strokeWidth={3} /> : <X className="size-2.5" strokeWidth={3.5} />}
                      </motion.span>
                    </AnimatePresence>
                  </span>
                  <span className="min-w-0 text-[13px]"><span className={x.ok ? 'text-ink-2' : 'font-semibold text-ink'}>{x.label}</span>{x.detail && <span className={`block text-[12px] ${x.ok ? 'text-quiet' : 'font-semibold text-clay'}`}>{x.detail}</span>}</span>
                </motion.li>
              ))}
            </ul>
            <div className="border-t hair px-5 py-4">
              <label id="ack-box" className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${ack ? 'border-pine/40 bg-pine-soft/50' : 'hair bg-canvas hover:border-line-strong'}`}>
                <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} disabled={approving} className="mt-0.5 size-[18px] shrink-0 accent-[var(--color-pine)]" />
                <span className="text-[13px] leading-snug text-ink">{ACK}</span>
              </label>
              <button type="button" onClick={() => { if (failing.length || approving) { setNudge((n) => n + 1); document.getElementById(failingClinical.length ? 'checks-list' : 'ack-box')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; } setConfirm(true); }} aria-disabled={failing.length > 0 || approving} aria-describedby="approve-why" className={`btn btn-lg mt-4 w-full ${failing.length || approving ? 'cursor-not-allowed bg-line-strong text-ink-2' : 'btn-primary'}`}>
                <ShieldCheck className="size-[18px]" aria-hidden="true" />{approving ? 'Approving…' : 'Approve & save prescription'}
              </button>
              <motion.p key={nudge} initial={nudge ? { x: 0, color: 'var(--color-clay)' } : false} animate={{ color: 'var(--color-quiet)' }} transition={{ duration: 1.2 }} id="approve-why" className="mt-2 text-center text-[12.5px] text-quiet" aria-live="polite">
                {failingClinical.length ? `Approval is blocked until ${failingClinical.length} check${failingClinical.length > 1 ? 's pass' : ' passes'}.` : !ack ? 'Tick the acknowledgement to approve.' : 'Ready. You will be asked to confirm.'}
              </motion.p>
            </div>
          </div>
          <Link to={`/app/consultations/${cid}/notes`} className="btn btn-quiet mt-3"><ArrowLeft className="size-4" aria-hidden="true" />Back to notes</Link>
        </aside>
      </div>

      <Modal open={confirm} onClose={() => setConfirm(false)} title={`Approve for ${patient.name}?`} description="It is saved to the patient’s record and timeline, and becomes read-only.">
        <ul className="mb-5 divide-y divide-line rounded-xl border hair">
          {rx.items.map((it) => (
            <li key={it.id} className="px-4 py-2.5 text-[14px]"><span className="font-semibold">{it.form} {it.name}</span> <span className="mono text-[12.5px] text-ink-2">{it.dose} · {it.frequency} · {it.duration}</span>{it.override && <span className="block text-[12px] font-semibold text-clay">Allergy overridden: {it.override}</span>}</li>
          ))}
          {rx.tests.filter(Boolean).length > 0 && <li className="px-4 py-2.5 text-[13.5px] text-ink-2">Investigations: {rx.tests.filter(Boolean).join(', ')}</li>}
        </ul>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn btn-secondary" onClick={() => setConfirm(false)}>Go back and check</button>
          <button type="button" className="btn btn-primary" onClick={approve}><ShieldCheck className="size-4" aria-hidden="true" />Approve and save</button>
        </div>
      </Modal>
    </div>
  );
}

function Field({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-quiet">{label}</h3>
      {children}
    </section>
  );
}

function MissingPill({ label, onFix }: { label: string; onFix: () => void }) {
  return (
    <button type="button" onClick={onFix} className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-clay/60 bg-clay-soft/60 px-2 py-1 text-[12.5px] font-semibold text-clay hover:bg-clay-soft">
      <span className="size-2 rounded-full border-[1.5px] border-dashed border-current" aria-hidden="true" />{label}<span className="font-normal underline underline-offset-2">Add</span>
    </button>
  );
}

function MedRow({ n, it, mode, overriding, onPatch, onName, onRemove, onFix, onOverride }: {
  n: number; it: RxItem; mode: 'view' | 'edit'; overriding: boolean; onPatch: (p: Partial<RxItem>) => void; onName: (s: string) => void; onRemove: () => void; onFix: (f: 'dose' | 'freq' | 'dur' | 'name') => void; onOverride: (v: boolean) => void;
}) {
  const miss = missingFields(it);
  const conflict = it.allergy && !it.override;
  const unknown = it.name.trim() && !findDrugs(it.name).length;
  const reduce = useReducedMotion();
  const [reason, setReason] = useState(it.override ?? '');
  return (
    <motion.li layout={!reduce} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -12, transition: { duration: 0.18 } }}
      className={`relative overflow-hidden rounded-[12px] border ${conflict ? 'border-clay/45' : miss.length ? 'border-voice/45' : 'hair'} bg-sheet`}>
      {(conflict || miss.length > 0) && (
        <motion.span aria-hidden="true" initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.3, ease: EASE }} className={`absolute inset-y-0 left-0 w-1 origin-top ${conflict ? 'bg-clay' : 'bg-voice'}`} />
      )}
      <div className="px-4 py-3.5 pl-5">
        <div className="flex items-start gap-3">
          <span className="mono mt-0.5 text-[12px] text-quiet">{n}.</span>
          <div className="min-w-0 flex-1">
            {mode === 'edit' ? (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <div className="sm:col-span-2 lg:col-span-4 grid grid-cols-[90px_minmax(0,1fr)] gap-2">
                  <label className="sr-only" htmlFor={`form-${it.id}`}>Form</label>
                  <select id={`form-${it.id}`} className="field" value={it.form} onChange={(e) => onPatch({ form: e.target.value })}>{['Tab.', 'Cap.', 'Syp.', 'Inh.', 'Inj.', 'Sachet', 'Drops', 'Oint.'].map((f) => <option key={f}>{f}</option>)}</select>
                  <label className="sr-only" htmlFor={`name-${it.id}`}>Medicine name</label>
                  <input id={`name-${it.id}`} list="drug-list" className="field font-semibold" value={it.name} onChange={(e) => onName(e.target.value)} placeholder="Medicine name" />
                </div>
                <LabeledInput id={`dose-${it.id}`} label="Dose" value={it.dose} onChange={(v) => onPatch({ dose: v })} mono placeholder="e.g. 500 mg" />
                <LabeledInput id={`freq-${it.id}`} label="Frequency" value={it.frequency} onChange={(v) => onPatch({ frequency: v })} list="freq-list" placeholder="Choose or type" />
                <LabeledInput id={`dur-${it.id}`} label="Duration" value={it.duration} onChange={(v) => onPatch({ duration: v })} list="dur-list" placeholder="e.g. 5 days" />
                <LabeledInput id={`ins-${it.id}`} label="Instructions" value={it.instructions} onChange={(v) => onPatch({ instructions: v })} placeholder="Optional" />
              </div>
            ) : (
              <>
                <div className="text-[16px]"><span className="text-quiet">{it.form}</span> <span className="font-semibold">{it.name || 'Unnamed medicine'}</span>{it.generic && <span className="text-[13.5px] text-quiet"> ({it.generic})</span>}</div>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[14px]">
                  {it.dose ? <span className="mono font-semibold">{it.dose}</span> : <MissingPill label="Dose missing" onFix={() => onFix('dose')} />}
                  {it.frequency ? <span>{it.frequency}</span> : <MissingPill label="Frequency missing" onFix={() => onFix('freq')} />}
                  {it.duration ? <span>for <span className="mono font-semibold">{it.duration}</span></span> : <MissingPill label="Duration missing" onFix={() => onFix('dur')} />}
                </div>
                {it.instructions && <div className="mt-1 text-[13px] text-ink-2">{it.instructions}</div>}
              </>
            )}
          </div>
          {mode === 'edit' && <button type="button" onClick={onRemove} className="btn btn-quiet size-9 shrink-0 p-0 text-quiet hover:text-clay" aria-label={`Remove ${it.name || 'medicine'}`}><Trash2 className="size-4" /></button>}
        </div>

        {it.allergy && (
          <div role="alert" className={`mt-3 rounded-[10px] p-3 ${it.override ? 'bg-canvas' : 'bg-clay-soft'}`}>
            <div className="flex items-start gap-2.5">
              <AlertTriangle className={`mt-0.5 size-[18px] shrink-0 ${it.override ? 'text-quiet' : 'text-clay'}`} aria-hidden="true" />
              <div className="min-w-0 flex-1 text-[13.5px]">
                <div className={`font-bold ${it.override ? 'text-ink-2' : 'text-clay'}`}>{it.override ? 'Allergy conflict overridden' : 'Allergy conflict'}</div>
                <p className="text-ink">{it.allergy.reason}</p>
                {it.override ? <p className="mt-1 text-ink-2">Reason recorded: “{it.override}” <button type="button" className="font-semibold text-pine underline underline-offset-2" onClick={() => onPatch({ override: undefined })}>Undo</button></p> : (
                  overriding ? (
                    <div className="mt-2">
                      <label htmlFor={`ovr-${it.id}`} className="label">Clinical reason for overriding</label>
                      <textarea id={`ovr-${it.id}`} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className="field resize-y" placeholder="Required. Recorded with the prescription." />
                      <div className="mt-2 flex gap-2"><button type="button" disabled={reason.trim().length < 8} className="btn btn-sm btn-danger" onClick={() => { onPatch({ override: reason.trim() }); onOverride(false); }}>Record override</button><button type="button" className="btn btn-sm btn-quiet" onClick={() => onOverride(false)}>Cancel</button></div>
                      {reason.trim().length > 0 && reason.trim().length < 8 && <p className="mt-1 text-[12px] text-clay">Write at least a short sentence.</p>}
                    </div>
                  ) : (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button type="button" className="btn btn-sm btn-primary" onClick={onRemove}><Trash2 className="size-3.5" aria-hidden="true" />Remove {it.name}</button>
                      <button type="button" className="btn btn-sm btn-secondary" onClick={() => onFix('name')}>Replace in Edit mode</button>
                      <button type="button" className="btn btn-sm btn-quiet text-clay" onClick={() => onOverride(true)}>Override with reason</button>
                    </div>
                  )
                )}
              </div>
            </div>
          </div>
        )}
        {unknown && mode === 'edit' && <p className="mt-2 text-[12.5px] text-voice-ink">Not in the demo drug list, so the allergy check could not run for this name. Check it yourself.</p>}
      </div>
    </motion.li>
  );
}

function LabeledInput({ id, label, value, onChange, mono, list, placeholder }: { id: string; label: string; value: string; onChange: (v: string) => void; mono?: boolean; list?: string; placeholder?: string }) {
  const missing = ['Dose', 'Frequency', 'Duration'].includes(label) && !value.trim();
  return (
    <div>
      <label htmlFor={id} className={`mb-1 block text-[11.5px] font-semibold ${missing ? 'text-clay' : 'text-quiet'}`}>{label}{missing && ' · required'}</label>
      <input id={id} list={list} aria-invalid={missing} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={`field ${mono ? 'mono' : ''}`} />
    </div>
  );
}
