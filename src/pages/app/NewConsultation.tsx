import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Mic, Search, UserPlus, Users } from 'lucide-react';
import { AllergyChips, Avatar, EASE, PageHeader, SPRING, useTitle } from '../../components/ui';
import { AddPatientForm } from '../../components/AddPatientForm';
import { useStore } from '../../lib/store';
import { LANG_LABEL } from '../../lib/demo';
import { lastVisit, relDay, sexLabel } from '../../lib/records';
import type { Lang } from '../../lib/types';
import { matchPatient } from './Overview';

export default function NewConsultation() {
  useTitle('New consultation · Cura');
  const { patients, consultations, startConsultation } = useStore();
  const [params] = useSearchParams();
  const [mode, setMode] = useState<'existing' | 'new'>('existing');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string | null>(params.get('patient'));
  const [lang, setLang] = useState<Lang | null>(null);
  const [hint, setHint] = useState(false);
  const nav = useNavigate();
  const list = useMemo(() => patients.filter((p) => matchPatient(q, p)), [patients, q]);
  const chosen = patients.find((p) => p.id === sel);
  const language = lang ?? chosen?.language ?? 'hinglish';
  const start = () => { if (chosen) nav(`/app/consultations/${startConsultation(chosen.id, language)}`); };

  return (
    <div className="mx-auto max-w-[980px]">
      <PageHeader kicker="Step 1 of 2" title="New consultation" sub="Choose who you are seeing. Recording starts on the next screen, only when you press the microphone." />

      <div role="radiogroup" aria-label="Patient" className="mb-6 inline-flex rounded-xl bg-band/80 p-1">
        {([['existing', 'Existing patient', Users], ['new', 'New patient', UserPlus]] as const).map(([k, label, Icon]) => (
          <button key={k} type="button" role="radio" aria-checked={mode === k} onClick={() => setMode(k)} className={`relative flex min-h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold ${mode === k ? 'text-ink' : 'text-quiet hover:text-ink'}`}>
            {mode === k && <motion.span layoutId="nc-mode" transition={SPRING} className="absolute inset-0 rounded-lg bg-sheet shadow-[0_1px_2px_rgb(18_29_26/0.08),0_0_0_1px_var(--color-line)]" />}
            <Icon className="relative size-4" aria-hidden="true" /><span className="relative">{label}</span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {mode === 'existing' ? (
          <motion.div key="ex" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.24, ease: EASE } }} exit={{ opacity: 0, transition: { duration: 0.12 } }}
            className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div>
              <div className="relative mb-3">
                <label htmlFor="nc-q" className="sr-only">Search patients</label>
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-quiet" aria-hidden="true" />
                <input id="nc-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, ID or condition" className="field h-11 pl-10" />
              </div>
              <div role="radiogroup" aria-label="Choose a patient" className="max-h-[520px] divide-y divide-line overflow-y-auto rounded-[14px] border hair bg-sheet scrollbar-thin">
                {list.length === 0 && <p className="px-5 py-8 text-sm text-quiet">No patient matches “{q}”. <button type="button" className="font-semibold text-pine underline-offset-2 hover:underline" onClick={() => setMode('new')}>Add a new patient</button></p>}
                {list.map((p) => {
                  const on = p.id === sel;
                  const last = lastVisit(p, consultations);
                  return (
                    <button key={p.id} type="button" role="radio" aria-checked={on} onClick={() => { setSel(p.id); setLang(null); }}
                      className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors ${on ? 'bg-pine-soft/60' : 'hover:bg-band/60'}`}>
                      <span className={`grid size-5 shrink-0 place-items-center rounded-full border-2 ${on ? 'border-pine bg-pine text-sheet' : 'border-line-strong'}`}>{on && <Check className="size-3" strokeWidth={3} aria-hidden="true" />}</span>
                      <Avatar name={p.name} size={34} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{p.name} <span className="mono ml-1 text-[11.5px] font-normal text-quiet">{p.id}</span></span>
                        <span className="block truncate text-[13px] text-quiet">{p.age} · {sexLabel(p.sex)} · {p.conditions[0]?.replace(/\s*\(.*\)/, '') ?? 'No conditions recorded'}</span>
                      </span>
                      <span className="hidden text-[12.5px] text-quiet sm:block">{last ? relDay(last) : 'New'}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <aside aria-label="Selected patient" className="lg:sticky lg:top-8 lg:self-start">
              <div className="rounded-[16px] border hair bg-sheet p-5">
                {chosen ? (
                  <>
                    <div className="flex items-center gap-3">
                      <Avatar name={chosen.name} size={44} />
                      <div><div className="font-display text-[22px] leading-tight">{chosen.name}</div><div className="text-[13px] text-quiet"><span className="mono">{chosen.id}</span> · {chosen.age} · {sexLabel(chosen.sex)}</div></div>
                    </div>
                    <div className="mt-4 space-y-3 border-t hair pt-4 text-[13.5px]">
                      <div><div className="mb-1 text-[12px] font-semibold uppercase tracking-[0.05em] text-quiet">Allergies</div><AllergyChips allergies={chosen.allergies} size="sm" /></div>
                      <div><div className="mb-1 text-[12px] font-semibold uppercase tracking-[0.05em] text-quiet">Conditions</div>{chosen.conditions.join(', ') || <span className="text-quiet">None recorded</span>}</div>
                    </div>
                    <fieldset className="mt-4 border-t hair pt-4">
                      <legend className="mb-2 text-[12px] font-semibold uppercase tracking-[0.05em] text-quiet">Consultation language</legend>
                      <div className="grid grid-cols-3 gap-1 rounded-lg bg-band/80 p-1">
                        {(['hinglish', 'hi', 'en'] as Lang[]).map((l) => (
                          <button key={l} type="button" aria-pressed={language === l} onClick={() => setLang(l)} className={`min-h-9 rounded-md text-[13px] font-semibold ${language === l ? 'bg-sheet text-ink shadow-[0_0_0_1px_var(--color-line)]' : 'text-quiet hover:text-ink'}`}>{LANG_LABEL[l]}</button>
                        ))}
                      </div>
                    </fieldset>
                    <button type="button" onClick={start} className="btn btn-primary btn-lg mt-5 w-full"><Mic className="size-[18px]" aria-hidden="true" />Start consultation</button>
                  </>
                ) : (
                  <div className="py-6 text-center">
                    <p className="font-display text-xl">No patient chosen</p>
                    <p className="mt-1 text-sm text-quiet">Pick someone from the list, or add a new patient.</p>
                    <button type="button" aria-disabled="true" onClick={() => setHint(true)} className="btn btn-primary btn-lg mt-5 w-full cursor-not-allowed !bg-line-strong !text-ink-2 !shadow-none"><Mic className="size-[18px]" aria-hidden="true" />Start consultation</button>
                    <p role="status" aria-live="polite" className="mt-2 text-[12.5px] font-medium text-clay">{hint ? 'Choose a patient from the list first.' : ''}</p>
                  </div>
                )}
              </div>
            </aside>
          </motion.div>
        ) : (
          <motion.div key="new" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.24, ease: EASE } }} exit={{ opacity: 0, transition: { duration: 0.12 } }}
            className="rounded-[16px] border hair bg-sheet p-6">
            <AddPatientForm submitLabel="Add patient and continue" onCreated={(id) => { setSel(id); setMode('existing'); setQ(''); }} onCancel={() => setMode('existing')} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
