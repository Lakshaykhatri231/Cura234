"use client";
import type { ReactNode } from "react";
import { X } from "lucide-react";

type Tone = "neutral" | "accent" | "amber" | "danger" | "ok";

const TONES: Record<Tone, string> = {
  neutral: "border-line text-ink-2 bg-surface",
  accent: "border-accent text-accent bg-accent-soft",
  amber: "border-amber-ink text-amber-ink bg-amber-bg",
  danger: "border-danger text-danger bg-danger-soft",
  ok: "border-ok text-ok bg-ok-soft",
};

/** A state marker: always an icon plus text, so it never depends on colour alone. */
export function Badge({ tone = "neutral", icon, children, onClick, label }: { tone?: Tone; icon?: ReactNode; children: ReactNode; onClick?: () => void; label?: string }) {
  const cls = `inline-flex min-h-8 items-center gap-1.5 rounded-md border px-2 text-sm font-medium whitespace-nowrap ${TONES[tone]}`;
  return onClick ? (
    <button type="button" className={`${cls} min-h-12 md:min-h-9`} onClick={onClick} aria-label={label}>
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

/** Transcript line ids a field came from. Tapping one shows the line. */
export function SourceChips({ source, onPick, empty }: { source: string[]; onPick?: (id: string) => void; empty?: string }) {
  if (!source.length) return empty ? <span className="text-sm text-ink-2">{empty}</span> : null;
  return (
    <span className="inline-flex gap-1 align-middle">
      {source.map((id) => (
        <button
          key={id}
          type="button"
          onClick={() => onPick?.(id)}
          className="mono rounded border border-line bg-surface-2 px-1.5 text-sm text-ink-2 hover:border-accent hover:text-accent"
          aria-label={`Source line ${id}`}
        >
          {id}
        </button>
      ))}
    </span>
  );
}

export function Sheet({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/30 print:hidden" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className={`rise h-full w-full overflow-y-auto border-l border-line bg-surface p-5 pb-72 ${wide ? "max-w-3xl" : "max-w-xl"}`} onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-2xl font-semibold">{title}</h2>
          <button type="button" onClick={onClose} className="flex size-12 items-center justify-center rounded-md border border-line" aria-label={`Close ${title}`}>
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
    <label className="flex min-h-12 cursor-pointer items-center justify-between gap-4 border-b border-line py-2">
      <span>
        <span className="block font-medium">{label}</span>
        {hint && <span className="block text-base text-ink-2">{hint}</span>}
      </span>
      <span className="flex items-center gap-2">
        <span className="w-8 text-right text-sm font-semibold text-ink-2">{checked ? "On" : "Off"}</span>
        <input type="checkbox" role="switch" className="size-6 accent-[var(--accent)]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      </span>
    </label>
  );
}

export const btn = {
  primary: "inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-accent px-4 font-semibold text-on-accent disabled:bg-surface-2 disabled:text-ink-2",
  secondary: "inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-line bg-surface px-4 font-medium text-ink hover:border-accent disabled:text-ink-2",
  quiet: "inline-flex min-h-12 items-center gap-2 rounded-md px-2 font-medium text-accent underline-offset-4 hover:underline",
};
