import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { Activity, AlertTriangle, ArrowRight, Check, FileText, FlaskConical, Mic, Search, Sparkles, Stethoscope } from 'lucide-react';
import { EASE, Logo, SPRING, useTitle } from '../../components/ui';
import { HeroDemo } from './HeroDemo';
import { HowItWorks } from './HowItWorks';
import { seedPatients, seedRecords } from '../../lib/seed';
import { fmtDate, timeline, type EventKind } from '../../lib/records';

const GUTTER = 'px-[clamp(18px,5vw,72px)]';
const WRAP = `mx-auto max-w-[1320px] ${GUTTER}`;

function Reveal({ children, delay = 0, y = 20, className, as = 'div' }: { children: ReactNode; delay?: number; y?: number; className?: string; as?: 'div' | 'li' }) {
  const reduce = useReducedMotion();
  if (reduce) return as === 'li' ? <li className={className}>{children}</li> : <div className={className}>{children}</div>;
  const C = as === 'li' ? motion.li : motion.div;
  return <C className={className} initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.65, ease: EASE, delay }}>{children}</C>;
}

export default function Home() {
  useTitle('Cura: less time documenting, more time caring');
  useEffect(() => { document.documentElement.style.scrollBehavior = 'smooth'; return () => { document.documentElement.style.scrollBehavior = ''; }; }, []);
  return (
    <div className="overflow-x-clip">
      <a href="#main" className="skip-link">Skip to content</a>
      <Nav />
      <main id="main">
        <Hero />
        <Capabilities />
        <HowItWorks />
        <Records />
        <Safety />
        <About />
        <Cta />
      </main>
      <Footer />
    </div>
  );
}

/* ---------- nav ---------- */
function Nav() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on(); window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  const links = [['#capabilities', 'Capabilities'], ['#how', 'How it works'], ['#records', 'Records'], ['#safety', 'Safety'], ['#about', 'About']];
  return (
    <header className={`sticky top-0 z-40 transition-[background-color,border-color,backdrop-filter] duration-300 ${scrolled ? 'border-b hair bg-canvas/85 backdrop-blur-md' : 'border-b border-transparent'}`}>
      <div className={`${WRAP} flex h-16 items-center justify-between gap-6`}>
        <Link to="/" aria-label="Cura home"><Logo /></Link>
        <nav aria-label="Sections" className="hidden items-center gap-1 lg:flex">
          {links.map(([href, label]) => <a key={href} href={href} className="rounded-lg px-3 py-2 text-[14px] font-medium text-ink-2 transition-colors hover:text-ink">{label}</a>)}
        </nav>
        <Link to="/app" className="btn btn-primary">Enter Cura<ArrowRight className="arrow size-4" aria-hidden="true" /></Link>
      </div>
    </header>
  );
}

