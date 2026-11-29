import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, animate, motion, useInView, useReducedMotion } from 'motion/react';
import { AlertTriangle, X } from 'lucide-react';
import type { Source } from '../lib/types';

export const EASE = [0.16, 1, 0.3, 1] as const;
export const EASE_IN = [0.32, 0, 0.67, 0] as const;
export const SPRING = { type: 'spring', stiffness: 420, damping: 38 } as const;

export function useTitle(title: string) {
  useEffect(() => { document.title = title; }, [title]);
}

/* ---------- brand ---------- */
export function LogoMark({ size = 28, tone = 'light' }: { size?: number; tone?: 'light' | 'dark' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill={tone === 'dark' ? '#ece9e0' : '#1d5444'} />
      <path d="M9 9.5h9.5L23 14v8.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 9 22.5z" fill={tone === 'dark' ? '#0c1714' : '#fbfaf7'} />
      <path d="M18.5 9.5V14H23" fill="none" stroke={tone === 'dark' ? '#ece9e0' : '#1d5444'} strokeWidth="1.2" opacity=".35" />
      <path d="M11.5 18.5c1.2-2.6 2.2-2.6 3.2 0s2 2.6 3.2 0 2-2.6 3.2 0" fill="none" stroke={tone === 'dark' ? '#ecbd5c' : '#b07508'} strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
export function Logo({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark tone={tone} />
      <span className={`font-display text-[23px] leading-none tracking-[-0.02em] ${tone === 'dark' ? 'text-mist' : 'text-ink'}`} style={{ fontVariationSettings: '"opsz" 36' }}>Cura</span>
    </span>
  );
}

/* ---------- provenance ---------- */
const SRC: Record<Source, { label: string; cls: string; glyph: ReactNode }> = {
  consultation: { label: 'From consultation', cls: 'bg-pine-soft text-pine', glyph: <span className="size-[7px] rounded-full bg-current" /> },
  records: { label: 'From records', cls: 'bg-slate-soft text-slate', glyph: <span className="size-[7px] rounded-[1.5px] bg-current" /> },
  review: { label: 'Needs review', cls: 'bg-voice-soft text-voice-ink', glyph: <span className="size-[8px] rounded-full border-[1.5px] border-current" style={{ background: 'linear-gradient(90deg, currentColor 50%, transparent 50%)' }} /> },
  missing: { label: 'Missing', cls: 'bg-clay-soft text-clay', glyph: <span className="size-[8px] rounded-full border-[1.5px] border-dashed border-current" /> },
};
export function SourceTag({ source, compact }: { source: Source; compact?: boolean }) {
  const s = SRC[source];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-[3px] text-[11.5px] font-semibold leading-none ${s.cls}`}>
      {s.glyph}
      {compact ? <span className="sr-only">{s.label}</span> : s.label}
    </span>
  );
}
export const SOURCE_LABEL = Object.fromEntries(Object.entries(SRC).map(([k, v]) => [k, v.label])) as Record<Source, string>;

export function AllergyChips({ allergies, size = 'md' }: { allergies: { substance: string; reaction: string }[]; size?: 'sm' | 'md' }) {
  if (!allergies.length) return <span className={`text-quiet ${size === 'sm' ? 'text-[12.5px]' : 'text-sm'}`}>No known allergies</span>;
  return (
    <span className="flex flex-wrap gap-1.5">
      {allergies.map((a) => (
        <span key={a.substance} title={a.reaction} className={`inline-flex items-center gap-1 rounded-md bg-clay-soft font-semibold text-clay ${size === 'sm' ? 'px-1.5 py-0.5 text-[11.5px]' : 'px-2 py-1 text-[12.5px]'}`}>
          <AlertTriangle className="size-3" strokeWidth={2.4} aria-hidden="true" />
          {a.substance}
        </span>
      ))}
    </span>
  );
}

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const hue = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 4;
  const tones = ['bg-pine-soft text-pine', 'bg-slate-soft text-slate', 'bg-voice-soft text-voice-ink', 'bg-band text-ink-2'];
  return (
    <span aria-hidden="true" style={{ width: size, height: size, fontSize: size * 0.36 }} className={`inline-grid shrink-0 place-items-center rounded-full font-semibold ${tones[hue]}`}>
      {name.split(' ').map((n) => n[0]).slice(0, 2).join('')}
    </span>
  );
}

/* ---------- number ticker (after Magic UI's NumberTicker) ---------- */
export function NumberTicker({ value, className }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!ref.current || !inView) return;
    if (reduce) { ref.current.textContent = String(value); return; }
    const c = animate(0, value, { duration: 0.9, ease: EASE, onUpdate: (v) => { if (ref.current) ref.current.textContent = String(Math.round(v)); } });
    return () => c.stop();
  }, [inView, value, reduce]);
  return <span className={className}><span ref={ref} className="num" aria-hidden="true">{value}</span><span className="sr-only">{value}</span></span>;
}

/* ---------- tabs with a sliding highlight (after Animate UI) ---------- */
export function Tabs<T extends string>({ tabs, value, onChange, label, size = 'md' }: { tabs: { id: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void; label: string; size?: 'md' | 'sm' }) {
  const group = useId();
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  return (
    <div role="tablist" aria-label={label} className="relative flex gap-1 overflow-x-auto scrollbar-thin" onKeyDown={(e) => {
      const i = tabs.findIndex((t) => t.id === value);
      const n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : -2;
      if (n === -2) return;
      e.preventDefault();
      const next = tabs[(n + tabs.length) % tabs.length].id;
      onChange(next); refs.current[next]?.focus();
    }}>
      {tabs.map((t) => {
        const on = t.id === value;
        return (
          <button key={t.id} ref={(el) => { refs.current[t.id] = el; }} role="tab" type="button" aria-selected={on} tabIndex={on ? 0 : -1} id={`${group}-${t.id}`}
            onClick={() => onChange(t.id)}
            className={`relative shrink-0 rounded-lg ${size === 'sm' ? 'px-2.5 py-1.5 text-[13px]' : 'px-3 py-2 text-sm'} font-semibold transition-colors ${on ? 'text-ink' : 'text-quiet hover:text-ink'}`}>
            {on && <motion.span layoutId={`${group}-hl`} transition={SPRING} className="absolute inset-0 rounded-lg bg-sheet shadow-[0_1px_2px_rgb(18_29_26/0.08),0_0_0_1px_var(--color-line)]" />}
            <span className="relative inline-flex items-center gap-1.5">
              {t.label}
              {t.count !== undefined && <span className="mono text-[11px] text-quiet">{t.count}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* ---------- modal ---------- */
export function Modal({ open, onClose, title, children, width = 520, description }: { open: boolean; onClose: () => void; title: string; description?: string; children: ReactNode; width?: number }) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && panel.current) {
        const f = panel.current.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
        const list = [...f].filter((el) => !el.hasAttribute('disabled'));
        if (!list.length) return;
        const first = list[0], last = list[list.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    const t = setTimeout(() => panel.current?.querySelector<HTMLElement>('[autofocus], input, select, textarea, button')?.focus(), 30);
    document.body.style.overflow = 'hidden';
    const root = document.getElementById('root');
    root?.setAttribute('inert', '');
    return () => { document.removeEventListener('keydown', onKey); clearTimeout(t); document.body.style.overflow = ''; root?.removeAttribute('inert'); prev?.focus?.(); };
  }, [open, onClose]);
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 grid place-items-end p-0 sm:place-items-center sm:p-6">
          <motion.div className="absolute inset-0 bg-ink/35" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.2 } }} exit={{ opacity: 0, transition: { duration: 0.16 } }} onClick={onClose} />
          <motion.div ref={panel} role="dialog" aria-modal="true" aria-labelledby={`${id}-t`} aria-describedby={description ? `${id}-d` : undefined}
            className="relative max-h-[92svh] w-full overflow-y-auto rounded-t-[20px] bg-sheet p-6 shadow-lift sm:rounded-[20px]" style={{ maxWidth: width }}
            initial={{ opacity: 0, y: 12, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.28, ease: EASE } }} exit={{ opacity: 0, y: 8, scale: 0.98, transition: { duration: 0.16, ease: EASE_IN } }}>
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 id={`${id}-t`} className="font-display text-[26px] leading-tight tracking-[-0.01em]">{title}</h2>
                {description && <p id={`${id}-d`} className="mt-1 text-sm text-quiet">{description}</p>}
              </div>
              <button type="button" onClick={onClose} className="btn btn-quiet -mr-2 -mt-1 size-9 p-0" aria-label="Close"><X className="size-4" /></button>
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/* ---------- page header ---------- */
export function PageHeader({ kicker, title, children, sub }: { kicker?: ReactNode; title: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        {kicker && <div className="kicker mb-2">{kicker}</div>}
        <h1 className="font-display text-[clamp(1.85rem,1.5rem+1vw,2.5rem)] leading-[1.08] tracking-[-0.015em]" style={{ fontVariationSettings: '"opsz" 48' }}>{title}</h1>
        {sub && <div className="mt-2 text-[14.5px] text-ink-2">{sub}</div>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

/* ---------- simulated label ---------- */
export function SimTag({ children = 'Simulated' }: { children?: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-dashed border-line-strong px-2 py-[2px] text-[11px] font-semibold uppercase tracking-[0.06em] text-quiet" title="Simulated in this demo: rule-based, not a clinical AI model">
      {children}
    </span>
  );
}

/* ---------- line chart (SVG, labelled axes) ---------- */
export function LineChart({ series, height = 200, label }: { series: { label: string; unit: string; points: { date: string; value: number }[]; ref?: [number, number] }[]; height?: number; label: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(560);
  const [hover, setHover] = useState<number | null>(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, e.contentRect.width)));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  const pad = { l: 40, r: 16, t: 14, b: 28 };
  const all = series.flatMap((s) => s.points.map((p) => p.value));
  const lo = Math.min(...all), hi = Math.max(...all);
  const span = hi - lo || 1;
  const y0 = lo - span * 0.25, y1 = hi + span * 0.25;
  const dates = series[0].points.map((p) => new Date(p.date).getTime());
  const t0 = Math.min(...dates), t1 = Math.max(...dates) || t0 + 1;
  const X = (d: string) => pad.l + ((new Date(d).getTime() - t0) / (t1 - t0 || 1)) * (w - pad.l - pad.r);
  const Y = (v: number) => pad.t + (1 - (v - y0) / (y1 - y0)) * (height - pad.t - pad.b);
  const ticks = Array.from({ length: 4 }, (_, i) => y0 + ((y1 - y0) * (i + 0.5)) / 4);
  const colors = ['var(--color-pine)', 'var(--color-slate)'];
  const pts = series[0].points;
  return (
    <div ref={wrap} className="relative w-full">
      <svg width={w} height={height} role="img" aria-label={label} className="block overflow-visible" onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={w - pad.r} y1={Y(t)} y2={Y(t)} stroke="var(--color-line)" />
            <text x={pad.l - 8} y={Y(t) + 4} textAnchor="end" className="mono" fontSize="10.5" fill="var(--color-quiet)">{Math.round(t * 10) / 10}</text>
          </g>
        ))}
        {pts.map((p, i) => (
          (i === 0 || i === pts.length - 1 || pts.length <= 6) && <text key={p.date} x={X(p.date)} y={height - 8} textAnchor={i === 0 ? 'start' : i === pts.length - 1 ? 'end' : 'middle'} fontSize="10.5" fill="var(--color-quiet)" className="mono">{new Date(p.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</text>
        ))}
        {series.map((s, si) => {
          const d = s.points.map((p, i) => `${i ? 'L' : 'M'}${X(p.date).toFixed(1)},${Y(p.value).toFixed(1)}`).join(' ');
          return (
            <g key={s.label}>
              <motion.path d={d} fill="none" stroke={colors[si]} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
                initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.8, ease: EASE, delay: si * 0.1 }} />
              {s.points.map((p, i) => (
                <circle key={p.date} cx={X(p.date)} cy={Y(p.value)} r={hover === i ? 5 : 3.5} fill="var(--color-sheet)" stroke={colors[si]} strokeWidth={2} />
              ))}
            </g>
          );
        })}
        {pts.map((p, i) => (
          <rect key={p.date} x={X(p.date) - 14} y={pad.t} width={28} height={height - pad.t - pad.b} fill="transparent" onMouseEnter={() => setHover(i)} />
        ))}
      </svg>
      <div className="mt-2 flex flex-wrap gap-4 text-[12px] text-ink-2">
        {series.map((s, si) => (
          <span key={s.label} className="inline-flex items-center gap-1.5"><span className="h-[2px] w-4 rounded" style={{ background: colors[si] }} />{s.label} ({s.unit})</span>
        ))}
        {hover !== null && (
          <span className="mono ml-auto text-ink">{new Date(pts[hover].date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}: {series.map((s) => s.points[hover]?.value).join(' / ')}</span>
        )}
      </div>
    </div>
  );
}

/* ---------- toast ---------- */
export function Toast({ message, onDone }: { message: string | null; onDone: () => void }) {
  useEffect(() => { if (!message) return; const t = setTimeout(onDone, 3200); return () => clearTimeout(t); }, [message, onDone]);
  return createPortal(
    <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex justify-center px-4 lg:bottom-6">
      <AnimatePresence>
        {message && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6, transition: { duration: 0.16 } }}
            className="rounded-xl bg-ink px-4 py-3 text-sm font-medium text-sheet shadow-lift">{message}</motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  );
}
