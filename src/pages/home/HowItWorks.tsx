import { useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Check } from 'lucide-react';
import { EASE } from '../../components/ui';

gsap.registerPlugin(ScrollTrigger);

const STEPS = [
  { n: '01', title: 'Speak', body: 'Consult as you always do, in English, Hindi or Hinglish. Cura transcribes and tags Doctor and Patient.' },
  { n: '02', title: 'Structure', body: 'The transcript becomes eight note sections. Every line carries its source.' },
  { n: '03', title: 'Review', body: 'Edit anything. Gaps are marked Missing; anything uncertain is marked Needs review.' },
  { n: '04', title: 'Approve', body: 'Only your approval turns the draft into a prescription and adds it to the timeline.' },
];

export function HowItWorks() {
  const section = useRef<HTMLElement>(null);
  const rail = useRef<HTMLSpanElement>(null);
  const [step, setStep] = useState(0);
  const [pinned, setPinned] = useState(false);

  useLayoutEffect(() => {
    const mm = gsap.matchMedia();
    mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
      setPinned(true);
      const st = ScrollTrigger.create({
        trigger: section.current, start: 'top top', end: '+=240%', pin: true, scrub: true,
        onUpdate: (self) => {
          setStep(Math.min(3, Math.floor(self.progress * 4.0001)));
          if (rail.current) rail.current.style.transform = `scaleY(${self.progress})`;
        },
      });
      return () => { st.kill(); setPinned(false); setStep(0); };
    });
    return () => mm.revert();
  }, []);

  return (
    <section ref={section} id="how" aria-labelledby="how-h" className="dark-band relative overflow-hidden bg-night text-mist">
      <div className="mx-auto grid max-w-[1320px] grid-cols-[minmax(0,1fr)] gap-12 px-[clamp(18px,5vw,72px)] py-[clamp(72px,11vh,128px)] lg:min-h-svh lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-center lg:gap-20">
        <div>
          <p className="kicker mb-4 !text-mist-2">How it works</p>
          <h2 id="how-h" className="font-display text-[clamp(2.2rem,1.4rem+3vw,4rem)] leading-[1] tracking-[-0.02em]" style={{ fontVariationSettings: '"opsz" 72' }}>Four steps.<br /><em className="italic text-voice-bright">You own the last two.</em></h2>
          <ol className="relative mt-10 space-y-1">
            {pinned && <span aria-hidden="true" className="absolute bottom-3 left-[15px] top-3 w-px bg-night-3"><span ref={rail} className="absolute inset-0 origin-top bg-voice-bright" style={{ transform: 'scaleY(0)' }} /></span>}
            {STEPS.map((s, i) => {
              const on = !pinned || i === step;
              return (
                <li key={s.n} className={`relative grid grid-cols-[32px_minmax(0,1fr)] gap-4 rounded-xl py-3`} aria-current={pinned && on ? 'step' : undefined}>
                  <span className={`relative z-10 grid size-8 place-items-center rounded-full border text-[11px] font-bold transition-colors duration-300 mono ${pinned && i < step ? 'border-voice-bright bg-voice-bright text-night' : on ? 'border-voice-bright bg-night text-voice-bright' : 'border-night-3 bg-night text-mist-2'}`}>
                    {pinned && i < step ? <Check className="size-3.5" strokeWidth={3} aria-hidden="true" /> : s.n}
                  </span>
                  <div>
                    <h3 className={`text-[19px] font-semibold transition-colors duration-300 ${on ? 'text-mist' : 'text-mist-2'}`}>{s.title}</h3>
                    <p className={`mt-1 max-w-[44ch] text-[15px] leading-relaxed transition-[color,max-height] duration-300 ${on ? 'text-mist-2' : 'text-mist-2/90'}`}>{s.body}</p>
                    {!pinned && <div className="mt-5 lg:hidden"><Visual step={i} /></div>}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
        <div className={pinned ? 'block' : 'hidden lg:block'}>
          {pinned ? (
            <AnimatePresence mode="wait">
              <motion.div key={step} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } }} exit={{ opacity: 0, y: -16, transition: { duration: 0.25, ease: [0.32, 0, 0.67, 0] } }}>
                <Visual step={step} large />
              </motion.div>
            </AnimatePresence>
          ) : (
            <div className="grid gap-6"><Visual step={3} large /></div>
          )}
        </div>
      </div>
    </section>
  );
}

function Sheet({ children, large }: { children: React.ReactNode; large?: boolean }) {
  return <div className={`relative overflow-hidden rounded-[18px] bg-sheet text-ink shadow-[0_40px_100px_-40px_rgb(0_0_0/0.8)] ${large ? 'p-7' : 'p-5'}`}>{children}</div>;
}
const Tag = ({ c, children }: { c: string; children: React.ReactNode }) => <span className={`inline-flex items-center gap-1 rounded-full px-2 py-[3px] text-[11px] font-semibold ${c}`}>{children}</span>;

