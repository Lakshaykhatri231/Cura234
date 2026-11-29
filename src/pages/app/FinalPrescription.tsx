import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, Download, Printer, X } from 'lucide-react';
import { EASE, LogoMark, useTitle } from '../../components/ui';
import { DOCTOR_INFO, useStore } from '../../lib/store';
import { downloadPrescriptionPdf } from '../../lib/pdf';
import { fmtDate, fmtTime, sexLabel } from '../../lib/records';
import NotFound from '../NotFound';

export default function FinalPrescription() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { prescriptions, patients } = useStore();
  const rx = prescriptions.find((r) => r.id === id);
  const p = rx && patients.find((x) => x.id === rx.patientId);
  useTitle(rx && p ? `Prescription ${rx.id} · ${p.name} · Cura` : 'Prescription · Cura');
  const reduce = useReducedMotion();
  const [banner, setBanner] = useState(true);
  const [pdf, setPdf] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  if (!rx || !p) return <NotFound inApp what="prescription" />;
  const fresh = params.get('approved') === '1';

  const download = async () => {
    setPdf('busy');
    try { await downloadPrescriptionPdf(rx, p, DOCTOR_INFO); setPdf('done'); } catch { setPdf('error'); }
  };

  return (
    <div className="mx-auto max-w-[900px]">
      <AnimatePresence>
        {banner && (
          <motion.div role="status" initial={reduce ? { opacity: 0 } : { opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } }} exit={{ opacity: 0, transition: { duration: 0.16 } }}
            className="no-print mb-6 flex items-start gap-3.5 rounded-[14px] border border-pine/30 bg-pine-soft px-5 py-4">
            <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" className="shrink-0">
              <circle cx="14" cy="14" r="14" fill="var(--color-pine)" />
              <motion.path d="M8 14.5l4 4 8-9" fill="none" stroke="var(--color-sheet)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"
                initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: 0.25, ease: EASE }} />
            </svg>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-pine">{fresh ? 'Prescription approved and saved' : `Approved on ${fmtDate(rx.approvedAt)}`}</p>
              <p className="text-[13.5px] text-ink-2">Added to {p.name}’s timeline as {rx.id}. It is now read-only.</p>
            </div>
            <Link to={`/app/patients/${p.id}`} className="btn btn-sm btn-secondary max-sm:hidden">View timeline</Link>
            <button type="button" onClick={() => setBanner(false)} className="btn btn-quiet size-8 p-0" aria-label="Dismiss"><X className="size-4" /></button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link to={`/app/patients/${p.id}`} className="btn btn-quiet -ml-2"><ArrowLeft className="size-4" aria-hidden="true" />Back to patient profile</Link>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => window.print()} className="btn btn-secondary"><Printer className="size-4" aria-hidden="true" />Print</button>
          <button type="button" onClick={download} disabled={pdf === 'busy'} className="btn btn-primary"><Download className="size-4" aria-hidden="true" />{pdf === 'busy' ? 'Preparing PDF…' : 'Download PDF'}</button>
        </div>
      </div>
      <p className="no-print -mt-3 mb-4 text-right text-[12.5px] text-quiet" role="status" aria-live="polite">{pdf === 'done' ? `Saved as ${rx.id}-${p.name.replace(/\s+/g, '-')}.pdf` : pdf === 'error' ? 'The PDF could not be created. Use Print and choose “Save as PDF”.' : ''}</p>

      <h1 className="sr-only">Prescription {rx.id} for {p.name}</h1>
      <motion.article initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE, delay: 0.1 } }}
        className="rx-print relative overflow-hidden rounded-[6px] border hair bg-white shadow-lift" aria-label="Prescription letterhead">
        <div className="h-1.5 bg-pine" aria-hidden="true" />
        <div className="px-6 pb-8 pt-7 sm:px-12 sm:pt-10">
          <header className="flex flex-wrap items-start justify-between gap-6 border-b-2 border-pine pb-5">
            <div className="flex items-start gap-3">
              <LogoMark size={40} />
              <div>
                <div className="font-display text-[26px] leading-tight tracking-[-0.01em] text-pine">{DOCTOR_INFO.clinic}</div>
                <div className="mt-0.5 text-[12.5px] text-quiet">{DOCTOR_INFO.address}</div>
                <div className="text-[12.5px] text-quiet">Phone <span className="mono">{DOCTOR_INFO.phone}</span></div>
              </div>
            </div>
            <div className="text-right">
              <div className="font-display text-[19px]">{DOCTOR_INFO.name}</div>
              <div className="text-[12.5px] text-ink-2">{DOCTOR_INFO.qualification}</div>
              <div className="mono text-[11.5px] text-quiet">{DOCTOR_INFO.registration}</div>
            </div>
          </header>

          <section aria-label="Patient" className="grid grid-cols-2 gap-x-6 gap-y-3 border-b hair py-5 text-[13.5px] sm:grid-cols-4">
            <Meta k="Patient" v={p.name} strong />
            <Meta k="Age · Sex" v={`${p.age} · ${sexLabel(p.sex)}`} />
            <Meta k="Patient ID" v={p.id} mono />
            <Meta k="Date" v={fmtDate(rx.approvedAt)} />
            <div className="col-span-2 sm:col-span-4">
              <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-quiet">Allergies</div>
              <div className={`mt-0.5 font-semibold ${p.allergies.length ? 'text-clay' : 'text-ink-2'}`}>{p.allergies.length ? p.allergies.map((a) => `${a.substance} (${a.reaction})`).join('; ') : 'No known drug allergies'}</div>
            </div>
          </section>

          <section className="py-5">
            <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-quiet">Diagnosis</div>
            <p className="mt-1 text-[16px] font-semibold">{rx.diagnosis || 'Not recorded'}</p>
          </section>

          <section aria-label="Medicines">
            <div className="mb-2 font-display text-[34px] leading-none text-pine"><span className="italic">Rx</span></div>
            {rx.items.length ? (
              <div tabIndex={0} role="region" aria-label="Medicines table" className="-mx-2 overflow-x-auto rounded px-2"><table className="w-full min-w-[520px] text-[14px]">
                <thead><tr className="border-b hair text-left text-[11px] uppercase tracking-[0.08em] text-quiet"><th className="w-8 py-2 font-semibold">#</th><th className="py-2 font-semibold">Medicine</th><th className="py-2 pr-3 font-semibold">Dose</th><th className="py-2 pr-3 font-semibold">Frequency</th><th className="py-2 font-semibold">Duration</th></tr></thead>
                <tbody>
                  {rx.items.map((it, i) => (
                    <tr key={it.id} className="border-b hair align-top last:border-b-0">
                      <td className="mono py-3 text-quiet">{i + 1}</td>
                      <td className="py-3 pr-3"><span className="font-semibold">{it.form} {it.name}</span>{it.generic && <span className="block text-[12.5px] text-quiet">{it.generic}</span>}{it.instructions && <span className="block text-[12.5px] text-ink-2">{it.instructions}</span>}{it.override && <span className="block text-[12px] font-semibold text-clay">Allergy override: {it.override}</span>}</td>
                      <td className="mono py-3 pr-3 font-semibold">{it.dose}</td>
                      <td className="py-3 pr-3">{it.frequency}</td>
                      <td className="mono py-3">{it.duration}</td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            ) : <p className="text-quiet">No medicines.</p>}
          </section>

          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            {rx.tests.filter(Boolean).length > 0 && <Block title="Investigations">{rx.tests.filter(Boolean).join(', ')}</Block>}
            {rx.advice.filter(Boolean).length > 0 && <Block title="Advice"><ul className="list-disc space-y-0.5 pl-4">{rx.advice.filter(Boolean).map((a) => <li key={a}>{a}</li>)}</ul></Block>}
            {rx.followUp && <Block title="Follow-up">{rx.followUp}</Block>}
          </div>

          <footer className="mt-12 flex flex-wrap items-end justify-between gap-6">
            <p className="max-w-[46ch] text-[11.5px] leading-relaxed text-quiet">{rx.id} · Approved digitally by {DOCTOR_INFO.name} on {fmtDate(rx.approvedAt)} at {fmtTime(rx.approvedAt)}. Generated with Cura. Demonstration with fictional data: not valid for dispensing.</p>
            <div className="w-[220px] text-right">
              <div className="mb-1 font-display text-[22px] italic text-ink-2">{DOCTOR_INFO.name.replace('Dr. ', '')}</div>
              <div className="border-t border-ink pt-1.5 text-[12.5px] font-semibold">{DOCTOR_INFO.name}</div>
              <div className="text-[11.5px] text-quiet">{DOCTOR_INFO.registration}</div>
            </div>
          </footer>
        </div>
      </motion.article>
    </div>
  );
}

function Meta({ k, v, strong, mono }: { k: string; v: string; strong?: boolean; mono?: boolean }) {
  return (
    <div><div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-quiet">{k}</div><div className={`mt-0.5 ${strong ? 'font-semibold' : ''} ${mono ? 'mono' : ''}`}>{v}</div></div>
  );
}
function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return <section><div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-quiet">{title}</div><div className="mt-1 text-[14px]">{children}</div></section>;
}
