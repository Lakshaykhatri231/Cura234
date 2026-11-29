import { Fragment, useEffect, useRef, useState } from 'react';
import { LayoutGroup, motion, useInView, useReducedMotion, AnimatePresence } from 'motion/react';
import { Pause, Play } from 'lucide-react';
import { EASE } from '../../components/ui';

type Field = 'cc' | 'hx' | 'ex' | 'rx';
type Seg = string | { id: string; text: string; field: Field; value: string };
interface Line { who: 'D' | 'P'; segs: Seg[] }

// A fictional sample. Tagged phrases are what the (simulated) extraction picks out.
const SCRIPT: Line[] = [
  { who: 'D', segs: ['Namaste Ramesh ji, kya takleef hai?'] },
  { who: 'P', segs: ['Doctor sahab, ', { id: 't1', text: 'teen din se bukhar', field: 'cc', value: 'Fever, 3 days' }, ' hai, aur ', { id: 't2', text: 'body mein dard', field: 'cc', value: 'Body ache' }, '.'] },
  { who: 'D', segs: ['Khansi? Saans lene mein dikkat?'] },
  { who: 'P', segs: [{ id: 't3', text: 'Thodi khansi', field: 'hx', value: 'Mild cough' }, ' hai, ', { id: 't4', text: 'saans theek hai', field: 'hx', value: 'No breathlessness' }, '.'] },
  { who: 'D', segs: [{ id: 't5', text: 'Temperature 100.4', field: 'ex', value: 'Temp 100.4 °F' }, ', ', { id: 't6', text: 'throat red', field: 'ex', value: 'Throat congested' }, ', chest clear.'] },
  { who: 'D', segs: [{ id: 't7', text: 'Dolo 650', field: 'rx', value: 'Paracetamol 650 mg' }, ', ', { id: 't8', text: 'din mein teen baar', field: 'rx', value: '1-1-1' }, ', ', { id: 't9', text: 'teen din', field: 'rx', value: '3 days' }, '.'] },
];
const FIELDS: { key: Field; label: string }[] = [
  { key: 'cc', label: 'Chief complaint' }, { key: 'hx', label: 'History' }, { key: 'ex', label: 'Examination' }, { key: 'rx', label: 'Prescription draft' },
];
const words = (l: Line) => l.segs.reduce((n, s) => n + (typeof s === 'string' ? s : s.text).split(' ').filter(Boolean).length, 0);
const ALL_TOKENS = SCRIPT.flatMap((l) => l.segs.filter((s): s is Exclude<Seg, string> => typeof s !== 'string'));

interface State { line: number; typed: number; filed: string[]; done: boolean }
const FINAL: State = { line: SCRIPT.length - 1, typed: 999, filed: ALL_TOKENS.map((t) => t.id), done: true };
const START: State = { line: 0, typed: 0, filed: [], done: false };