function Visual({ step, large }: { step: number; large?: boolean }) {
  if (step === 0) {
    return (
      <Sheet large={large}>
        <div className="mb-4 flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-full bg-night text-voice-bright"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 10a7 7 0 0 0 14 0M12 17v4" /></svg></span>
          <div className="flex h-10 flex-1 items-center gap-[3px]" aria-hidden="true">
            {[0.2, 0.4, 0.7, 0.5, 0.9, 0.6, 0.35, 0.8, 1, 0.7, 0.45, 0.6, 0.85, 0.5, 0.3, 0.55, 0.75, 0.4, 0.25, 0.5, 0.65, 0.35, 0.2, 0.15].map((h, i) => <span key={i} className="flex-1 rounded-full bg-voice" style={{ height: `${h * 100}%` }} />)}
          </div>
          <span className="mono text-[13px] text-quiet">02:14</span>
        </div>
        <ul className="space-y-2.5 text-[14.5px]">
          <li className="flex gap-2.5"><span className="h-fit rounded bg-ink px-1.5 py-0.5 text-[10.5px] font-bold uppercase text-sheet">Doctor</span>Bukhar kitne din se hai?</li>
          <li className="flex gap-2.5"><span className="h-fit rounded bg-voice-soft px-1.5 py-0.5 text-[10.5px] font-bold uppercase text-voice-ink">Patient</span>Teen din se, aur gale mein kharash.</li>
          <li className="flex gap-2.5"><span className="h-fit rounded bg-ink px-1.5 py-0.5 text-[10.5px] font-bold uppercase text-sheet">Doctor</span>Dolo 650, din mein teen baar<span className="caret text-voice" aria-hidden="true" /></li>
        </ul>
      </Sheet>
    );
  }
  if (step === 1 || step === 2) {
    const review = step === 2;
    const rows: [string, string, string, string][] = [
      ['Chief complaint', 'Fever for 3 days, sore throat.', 'bg-pine-soft text-pine', 'From consultation'],
      ['Past history', 'Type 2 diabetes since 2016. Penicillin allergy.', 'bg-slate-soft text-slate', 'From records'],
      ['Examination', review ? 'Blood pressure: not recorded.' : 'Temp 100.4 °F. Throat congested.', review ? 'bg-clay-soft text-clay' : 'bg-pine-soft text-pine', review ? 'Missing' : 'From consultation'],
      ['Assessment', 'Viral upper respiratory infection (as stated).', review ? 'bg-voice-soft text-voice-ink' : 'bg-pine-soft text-pine', review ? 'Needs review' : 'From consultation'],
      ['Plan', 'Tab. Dolo 650, 650 mg, three times a day, for 3 days.', 'bg-pine-soft text-pine', 'From consultation'],
    ];
    return (
      <Sheet large={large}>
        <div className="mb-3 flex items-center justify-between border-b-2 border-pine/80 pb-2"><span className="font-display text-[19px] text-pine">Clinical note</span><span className="mono text-[11px] text-quiet">{review ? 'IN REVIEW' : 'DRAFT'}</span></div>
        <ul className="divide-y divide-line">
          {rows.map(([k, v, c, label], i) => (
            <motion.li key={k} initial={large ? { opacity: 0, x: -8 } : false} animate={{ opacity: 1, x: 0, transition: { delay: 0.06 * i, duration: 0.4, ease: EASE } }} className={`grid gap-1 py-2.5 sm:grid-cols-[120px_minmax(0,1fr)_auto] sm:items-center sm:gap-3 ${review && (label === 'Missing' || label === 'Needs review') ? '-mx-2 rounded-lg px-2 ' + (label === 'Missing' ? 'bg-clay-soft/40' : 'bg-voice-soft/50') : ''}`}>
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-quiet">{k}</span>
              <span className="text-[14px]">{v}</span>
              <Tag c={c}>{label}</Tag>
            </motion.li>
          ))}
        </ul>
        {review && <p className="mt-3 rounded-lg bg-canvas px-3 py-2 text-[12.5px] text-ink-2"><strong>2 items</strong> to look at before the prescription. Missing stays missing until you write it.</p>}
      </Sheet>
    );
  }
  return (
    <Sheet large={large}>
      <motion.div initial={large ? { opacity: 0, scale: 1.2, rotate: -14 } : false} animate={{ opacity: 1, scale: 1, rotate: -8, transition: { delay: 0.25, duration: 0.45, ease: EASE } }}
        className="absolute right-5 top-5 rounded-md border-[3px] border-pine px-3 py-1.5 text-pine" aria-hidden="true">
        <div className="font-display text-[20px] font-semibold leading-none tracking-[0.06em]">APPROVED</div>
      </motion.div>
      <div className="font-display text-[34px] leading-none text-pine"><span className="italic">Rx</span></div>
      <ul className="mt-3 divide-y divide-line text-[14px]">
        <li className="py-2.5"><span className="font-semibold">Tab. Dolo 650</span><span className="mono block text-[12.5px] text-ink-2">650 mg · 1-1-1 · 3 days</span></li>
        <li className="py-2.5"><span className="font-semibold">Tab. Cetirizine</span><span className="mono block text-[12.5px] text-ink-2">10 mg · 0-0-1 · 5 days</span></li>
      </ul>
      <div className="mt-4 flex items-center gap-2.5 rounded-lg bg-pine-soft px-3 py-2.5 text-[13px] font-semibold text-pine">
        <span className="grid size-5 place-items-center rounded-full bg-pine text-sheet"><Check className="size-3" strokeWidth={3} aria-hidden="true" /></span>
        Signed by the doctor · added to the patient’s timeline
      </div>
    </Sheet>
  );
}