/* ---------- hero ---------- */
function Hero() {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const yThread = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -60]);
  const yPaper = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 40]);
  const lines = ['Less time', 'documenting.'];
  const lines2 = ['More time', 'caring.'];
  return (
    <section ref={ref} aria-labelledby="hero-h" className="relative isolate">
      <motion.div aria-hidden="true" style={{ y: yPaper }} className="ruled pointer-events-none absolute inset-0 -z-10 opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" />
      <motion.svg aria-hidden="true" style={{ y: yThread }} viewBox="0 0 1440 220" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 top-[46%] -z-10 hidden h-[220px] w-full [mask-image:linear-gradient(to_right,transparent_0%,transparent_44%,black_58%)] lg:block">
        <motion.path d="M-20 150 C 160 150, 220 60, 360 90 S 560 190, 720 120 S 960 30, 1100 110 S 1320 170, 1460 80" fill="none" stroke="var(--color-voice)" strokeOpacity="0.35" strokeWidth="2"
          initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 2.2, ease: EASE, delay: 0.3 }} />
      </motion.svg>
      <div className={`${WRAP} grid grid-cols-[minmax(0,1fr)] gap-14 pb-20 pt-10 sm:pt-16 lg:grid-cols-[minmax(0,0.86fr)_minmax(0,1.14fr)] lg:items-center lg:gap-14 lg:pb-28 lg:pt-20`}>
        <div>
          <motion.p initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5, delay: 0.1 }} className="kicker mb-6 flex items-center gap-2">
            <span className="h-px w-8 bg-voice" aria-hidden="true" />Voice-first clinical documentation for Indian OPDs
          </motion.p>
          <h1 id="hero-h" className="font-display text-[clamp(2.75rem,1.3rem+4.6vw,5.25rem)] leading-[0.96] tracking-[-0.03em]" style={{ fontVariationSettings: '"opsz" 72' }}>
            <span className="sr-only">Less time documenting. More time caring.</span>
            <span aria-hidden="true">
              {[...lines, ...lines2].map((l, i) => (
                <span key={l} className="block overflow-hidden pb-[0.06em]">
                  <motion.span className={`block ${i >= 2 ? 'italic text-pine' : ''}`} initial={reduce ? false : { y: '105%' }} animate={{ y: 0 }} transition={{ duration: 0.9, ease: [0.25, 1, 0.5, 1], delay: 0.12 + i * 0.09 }}>{l}</motion.span>
                </span>
              ))}
            </span>
          </h1>
          <motion.div initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE, delay: 0.55 }}>
            <p className="mt-7 max-w-[34rem] text-[clamp(1.0625rem,1rem+0.3vw,1.25rem)] leading-relaxed text-ink-2">
              Speak with your patient in English, Hindi or Hinglish. Cura structures the consultation into clinical notes and drafts the prescription. <strong className="font-semibold text-ink">Nothing is saved until you approve it.</strong>
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link to="/app" className="btn btn-primary btn-lg">Enter Cura<ArrowRight className="arrow size-4" aria-hidden="true" /></Link>
              <a href="#how" className="btn btn-secondary btn-lg">See how it works</a>
            </div>
            <p className="mt-4 text-[13px] text-quiet">No sign-up. Opens a demo workspace with fictional patients.</p>
          </motion.div>
        </div>
        <motion.div initial={reduce ? false : { opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: EASE, delay: 0.35 }}>
          <HeroDemo />
        </motion.div>
      </div>
    </section>
  );
}

/* ---------- capabilities ---------- */
const CAPS = [
  { id: 'voice', icon: Mic, title: 'Voice consultations', body: 'Record the conversation as it happens. Tag who is speaking, switch between English, Hindi and Hinglish, and correct any line as you go.' },
  { id: 'history', icon: Sparkles, title: 'History Assistant', body: 'Ask a patient’s record a question, typed or spoken. Answers come back as a chart or a table, with every source linked.' },
  { id: 'notes', icon: FileText, title: 'Structured notes', body: 'Eight sections, from chief complaint to follow-up. Every line says where it came from: the consultation, the records, or nowhere yet.' },
  { id: 'rx', icon: Stethoscope, title: 'Prescription drafts', body: 'Medicines drafted from what you said. Missing doses, frequencies and durations are flagged, never filled in, and allergies are checked against the record.' },
] as const;

