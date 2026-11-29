import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Plus, Search, X } from 'lucide-react';
import { AllergyChips, Avatar, Modal, PageHeader, Toast, useTitle } from '../../components/ui';
import { AddPatientForm } from '../../components/AddPatientForm';
import { useStore } from '../../lib/store';
import { lastVisit, relDay } from '../../lib/records';
import { matchPatient } from './Overview';

const GROUPS: [string, RegExp][] = [
  ['Diabetes', /diabet/i], ['Hypertension', /hypertens/i], ['Thyroid', /thyroid/i], ['Cardiac', /coronary|cardiac|pci|heart/i],
  ['Respiratory', /asthma|copd|bronch/i], ['Anaemia', /anaemi|anemi/i], ['Digestive', /reflux|gerd|gastr/i], ['Joints', /arthritis|osteo/i], ['Neurological', /migraine|epilep/i],
];

export default function Patients() {
  useTitle('Patients · Cura');
  const { patients, consultations } = useStore();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [sex, setSex] = useState<'all' | 'M' | 'F'>('all');
  const [group, setGroup] = useState('all');
  const [allergic, setAllergic] = useState(false);
  const [adding, setAdding] = useState(params.get('add') === '1');
  const [toast, setToast] = useState<string | null>(null);
  const nav = useNavigate();

  const groups = GROUPS.filter(([, re]) => patients.some((p) => p.conditions.some((c) => re.test(c))));
  const rows = useMemo(() => patients
    .filter((p) => matchPatient(q, p))
    .filter((p) => sex === 'all' || p.sex === sex)
    .filter((p) => group === 'all' || p.conditions.some((c) => GROUPS.find(([g]) => g === group)![1].test(c)))
    .filter((p) => !allergic || p.allergies.length > 0)
    .map((p) => ({ p, last: lastVisit(p, consultations) })), [patients, consultations, q, sex, group, allergic]);
  const filtered = q || sex !== 'all' || group !== 'all' || allergic;
  const clear = () => { setQ(''); setSex('all'); setGroup('all'); setAllergic(false); setParams({}); };

  return (
    <div>
      <PageHeader kicker="Directory" title="Patients" sub={`${patients.length} patients on record. Search by name, ID, condition or allergy.`}>
        <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}><Plus className="size-4" aria-hidden="true" />Add patient</button>
      </PageHeader>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <label htmlFor="patient-search" className="sr-only">Search patients</label>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-quiet" aria-hidden="true" />
          <input id="patient-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search patients" className="field h-11 pl-10" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="f-sex" className="sr-only">Sex</label>
          <select id="f-sex" className="field h-11 w-auto pr-8" value={sex} onChange={(e) => setSex(e.target.value as typeof sex)}>
            <option value="all">All sexes</option><option value="F">Female</option><option value="M">Male</option>
          </select>
          <label htmlFor="f-group" className="sr-only">Condition</label>
          <select id="f-group" className="field h-11 w-auto pr-8" value={group} onChange={(e) => setGroup(e.target.value)}>
            <option value="all">All conditions</option>
            {groups.map(([g]) => <option key={g} value={g}>{g}</option>)}
          </select>
          <button type="button" aria-pressed={allergic} onClick={() => setAllergic((a) => !a)}
            className={`btn h-11 ${allergic ? 'border border-clay/40 bg-clay-soft text-clay' : 'btn-secondary'}`}>Has allergies</button>
          {filtered && <button type="button" className="btn btn-quiet h-11" onClick={clear}><X className="size-4" aria-hidden="true" />Clear</button>}
        </div>
      </div>

      <p className="mt-4 text-[13px] text-quiet" role="status" aria-live="polite">{rows.length === patients.length ? `Showing all ${rows.length} patients` : `${rows.length} of ${patients.length} patients match`}</p>

      <div className="mt-2 overflow-hidden rounded-[14px] border hair bg-sheet">
        <div className="hidden grid-cols-[minmax(0,2.1fr)_110px_92px_minmax(0,2fr)_minmax(0,1.4fr)_110px] gap-4 border-b hair bg-band/50 px-5 py-2.5 text-[12px] font-semibold uppercase tracking-[0.05em] text-quiet md:grid">
          <span>Patient</span><span>ID</span><span>Age · Sex</span><span>Conditions</span><span>Allergies</span><span className="text-right">Last visit</span>
        </div>
        <ul>
          <AnimatePresence initial={false}>
            {rows.map(({ p, last }) => (
              <motion.li key={p.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} className="border-b hair last:border-b-0">
                <Link to={`/app/patients/${p.id}`} className="row-link grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 px-5 py-3.5 xl:grid-cols-[minmax(0,2.1fr)_110px_92px_minmax(0,2fr)_minmax(0,1.4fr)_110px]">
                  <span className="flex min-w-0 items-center gap-3">
                    <Avatar name={p.name} size={34} />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{p.name}</span>
                      <span className="block truncate text-[12.5px] text-quiet">{p.city}</span>
                    </span>
                  </span>
                  <span className="mono text-[12.5px] text-ink-2 max-xl:self-start max-xl:pt-0.5 max-xl:text-right">{p.id}</span>
                  <span className="text-[13.5px] text-ink-2 max-xl:col-span-2 max-xl:pl-[46px]"><span className="num">{p.age}</span> · {p.sex === 'M' ? 'Male' : p.sex === 'F' ? 'Female' : 'Other'}<span className="xl:hidden"> · {p.conditions.join(', ') || 'No conditions recorded'}</span></span>
                  <span className="hidden text-[13.5px] text-ink-2 xl:block">{p.conditions.length ? p.conditions.map((c) => c.replace(/\s*\(.*\)/, '')).join(', ') : <span className="text-quiet">None recorded</span>}</span>
                  <span className="max-xl:col-span-2 max-xl:pl-[46px]"><AllergyChips allergies={p.allergies} size="sm" /></span>
                  <span className="hidden text-right text-[13px] text-quiet xl:block">{last ? relDay(last) : 'No visits'}</span>
                </Link>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        {rows.length === 0 && (
          <div className="px-5 py-12 text-center">
            <p className="font-display text-xl">No patients match{q ? ` “${q}”` : ' these filters'}.</p>
            <p className="mt-1 text-sm text-quiet">Check the spelling, or add them as a new patient.</p>
            <div className="mt-4 flex justify-center gap-2">
              <button type="button" className="btn btn-secondary" onClick={clear}>Clear filters</button>
              <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}><Plus className="size-4" aria-hidden="true" />Add patient</button>
            </div>
          </div>
        )}
      </div>

      <Modal open={adding} onClose={() => setAdding(false)} title="Add patient" description="Saved to the demo data in this browser." width={640}>
        <AddPatientForm onCancel={() => setAdding(false)} onCreated={(id) => { setAdding(false); setToast(`Patient ${id} added.`); nav(`/app/patients/${id}`); }} />
      </Modal>
      <Toast message={toast} onDone={() => setToast(null)} />
    </div>
  );
}
