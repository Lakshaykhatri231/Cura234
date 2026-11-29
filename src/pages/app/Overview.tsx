import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Mic, Search } from 'lucide-react';
import { AllergyChips, Avatar, EASE, NumberTicker, PageHeader, useTitle } from '../../components/ui';
import { DOCTOR_INFO, useStore } from '../../lib/store';
import { STAGE_LABEL, consultationHref, fmtTime, isToday, lastVisit, relDay } from '../../lib/records';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export function matchPatient(q: string, p: { name: string; id: string; conditions: string[]; allergies: { substance: string }[] }) {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  return [p.name, p.id, ...p.conditions, ...p.allergies.map((a) => a.substance)].some((x) => x.toLowerCase().includes(s));
}

function PatientSearch() {
  const patients = useStore((s) => s.patients);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const nav = useNavigate();
  const results = useMemo(() => (q.trim() ? patients.filter((p) => matchPatient(q, p)).slice(0, 6) : []), [q, patients]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) { e.preventDefault(); input.current?.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div className="relative">
      <label htmlFor="overview-search" className="sr-only">Search patients</label>
      <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-quiet" aria-hidden="true" />
      <input id="overview-search" ref={input} value={q} autoComplete="off" role="combobox" aria-expanded={open && results.length > 0} aria-controls="overview-results"
        aria-activedescendant={results[active] ? `res-${results[active].id}` : undefined}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(0); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          if (e.key === 'Enter' && results[active]) nav(`/app/patients/${results[active].id}`);
          if (e.key === 'Escape') { setQ(''); input.current?.blur(); }
        }}
        placeholder="Search patients by name, ID, condition or allergy" className="field h-[52px] rounded-[14px] pl-11 pr-14 text-[15px] shadow-[0_1px_2px_rgb(18_29_26/0.04)]" />
      <span className="kbd absolute right-4 top-1/2 hidden -translate-y-1/2 sm:inline-flex" aria-hidden="true">/</span>
      <AnimatePresence>
        {open && q.trim() && (
          <motion.ul id="overview-results" role="listbox" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.12 } }}
            className="absolute inset-x-0 top-[58px] z-20 overflow-hidden rounded-[14px] border hair bg-sheet p-1.5 shadow-lift">
            {results.length === 0 && <li className="px-3 py-4 text-sm text-quiet">No patient matches “{q}”. <Link to="/app/patients" className="font-semibold text-pine underline-offset-2 hover:underline">Open the directory</Link></li>}
            {results.map((p, i) => (
              <li key={p.id} id={`res-${p.id}`} role="option" aria-selected={i === active}>
                <Link to={`/app/patients/${p.id}`} onMouseEnter={() => setActive(i)} className={`flex items-center gap-3 rounded-[10px] px-3 py-2.5 ${i === active ? 'bg-band' : ''}`}>
                  <Avatar name={p.name} size={32} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{p.name}</span>
                    <span className="block truncate text-[12.5px] text-quiet"><span className="mono">{p.id}</span> · {p.age} {p.sex} · {p.conditions[0] ?? 'No conditions recorded'}</span>
                  </span>
                  <ArrowRight className="size-4 text-quiet" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function Overview() {
  useTitle('Overview · Cura');
  const { patients, consultations, prescriptions } = useStore();
  const rank = { rx: 3, notes: 2, live: 1, approved: 0 } as const;
  const unfinished = consultations.filter((c) => c.status !== 'approved').sort((a, b) => rank[b.status] - rank[a.status] || b.startedAt.localeCompare(a.startedAt));
  const today = consultations.filter((c) => isToday(c.startedAt));
  const weekAgo = Date.now() - 7 * 86_400_000;
  const approvedWeek = prescriptions.filter((r) => new Date(r.approvedAt).getTime() > weekAgo);
  const recentC = [...consultations].sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, 6);
  const recentP = [...patients].map((p) => ({ p, last: lastVisit(p, consultations) ?? p.createdAt })).sort((a, b) => b.last.localeCompare(a.last)).slice(0, 6);
  const P = (id: string) => patients.find((p) => p.id === id);
  const first = unfinished[0];
  const fp = first && P(first.patientId);

  const stats = [
    { label: 'Consultations today', value: today.length, note: today.length ? `${today.filter((c) => c.status === 'approved').length} completed` : 'None yet' },
    { label: 'Awaiting your review', value: unfinished.length, note: unfinished.length ? `${unfinished.filter((c) => c.status === 'rx').length} prescription${unfinished.filter((c) => c.status === 'rx').length === 1 ? '' : 's'}, ${unfinished.filter((c) => c.status === 'notes').length} note${unfinished.filter((c) => c.status === 'notes').length === 1 ? '' : 's'}` : 'All clear' },
    { label: 'Approved, last 7 days', value: approvedWeek.length, note: 'Prescriptions you signed' },
    { label: 'Patients on record', value: patients.length, note: `${patients.filter((p) => p.allergies.length).length} with recorded allergies` },
  ];

  return (
    <div>
      <PageHeader kicker={new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        title={<>{greeting()}, <em className="italic text-pine">{DOCTOR_INFO.short}</em></>}
        sub={today.length ? `${today.length} consultation${today.length === 1 ? '' : 's'} today${unfinished.length ? `, ${unfinished.length} waiting on you` : ''}.` : 'No consultations yet today.'}>
        <Link to="/app/consultations/new" className="btn btn-primary btn-lg"><Mic className="size-[18px]" aria-hidden="true" />New consultation</Link>
      </PageHeader>

      <PatientSearch />

      <AnimatePresence>
        {first && fp && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.1, duration: 0.4, ease: EASE } }}
            className="relative mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 overflow-hidden rounded-[14px] border hair bg-sheet py-4 pl-6 pr-4">
            <span className={`absolute inset-y-0 left-0 w-1 ${first.status === 'live' ? 'bg-voice' : 'bg-pine'}`} aria-hidden="true" />
            <Avatar name={fp.name} size={40} />
            <div className="min-w-0 flex-1 basis-[220px]">
              <div className="text-[12.5px] font-semibold uppercase tracking-[0.06em] text-quiet">Continue unfinished consultation</div>
              <div className="mt-0.5 text-[15.5px]"><span className="font-semibold">{fp.name}</span> <span className="text-ink-2">· {STAGE_LABEL[first.status]} · started {fmtTime(first.startedAt)}{!isToday(first.startedAt) ? `, ${relDay(first.startedAt).toLowerCase()}` : ''}</span></div>
              {unfinished.length > 1 && <div className="mt-0.5 text-[13px] text-quiet">and {unfinished.length - 1} more unfinished</div>}
            </div>
            <Link to={consultationHref(first)} className="btn btn-secondary max-sm:w-full">Continue<ArrowRight className="arrow size-4" aria-hidden="true" /></Link>
          </motion.div>
        )}
      </AnimatePresence>

      <section aria-label="Today at a glance" className="mt-6 grid grid-cols-2 overflow-hidden rounded-[14px] border hair bg-sheet lg:grid-cols-4">
        {stats.map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.12 + i * 0.06 } }}
            className={`px-5 py-5 ${i % 2 ? 'border-l hair' : ''} ${i >= 2 ? 'border-t hair lg:border-t-0' : ''} ${i === 2 ? 'lg:border-l' : ''}`}>
            <div className="text-[13px] font-semibold text-ink-2">{s.label}</div>
            <NumberTicker value={s.value} className="mt-2 block font-display text-[44px] leading-none tracking-[-0.02em]" />
            <div className="mt-2 text-[12.5px] text-quiet">{s.note}</div>
          </motion.div>
        ))}
      </section>

      <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-10 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <section aria-labelledby="rp">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 id="rp" className="font-display text-[22px] tracking-[-0.01em]">Recent patients</h2>
            <Link to="/app/patients" className="tap text-[13.5px] font-semibold text-pine hover:underline underline-offset-2">All patients</Link>
          </div>
          <ul className="divide-y divide-line border-y hair">
            {recentP.map(({ p, last }) => (
              <li key={p.id}>
                <Link to={`/app/patients/${p.id}`} className="row-link -mx-2 flex items-center gap-3 rounded-lg px-2 py-3">
                  <Avatar name={p.name} />
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-center gap-2"><span className="truncate font-semibold">{p.name}</span><span className="mono hidden shrink-0 text-[11.5px] text-quiet sm:inline">{p.id}</span></div>
                    <div className="text-[13px] text-quiet">{p.age} · {p.sex === 'M' ? 'Male' : p.sex === 'F' ? 'Female' : 'Other'} · {p.conditions.map((c) => c.replace(/\s*\(.*\)/, '')).join(', ') || 'No conditions recorded'}</div>
                  </div>
                  <div className="hidden shrink-0 sm:block"><AllergyChips allergies={p.allergies.slice(0, 1)} size="sm" /></div>
                  <div className="w-[88px] shrink-0 text-right text-[12.5px] text-quiet">{relDay(last)}</div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="rc">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 id="rc" className="font-display text-[22px] tracking-[-0.01em]">Recent consultations</h2>
          </div>
          <ul className="divide-y divide-line border-y hair">
            {recentC.map((c) => {
              const p = P(c.patientId);
              return (
                <li key={c.id}>
                  <Link to={consultationHref(c)} className="row-link -mx-2 grid grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-2 py-3">
                    <div className="mono text-[12px] leading-tight text-quiet">{isToday(c.startedAt) ? fmtTime(c.startedAt) : new Date(c.startedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</div>
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{p?.name ?? 'Unknown patient'}</div>
                      <div className="truncate text-[13px] text-quiet">{c.reason ?? 'Consultation'}</div>
                    </div>
                    <StatusChip status={c.status} />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}

export function StatusChip({ status }: { status: 'live' | 'notes' | 'rx' | 'approved' }) {
  const m = {
    live: ['Recording', 'bg-voice-soft text-voice-ink'], notes: ['Notes to review', 'bg-slate-soft text-slate'],
    rx: ['Rx to approve', 'bg-voice-soft text-voice-ink'], approved: ['Completed', 'bg-pine-soft text-pine'],
  }[status];
  return <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-[11.5px] font-semibold ${m[1]}`}><span className={`size-1.5 rounded-full bg-current ${status === 'approved' ? '' : 'opacity-70'}`} aria-hidden="true" />{m[0]}</span>;
}