function Capabilities() {
  const [cur, setCur] = useState<(typeof CAPS)[number]['id']>('voice');
  const spot = useRef<HTMLDivElement>(null);
  return (
    <section id="capabilities" aria-labelledby="cap-h" className={`${WRAP} py-[clamp(72px,11vh,128px)]`}>
      <Reveal className="max-w-[46rem]">
        <p className="kicker mb-4">Capabilities</p>
        <h2 id="cap-h" className="font-display text-[clamp(2rem,1.3rem+2.6vw,3.5rem)] leading-[1.02] tracking-[-0.02em]">One workspace, from first word to <em className="italic text-pine">final prescription.</em></h2>
      </Reveal>
      <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-14">
        <div role="tablist" aria-label="Capabilities" aria-orientation="vertical" className="flex flex-col gap-1"
          onKeyDown={(e) => {
            const i = CAPS.findIndex((c) => c.id === cur);
            const n = e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowUp' ? i - 1 : null;
            if (n === null) return; e.preventDefault();
            const next = CAPS[(n + CAPS.length) % CAPS.length].id; setCur(next); document.getElementById(`cap-${next}`)?.focus();
          }}>
          {CAPS.map((c) => {
            const on = c.id === cur;
            const Icon = c.icon;
            return (
              <button key={c.id} id={`cap-${c.id}`} type="button" role="tab" aria-selected={on} aria-controls="cap-panel" tabIndex={on ? 0 : -1} onClick={() => setCur(c.id)}
                className={`relative rounded-2xl px-5 py-4 text-left transition-colors ${on ? '' : 'hover:bg-band/60'}`}>
                {on && <motion.span layoutId="cap-hl" transition={SPRING} className="absolute inset-0 rounded-2xl border hair bg-sheet shadow-sheet" />}
                <span className="relative flex items-start gap-4">
                  <span className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl transition-colors ${on ? 'bg-pine text-sheet' : 'bg-band text-ink-2'}`}><Icon className="size-[18px]" aria-hidden="true" /></span>
                  <span>
                    <span className="block text-[17px] font-semibold">{c.title}</span>
                    <span className={`block text-[14.5px] leading-relaxed transition-colors ${on ? 'text-ink-2' : 'text-quiet'}`}>{c.body}</span>
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        <div ref={spot} id="cap-panel" role="tabpanel" aria-labelledby={`cap-${cur}`}
          onPointerMove={(e) => { const r = spot.current!.getBoundingClientRect(); spot.current!.style.setProperty('--mx', `${e.clientX - r.left}px`); spot.current!.style.setProperty('--my', `${e.clientY - r.top}px`); }}
          className="group relative min-h-[420px] overflow-hidden rounded-[24px] border hair bg-band/60 p-5 sm:p-8">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" style={{ background: 'radial-gradient(420px circle at var(--mx) var(--my), rgb(29 84 68 / 0.08), transparent 60%)' }} />
          <AnimatePresence mode="wait">
            <motion.div key={cur} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE } }} exit={{ opacity: 0, y: -6, transition: { duration: 0.16 } }} className="relative">
              <CapPreview id={cur} />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}

function CapPreview({ id }: { id: string }) {
  const card = 'rounded-[16px] border hair bg-sheet p-5 shadow-sheet';
  if (id === 'voice') return (
    <div className="space-y-4">
      <div className="dark-band flex items-center gap-4 rounded-[16px] bg-night p-5 text-mist">
        <span className="relative grid size-14 shrink-0 place-items-center rounded-full bg-voice-bright text-night"><span className="absolute -inset-2 rounded-full border-2 border-voice-bright/50" aria-hidden="true" /><Mic className="size-6" aria-hidden="true" /></span>
        <div className="flex h-10 flex-1 items-center gap-[3px]" aria-hidden="true">{Array.from({ length: 34 }, (_, i) => <span key={i} className="flex-1 rounded-full bg-voice-bright" style={{ height: `${18 + Math.abs(Math.sin(i * 0.7)) * 70 * Math.sin((i / 34) * Math.PI)}%` }} />)}</div>
        <span className="mono text-[15px]">03:42</span>
      </div>
      <div className={card}>
        <div className="mb-3 flex flex-wrap gap-1.5">{['English', 'Hindi', 'Hinglish'].map((l, i) => <span key={l} className={`rounded-md px-2.5 py-1 text-[12px] font-semibold ${i === 2 ? 'bg-ink text-sheet' : 'bg-band text-ink-2'}`}>{l}</span>)}</div>
        <ul className="space-y-2.5 text-[14.5px]">
          <li className="flex gap-2.5"><span className="h-fit rounded bg-ink px-1.5 py-0.5 text-[10.5px] font-bold uppercase text-sheet">Doctor</span>Sugar ki dawai time pe le rahe ho?</li>
          <li className="flex gap-2.5"><span className="h-fit rounded bg-voice-soft px-1.5 py-0.5 text-[10.5px] font-bold uppercase text-voice-ink">Patient</span><span lang="hi">हाँ, लेकिन बुखार में शुगर 210 आ रहा था।</span></li>
          <li className="flex gap-2.5"><span className="h-fit rounded bg-ink px-1.5 py-0.5 text-[10.5px] font-bold uppercase text-sheet">Doctor</span><span>Throat thoda red hai, chest clear. <span className="ml-1 text-[11px] font-semibold uppercase tracking-[0.05em] text-slate">Edited</span></span></li>
        </ul>
      </div>
    </div>
  );
  if (id === 'history') return (
    <div className="space-y-4">
      <div className="ml-auto w-fit max-w-[90%] rounded-[14px] bg-ink px-4 py-2.5 text-[14.5px] text-sheet">How has BP changed since June?</div>
      <div className={card}>
        <p className="text-[14.5px]">Blood pressure fell from <span className="mono font-semibold">146/92</span> to <span className="mono font-semibold">128/82 mmHg</span> across six readings.</p>
        <svg viewBox="0 0 400 120" className="mt-4 w-full" role="img" aria-label="Sample chart: systolic blood pressure falling over six months">
          {[30, 60, 90].map((y) => <line key={y} x1="0" x2="400" y1={y} y2={y} stroke="var(--color-line)" />)}
          <polyline points="10,22 85,32 160,44 235,50 310,62 390,74" fill="none" stroke="var(--color-pine)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points="10,78 85,82 160,88 235,92 310,96 390,98" fill="none" stroke="var(--color-slate)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          {[[10, 22], [85, 32], [160, 44], [235, 50], [310, 62], [390, 74]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="3.5" fill="var(--color-sheet)" stroke="var(--color-pine)" strokeWidth="2" />)}
        </svg>
        <div className="mt-3 flex flex-wrap gap-1.5">{['Vitals · 12 Jun', 'Vitals · 3 Aug', 'CON-1968 · 27 Sep', 'Vitals · 23 Nov'].map((s) => <span key={s} className="inline-flex items-center gap-1 rounded-md bg-slate-soft px-2 py-1 text-[12px] font-semibold text-slate"><span className="size-1.5 rounded-[1px] bg-current" aria-hidden="true" />{s}</span>)}</div>
      </div>
      <p className="text-[12.5px] text-quiet">Answers come only from the patient’s stored records. If something is not recorded, it says so.</p>
    </div>
  );
  if (id === 'notes') return (
    <div className={card}>
      <div className="mb-2 flex items-center justify-between border-b-2 border-pine/80 pb-2"><span className="font-display text-[19px] text-pine">Clinical note</span><span className="mono text-[11px] text-quiet">8 SECTIONS</span></div>
      <ul className="divide-y divide-line">
        {[
          ['Chief complaint', 'Fever for 3 days, body ache, sore throat.', 'bg-pine-soft text-pine', 'From consultation'],
          ['History of present illness', 'Home sugar 210 mg/dL during fever (reported).', 'bg-pine-soft text-pine', 'From consultation'],
          ['Past history', 'Type 2 diabetes (2016). Hypertension (2019).', 'bg-slate-soft text-slate', 'From records'],
          ['Assessment', 'Viral upper respiratory infection (as stated).', 'bg-voice-soft text-voice-ink', 'Needs review'],
          ['Examination', 'Blood pressure: not recorded in this consultation.', 'bg-clay-soft text-clay', 'Missing'],
        ].map(([k, v, c, l]) => (
          <li key={k} className="grid gap-1 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4">
            <span><span className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-quiet">{k}</span><span className={`text-[14.5px] ${l === 'Missing' ? 'italic text-clay' : ''}`}>{v}</span></span>
            <span className={`w-fit rounded-full px-2 py-[3px] text-[11px] font-semibold ${c}`}>{l}</span>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <div className="space-y-3">
      <div className={card}>
        <div className="font-display text-[30px] leading-none text-pine"><span className="italic">Rx</span></div>
        <ul className="mt-3 space-y-3">
          <li className="rounded-xl border hair p-3"><span className="font-semibold">Tab. Dolo 650</span><span className="mono block text-[13px] text-ink-2">650 mg · Three times a day · 3 days</span></li>
          <li className="relative overflow-hidden rounded-xl border border-voice/50 p-3 pl-4"><span className="absolute inset-y-0 left-0 w-1 bg-voice" aria-hidden="true" /><span className="font-semibold">Tab. Cetirizine</span><span className="mt-1 flex flex-wrap items-center gap-2 text-[13px]"><span className="mono">10 mg · Once at night</span><span className="rounded-md border border-dashed border-clay/60 bg-clay-soft/60 px-2 py-0.5 text-[12px] font-semibold text-clay">Duration missing</span></span></li>
          <li className="relative overflow-hidden rounded-xl border border-clay/45 p-3 pl-4"><span className="absolute inset-y-0 left-0 w-1 bg-clay" aria-hidden="true" /><span className="font-semibold">Tab. Augmentin 625</span><span className="mt-1.5 flex items-start gap-2 rounded-lg bg-clay-soft px-2.5 py-2 text-[13px] text-clay"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><span><strong>Allergy conflict.</strong> Patient has a recorded penicillin allergy.</span></span></li>
        </ul>
      </div>
      <div className="flex items-center justify-between gap-3 rounded-[14px] border hair bg-sheet px-4 py-3"><span className="text-[13px] font-semibold text-clay">Approval blocked · 2 checks failing</span><span className="btn btn-sm btn-primary pointer-events-none opacity-60">Approve & save</span></div>
    </div>
  );
}

/* ---------- records ---------- */
const KIND_ICON: Record<EventKind, typeof Activity> = { consultation: Stethoscope, prescription: FileText, lab: FlaskConical, vitals: Activity };
const KINDS: { id: 'all' | EventKind; label: string }[] = [{ id: 'all', label: 'All' }, { id: 'consultation', label: 'Visits' }, { id: 'prescription', label: 'Prescriptions' }, { id: 'lab', label: 'Labs' }, { id: 'vitals', label: 'Vitals' }];

function Records() {
  const events = useMemo(() => { const ps = seedPatients(); const r = seedRecords(ps); return timeline(ps[0], r.consultations, r.prescriptions); }, []);
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<'all' | EventKind>('all');
  const reduce = useReducedMotion();
  const list = events.filter((e) => (kind === 'all' || e.kind === kind) && (!q.trim() || `${e.title} ${e.detail}`.toLowerCase().includes(q.toLowerCase())));
  const mark = (s: string) => {
    if (!q.trim()) return s;
    const i = s.toLowerCase().indexOf(q.toLowerCase());
    if (i < 0) return s;
    return <>{s.slice(0, i)}<mark className="rounded bg-voice-soft px-0.5 text-ink">{s.slice(i, i + q.length)}</mark>{s.slice(i + q.length)}</>;
  };
  return (
    <section id="records" aria-labelledby="rec-h" className={`${WRAP} py-[clamp(72px,11vh,128px)]`}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
        <Reveal className="lg:sticky lg:top-28 lg:self-start">
          <p className="kicker mb-4">Unified records</p>
          <h2 id="rec-h" className="font-display text-[clamp(2rem,1.3rem+2.6vw,3.5rem)] leading-[1.02] tracking-[-0.02em]">Every visit, <em className="italic text-pine">one timeline.</em></h2>
          <p className="mt-5 max-w-[30rem] text-[17px] leading-relaxed text-ink-2">Consultations, prescriptions, labs and vitals for each patient sit in one searchable record. Search this sample timeline.</p>
          <div className="relative mt-7 max-w-[26rem]">
            <label htmlFor="rec-q" className="sr-only">Search the sample timeline</label>
            <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-quiet" aria-hidden="true" />
            <input id="rec-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Try “HbA1c”, “BP” or “Telmisartan”" className="field h-12 rounded-[14px] pl-11 text-[15px]" />
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Filter by type">
            {KINDS.map((k) => <button key={k.id} type="button" aria-pressed={kind === k.id} onClick={() => setKind(k.id)} className={`rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors ${kind === k.id ? 'bg-ink text-sheet' : 'bg-band text-ink-2 hover:text-ink'}`}>{k.label}</button>)}
          </div>
          <p className="mt-4 text-[13px] text-quiet" role="status" aria-live="polite">{list.length} of {events.length} entries · Ramesh Sharma, 54 (fictional)</p>
        </Reveal>
        <Reveal delay={0.1}>
          <div className="rounded-[24px] border hair bg-sheet p-3 shadow-sheet sm:p-5">
            <ol tabIndex={0} aria-label="Sample timeline entries" className="relative max-h-[560px] overflow-y-auto rounded-xl pr-1 scrollbar-thin">
              <AnimatePresence initial={false}>
                {list.map((e) => {
                  const Icon = KIND_ICON[e.kind];
                  return (
                    <motion.li key={e.id} layout={!reduce} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={{ duration: 0.25, ease: EASE }}
                      className="grid grid-cols-[38px_minmax(0,1fr)] gap-3 rounded-xl px-2 py-3 hover:bg-canvas">
                      <span className={`grid size-[38px] place-items-center rounded-xl ${e.kind === 'prescription' ? 'bg-pine text-sheet' : e.kind === 'consultation' ? 'bg-ink text-sheet' : 'bg-band text-ink-2'}`}><Icon className="size-4" aria-hidden="true" /></span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-2"><span className="mono text-[12px] text-quiet">{fmtDate(e.date)}</span>{e.flag && <span className={`rounded-full px-1.5 py-0.5 text-[10.5px] font-semibold ${e.flag === 'Out of range' ? 'bg-clay-soft text-clay' : 'bg-voice-soft text-voice-ink'}`}>{e.flag}</span>}</div>
                        <div className="truncate font-semibold">{mark(e.title)}</div>
                        <div className="text-[13.5px] text-ink-2">{mark(e.detail)}</div>
                      </div>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
              {list.length === 0 && <li className="px-3 py-10 text-center text-[14px] text-quiet">Nothing on this timeline matches “{q}”.</li>}
            </ol>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ---------- safety ---------- */
function Safety() {
  const items: { title: string; body: string; spec: ReactNode }[] = [
    { title: 'Never invents.', body: 'If something was not said or recorded, the note says Missing.', spec: <span className="inline-flex items-center gap-1.5 rounded-full bg-clay-soft px-2 py-[3px] text-[11.5px] font-semibold text-clay"><span className="size-2 rounded-full border-[1.5px] border-dashed border-current" />Missing</span> },
    { title: 'Never completes a prescription for you.', body: 'A medicine without dose, frequency or duration cannot be approved.', spec: <span className="rounded-md border border-dashed border-clay/60 bg-clay-soft/60 px-2 py-0.5 text-[12px] font-semibold text-clay">Duration missing</span> },
    { title: 'Checks allergies.', body: 'A medicine that conflicts with a recorded allergy is flagged before approval.', spec: <span className="inline-flex items-center gap-1 rounded-md bg-clay-soft px-2 py-1 text-[12px] font-semibold text-clay"><AlertTriangle className="size-3" aria-hidden="true" />Penicillin</span> },
    { title: 'Nothing is final without you.', body: 'Every prescription needs your acknowledgement and a confirmation.', spec: <span className="inline-flex items-center gap-2 rounded-md border border-pine/40 bg-pine-soft px-2 py-1 text-[12px] font-semibold text-pine"><span className="grid size-3.5 place-items-center rounded-[3px] bg-pine text-sheet"><Check className="size-2.5" strokeWidth={3.5} /></span>I have reviewed</span> },
  ];
  return (
    <section id="safety" aria-labelledby="safe-h" className="border-y hair bg-band/50">
      <div className={`${WRAP} grid grid-cols-[minmax(0,1fr)] gap-12 py-[clamp(72px,11vh,128px)] lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-20`}>
        <Reveal>
          <p className="kicker mb-4">Clinical safety</p>
          <h2 id="safe-h" className="font-display text-[clamp(2.4rem,1.4rem+3.6vw,4.6rem)] leading-[0.98] tracking-[-0.025em]">Cura drafts.<br /><em className="italic text-pine">You decide.</em></h2>
          <div className="mt-8 max-w-[30rem] rounded-[16px] border border-dashed border-line-strong bg-sheet/70 p-5">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-quiet">What is real in this demo</div>
            <p className="text-[14.5px] leading-relaxed text-ink-2">Live transcription uses your browser’s speech recognition, and the microphone level is real. Clinical extraction, note drafting and processing are <strong className="text-ink">simulated with rules</strong> and labelled as such on every screen. All patients are fictional.</p>
          </div>
        </Reveal>
        <ol className="divide-y divide-line-strong/70 border-y border-line-strong/70">
          {items.map((it, i) => (
            <Reveal as="li" key={it.title} delay={i * 0.07} y={14} className="grid gap-x-6 gap-y-2 py-6 sm:grid-cols-[48px_minmax(0,1fr)_auto] sm:items-start">
              <span className="mono text-[13px] text-quiet">0{i + 1}</span>
              <div>
                <h3 className="text-[19px] font-semibold">{it.title}</h3>
                <p className="mt-1 max-w-[40ch] text-[15.5px] leading-relaxed text-ink-2">{it.body}</p>
              </div>
              <div className="sm:pt-1">{it.spec}</div>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ---------- about ---------- */
function About() {
  const rows = [
    ['Hinglish', 'Teen din se bukhar hai'],
    ['Hindi', 'तीन दिन से बुखार है'],
    ['English', 'I’ve had fever for three days'],
  ];
  return (
    <section id="about" aria-labelledby="about-h" className={`${WRAP} py-[clamp(72px,11vh,128px)]`}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-20">
        <Reveal>
          <p className="kicker mb-4">About</p>
          <h2 id="about-h" className="font-display text-[clamp(2rem,1.3rem+2.6vw,3.5rem)] leading-[1.02] tracking-[-0.02em]">Built for the way <em className="italic text-pine">Indian clinics talk.</em></h2>
          <p className="mt-6 max-w-[38rem] text-[17px] leading-relaxed text-ink-2">A consultation in India rarely happens in one language. Symptoms arrive in Hindi, questions in English, medicines by brand name, and the queue outside does not wait. Cura is designed around that conversation rather than around a form.</p>
          <p className="mt-4 max-w-[38rem] text-[15px] leading-relaxed text-quiet">This is a demonstration build: the patients, the doctor and the clinic are fictional.</p>
        </Reveal>
        <Reveal delay={0.12}>
          <figure className="rounded-[24px] border hair bg-sheet p-6 shadow-sheet">
            <figcaption className="mb-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-quiet">Three ways of saying it · one line in the note</figcaption>
            <ul className="space-y-2.5">
              {rows.map(([l, s]) => (
                <li key={l} className="grid grid-cols-[76px_minmax(0,1fr)] items-baseline gap-3"><span className="text-[12px] font-semibold text-quiet">{l}</span><span lang={l === 'Hindi' ? 'hi' : undefined} className="text-[17px]">{s}</span></li>
              ))}
            </ul>
            <div className="my-4 flex items-center gap-3" aria-hidden="true"><span className="h-px flex-1 bg-line" /><ArrowRight className="size-4 rotate-90 text-voice" /><span className="h-px flex-1 bg-line" /></div>
            <div className="flex items-center justify-between gap-3 rounded-xl bg-canvas px-4 py-3">
              <span><span className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-quiet">Chief complaint</span><span className="font-semibold">Fever for 3 days.</span></span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-pine-soft px-2 py-[3px] text-[11.5px] font-semibold text-pine"><span className="size-[7px] rounded-full bg-current" />From consultation</span>
            </div>
          </figure>
        </Reveal>
      </div>
    </section>
  );
}

/* ---------- CTA ---------- */
function Cta() {
  const reduce = useReducedMotion();
  return (
    <section aria-labelledby="cta-h" className="dark-band relative overflow-hidden bg-night text-mist">
      <svg aria-hidden="true" viewBox="0 0 1440 160" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[160px] w-full">
        <motion.path d="M-20 110 C 180 110, 240 40, 400 70 S 640 150, 800 90 S 1060 20, 1200 80 S 1380 120, 1460 60" fill="none" stroke="var(--color-voice-bright)" strokeOpacity="0.5" strokeWidth="2"
          initial={reduce ? false : { pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true, amount: 0.4 }} transition={{ duration: 1.6, ease: EASE }} />
      </svg>
      <div className={`${WRAP} relative py-[clamp(88px,14vh,160px)]`}>
        <Reveal>
          <h2 id="cta-h" className="max-w-[16ch] font-display text-[clamp(2.6rem,1.4rem+4.6vw,5.6rem)] leading-[0.98] tracking-[-0.03em]" style={{ fontVariationSettings: '"opsz" 72' }}>Your next patient is <em className="italic text-voice-bright">waiting.</em></h2>
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Link to="/app" className="btn btn-lg bg-mist text-night hover:bg-white">Enter Cura<ArrowRight className="arrow size-4" aria-hidden="true" /></Link>
            <span className="text-[14px] text-mist-2">Opens the demo workspace. No login.</span>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className={`${WRAP} flex flex-col gap-6 py-10 sm:flex-row sm:items-center sm:justify-between`}>
      <div className="flex items-center gap-4"><Logo /><span className="text-[13px] text-quiet">A demonstration product with fictional data. Not for clinical use. © 2026</span></div>
      <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2 text-[13.5px] font-medium text-ink-2">
        <a href="#capabilities" className="tap hover:text-ink">Capabilities</a><a href="#how" className="tap hover:text-ink">How it works</a><a href="#safety" className="tap hover:text-ink">Safety</a><Link to="/app" className="tap hover:text-ink">Enter Cura</Link>
      </nav>
    </footer>
  );
}
