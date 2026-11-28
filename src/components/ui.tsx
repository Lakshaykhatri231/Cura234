"use client";
import type { ReactNode } from "react";
import { X } from "lucide-react";

type Tone = "neutral" | "accent" | "amber" | "danger" | "ok";

const TONES: Record<Tone, string> = {
  neutral: "border-line-2 text-ink-2 bg-surface-2/60",
  accent: "border-accent-line text-accent bg-accent-soft",
  amber: "border-amber-line text-amber-ink bg-amber-bg",
  danger: "border-danger/45 text-danger bg-danger-soft",
  ok: "border-ok/40 text-ok bg-ok-soft",
};

/** A state marker: always an icon plus text, so it never depends on colour alone. */
export function Badge({ tone = "neutral", icon, children, onClick, label }: { tone?: Tone; icon?: ReactNode; children: ReactNode; onClick?: () => void; label?: string }) {
  const cls = `inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-sm font-medium whitespace-nowrap backdrop-blur ${TONES[tone]}`;
  return onClick ? (
    <button type="button" className={`${cls} min-h-12 transition-transform duration-150 hover:-translate-y-px active:translate-y-0 md:min-h-9`} onClick={onClick} aria-label={label}>
      {icon}
      {children}
    </button>
  ) : (
    <span className={cls}>
      {icon}
      {children}
    </span>
  );
}

/** A compact tag for flags and token kinds. */
export function Tag({ tone = "neutral", icon, children, title }: { tone?: Tone; icon?: ReactNode; children: ReactNode; title?: string }) {
  return (
    <span title={title} className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-px font-mono text-[0.7rem] font-semibold tracking-wide uppercase ${TONES[tone]}`}>
      {icon}
      {children}
    </span>
  );
}

/** Transcript line ids a field came from. Tapping one shows the line. */
export function SourceChips({ source, onPick, empty }: { source: string[]; onPick?: (id: string) => void; empty?: string }) {
  if (!source.length) return empty ? <span className="font-mono text-xs text-ink-3">{empty}</span> : null;
  return (
    <span className="inline-flex gap-1 align-middle">
      {source.map((id) => (
        <button
          key={id}
          type="button"
          onClick={() => onPick?.(id)}
          className="inline-flex items-center gap-1 rounded-md border border-line-2 bg-bg-2 px-1.5 font-mono text-xs font-semibold text-ink-3 transition-colors hover:border-accent-line hover:text-accent"
          aria-label={`Source line ${id}`}
          title="Where this was said"
        >
          <span aria-hidden className="size-1 rounded-full bg-current" />
          {id}
        </button>
      ))}
    </span>
  );
}

/** Initials in a tinted disc. Hue comes from the name, so a patient always has the same colour. */
export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  const initials = name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
  const hue = [190, 215, 160, 60, 30, 240][h % 6];
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        color: `oklch(0.9 0.1 ${hue})`,
        background: `radial-gradient(circle at 30% 25%, oklch(0.5 0.12 ${hue} / 0.9), oklch(0.28 0.06 ${hue}))`,
        boxShadow: `inset 0 0 0 1px oklch(0.9 0.1 ${hue} / 0.25)`,
      }}
    >
      {initials}
    </span>
  );
}

export function Sheet({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-[70] flex justify-end bg-bg-2/60 backdrop-blur-sm print:hidden" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className={`rise h-full w-full overflow-y-auto border-l border-line-2 bg-surface p-6 pb-24 ${wide ? "max-w-3xl" : "max-w-xl"}`} onClick={(e) => e.stopPropagation()}>
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 className="text-2xl font-semibold">{title}</h2>
          <button type="button" onClick={onClose} className="flex size-12 items-center justify-center rounded-full border border-line-2 transition-colors hover:border-accent-line hover:text-accent" aria-label={`Close ${title}`}>
            <X size={22} strokeWidth={1.75} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-14 cursor-pointer items-center justify-between gap-4 border-b border-line py-3">
      <span>
        <span className="block font-medium">{label}</span>
        {hint && <span className="block text-base text-ink-2">{hint}</span>}
      </span>
      <span className="flex items-center gap-3">
        <span className="w-8 text-right font-mono text-xs font-semibold text-ink-3">{checked ? "ON" : "OFF"}</span>
        <input type="checkbox" role="switch" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span aria-hidden className="relative h-7 w-12 rounded-full border border-line-2 bg-bg-2 transition-colors peer-checked:border-accent-line peer-checked:bg-accent-soft peer-focus-visible:outline-2 peer-focus-visible:outline-accent after:absolute after:top-1 after:left-1 after:size-[18px] after:rounded-full after:bg-ink-3 after:transition-all after:duration-200 peer-checked:after:left-[24px] peer-checked:after:bg-accent" />
      </span>
    </label>
  );
}

/** A section heading with a mono kicker above it. */
export function Heading({ kicker, children, right, as: As = "h2", className = "" }: { kicker?: ReactNode; children: ReactNode; right?: ReactNode; as?: "h1" | "h2" | "h3"; className?: string }) {
  return (
    <div className={`flex flex-wrap items-end justify-between gap-3 ${className}`}>
      <div className="min-w-0">
        {kicker && <p className="label mb-1.5">{kicker}</p>}
        <As className={As === "h1" ? "text-3xl font-semibold md:text-4xl" : "text-xl font-semibold"}>{children}</As>
      </div>
      {right}
    </div>
  );
}

const base = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 font-semibold transition-[transform,box-shadow,background-color,border-color,color] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.97] disabled:pointer-events-none";

export const btn = {
  primary: `${base} bg-accent text-on-accent shadow-[0_10px_30px_-12px_var(--accent)] hover:-translate-y-px hover:shadow-[0_16px_40px_-12px_var(--accent)] disabled:bg-surface-3 disabled:text-ink-3 disabled:shadow-none`,
  secondary: `${base} border border-line-2 bg-surface-2/70 font-medium text-ink hover:-translate-y-px hover:border-accent-line hover:text-accent disabled:text-ink-3`,
  quiet: "inline-flex min-h-12 items-center gap-2 rounded-full px-2 font-medium text-accent underline-offset-4 hover:underline",
};