export function HeroDemo() {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.3 });
  const [paused, setPaused] = useState(false);
  const [s, setS] = useState<State>(reduce ? FINAL : START);
  const [fade, setFade] = useState(false);
  const running = !reduce && !paused && inView;

  useEffect(() => { if (reduce) setS(FINAL); }, [reduce]);

  useEffect(() => {
    if (!running) return;
    const line = SCRIPT[s.line];
    let delay = 0;
    let next: () => void;
    if (s.done) { delay = 3600; next = () => { setFade(true); setTimeout(() => { setS(START); setFade(false); }, 450); }; }
    else if (s.typed < words(line)) { delay = s.typed === 0 ? (s.line === 0 ? 700 : 380) : 70; next = () => setS((x) => ({ ...x, typed: x.typed + 1 })); }
    else {
      const pending = line.segs.filter((x): x is Exclude<Seg, string> => typeof x !== 'string' && !s.filed.includes(x.id));
      if (pending.length) { delay = s.filed.length && pending.length < line.segs.filter((x) => typeof x !== 'string').length ? 260 : 420; next = () => setS((x) => ({ ...x, filed: [...x.filed, pending[0].id] })); }
      else if (s.line < SCRIPT.length - 1) { delay = 260; next = () => setS((x) => ({ ...x, line: x.line + 1, typed: 0 })); }
      else { delay = 500; next = () => setS((x) => ({ ...x, done: true })); }
    }
    const t = setTimeout(next, delay);
    return () => clearTimeout(t);
  }, [s, running]);

  return (
    <div ref={ref} className="relative" aria-label="Sample consultation turning into a clinical note" role="group">
      <LayoutGroup>
        <motion.div animate={{ opacity: fade ? 0 : 1 }} transition={{ duration: 0.4 }} className="relative pb-[372px] sm:pb-0 sm:pr-[236px] lg:pr-[250px]">
          {/* night stage: the conversation */}
          <div className="dark-band relative overflow-hidden rounded-[22px] bg-night text-mist shadow-[0_30px_80px_-30px_rgb(12_23_20/0.7)]">
            <div className="flex items-center justify-between gap-3 border-b border-night-3 px-5 py-3.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="relative flex size-2.5" aria-hidden="true">{running && !s.done && <span className="absolute inline-flex size-full animate-ping rounded-full bg-voice-bright/70" />}<span className="relative inline-flex size-2.5 rounded-full bg-voice-bright" /></span>
                <span className="min-w-0 text-[12.5px] font-semibold text-mist"><span className="max-sm:hidden">Consultation · </span>Ramesh S. · Hinglish</span>
              </div>
              {!reduce && (
                <button type="button" onClick={() => setPaused((p) => !p)} aria-pressed={paused} className="flex min-h-8 shrink-0 items-center gap-1.5 rounded-full border border-night-3 px-3 text-[12px] font-semibold text-mist-2 hover:text-mist">
                  {paused ? <><Play className="size-3" aria-hidden="true" />Play</> : <><Pause className="size-3" aria-hidden="true" />Pause</>}
                </button>
              )}
            </div>
            <Thread active={running && !s.done} />
            <ol className="space-y-3 px-5 pb-6 pt-2 sm:min-h-[372px] sm:pr-[56px]">
              {SCRIPT.map((l, li) => {
                if (li > s.line) return null;
                const total = li < s.line ? 999 : s.typed;
                let count = 0;
                return (
                  <motion.li key={li} initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE }} className="grid grid-cols-[22px_minmax(0,1fr)] gap-2.5">
                    <span className={`mt-[3px] grid size-[22px] place-items-center rounded-md text-[10.5px] font-bold ${l.who === 'D' ? 'bg-mist text-night' : 'bg-voice-bright text-night'}`} aria-label={l.who === 'D' ? 'Doctor' : 'Patient'}>{l.who}</span>
                    <p className="text-[15px] leading-relaxed text-mist">
                      {l.segs.map((seg, si) => {
                        const t = typeof seg === 'string' ? seg : seg.text;
                        const ws = t.split(/(\s+)/);
                        const visible = ws.map((w) => { if (w.trim()) count++; return count <= total ? w : ''; }).join('');
                        if (!visible) return null;
                        if (typeof seg === 'string') return <Fragment key={si}>{visible}</Fragment>;
                        const complete = visible.length >= t.length;
                        const filed = s.filed.includes(seg.id);
                        if (complete && !filed) return <motion.span key={si} layoutId={seg.id} className="rounded bg-voice-bright px-1 font-semibold text-night">{t}</motion.span>;
                        return <span key={si} className={complete ? 'underline decoration-voice-bright decoration-2 underline-offset-4' : ''}>{visible}</span>;
                      })}
                      {li === s.line && !s.done && s.typed < words(l) && <span className="caret text-voice-bright" aria-hidden="true" />}
                    </p>
                  </motion.li>
                );
              })}
            </ol>
          </div>

          {/* the case paper */}
          <div className="absolute inset-x-3 bottom-0 sm:inset-x-auto sm:bottom-auto sm:right-0 sm:top-14 sm:w-[280px] lg:w-[292px]">
            <div className="ruled relative overflow-hidden rounded-[16px] border hair bg-sheet px-5 pb-5 pt-4 text-ink shadow-lift" style={{ backgroundPosition: '0 14px' }}>
              <div className="mb-3 flex items-center justify-between border-b-2 border-pine/80 pb-2">
                <span className="font-display text-[17px] text-pine">Clinical note</span>
                <span className="mono shrink-0 text-[10.5px] text-quiet">DRAFT</span>
              </div>
              <div className="space-y-3">
                {FIELDS.map((f) => {
                  const toks = ALL_TOKENS.filter((t) => t.field === f.key && s.filed.includes(t.id));
                  return (
                    <div key={f.key}>
                      <div className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-quiet">{f.label}</div>
                      <div className="mt-1 flex min-h-[26px] flex-wrap items-center gap-1">
                        {toks.length === 0 && <span className="h-[3px] w-16 rounded bg-line" aria-hidden="true" />}
                        {toks.map((t) => (
                          <motion.span key={t.id} layoutId={t.id} transition={{ type: 'spring', stiffness: 260, damping: 30 }}
                            className={`rounded-md px-1.5 py-0.5 text-[12.5px] font-semibold ${f.key === 'rx' ? 'mono bg-pine-soft text-pine' : 'bg-band text-ink'}`}>{t.value}</motion.span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
              <AnimatePresence>
                {s.done && (
                  <motion.div initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.4, ease: EASE }}
                    className="mt-4 flex items-center gap-2 rounded-lg border border-dashed border-voice/60 bg-voice-soft/70 px-2.5 py-2 text-[12px] font-semibold text-voice-ink">
                    <span className="size-2 rounded-full bg-voice" aria-hidden="true" />Draft ready · awaiting doctor’s approval
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </motion.div>
      </LayoutGroup>
      <p className="mt-4 text-[12.5px] text-quiet">Sample consultation · fictional patient · simulated extraction</p>
    </div>
  );
}

/* The voice thread: one ochre line that breathes only while the sample is speaking. */
function Thread({ active }: { active: boolean }) {
  const path = useRef<SVGPathElement>(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!active || reduce) return;
    let raf = 0;
    const tick = (t: number) => {
      if (path.current) {
        const pts: string[] = [];
        for (let i = 0; i <= 60; i++) {
          const x = (i / 60) * 600;
          const env = Math.sin((i / 60) * Math.PI);
          const y = 22 + Math.sin(i * 0.55 + t / 160) * 9 * env * (0.6 + 0.4 * Math.sin(t / 400 + i * 0.2));
          pts.push(`${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`);
        }
        path.current.setAttribute('d', pts.join(' '));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, reduce]);
  return (
    <svg viewBox="0 0 600 44" preserveAspectRatio="none" className="block h-11 w-full" aria-hidden="true">
      <path ref={path} d="M0,22 L600,22" fill="none" stroke="var(--color-voice-bright)" strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" opacity={active ? 1 : 0.5} />
    </svg>
  );
}
