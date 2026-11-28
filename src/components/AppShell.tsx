"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { useSlidingThumb } from "@/components/SlidingThumb";
import { ensureSeeded } from "@/lib/db/dexie";
import { loadStatus, setLang, setNavigator } from "@/voice/engine";
import { useSession } from "@/voice/session";
import { MicDock } from "@/components/MicDock";

const NAV = [
  { href: "/", label: "Today" },
  { href: "/nurse", label: "Nurse" },
  { href: "/audit", label: "Audit log" },
];

export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const role = useSession((s) => s.role);
  const lang = useSession((s) => s.lang);
  const muted = useSession((s) => s.muted);
  const model = useSession((s) => s.model);
  const set = useSession((s) => s.set);

  useEffect(() => {
    setNavigator((path) => router.push(path));
    void ensureSeeded();
    void loadStatus();
  }, [router]);

  const simulated = model === "simulated";

  return (
    <div className="flex min-h-screen flex-col">
      <header className="no-print border-b border-rule bg-paper">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2.5">
          <Link href="/" className="display text-[1.7rem] font-bold text-ink" aria-label="Cura, today's patients">
            Cura
          </Link>
          <Nav pathname={pathname} />

          <div className="ml-auto flex flex-wrap items-center gap-3 text-sm">
            {model && (
              <span className={simulated ? "text-amber" : "text-muted"} title={simulated ? "Add LLM_API_KEY to .env to use a real model" : "Notes are structured by this model"}>
                {simulated ? "Simulated model, key not set" : `Model: ${model}`}
              </span>
            )}
            <Segmented
              label="Role"
              value={role}
              options={[
                { value: "doctor", label: "Doctor" },
                { value: "nurse", label: "Nurse" },
              ]}
              onChange={(v) => set({ role: v as "doctor" | "nurse" })}
            />
            <Segmented
              label="Listening language"
              value={lang}
              options={[
                { value: "en-IN", label: "English" },
                { value: "hi-IN", label: "हिंदी" },
              ]}
              onChange={(v) => setLang(v as "en-IN" | "hi-IN")}
            />
            <button
              type="button"
              onClick={() => set({ muted: !muted })}
              aria-pressed={muted}
              className="rounded border border-rule px-2.5 py-1.5 hover:bg-ink-soft"
            >
              {muted ? "Voice replies off" : "Voice replies on"}
            </button>
          </div>
        </div>
      </header>

      {/* Bottom padding leaves room for the fixed mic dock. */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-52 pt-5 sm:pb-44">{children}</main>

      <MicDock />
    </div>
  );
}

/** The active-screen marker slides between links on navigation, so you see where you went from. */
function Nav({ pathname }: { pathname: string }) {
  const ref = useRef<HTMLElement>(null);
  const activeHref = NAV.find((n) => (n.href === "/" ? pathname === "/" : pathname.startsWith(n.href)))?.href ?? null;
  const thumb = useSlidingThumb(ref, activeHref);
  return (
    <nav ref={ref} aria-label="Screens" className="relative flex gap-1">
      <span ref={thumb} aria-hidden="true" className="thumb rounded bg-ink" />
      {NAV.map((n) => {
        const active = n.href === activeHref;
        return (
          <Link
            key={n.href}
            href={n.href}
            aria-current={active ? "page" : undefined}
            data-selected={active}
            className={`pressable relative rounded px-2.5 py-1.5 text-sm ${active ? "text-white" : "text-graphite hover:bg-ink-soft"}`}
          >
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}

function Segmented({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const thumb = useSlidingThumb(ref, value);
  return (
    <div ref={ref} role="group" aria-label={label} className="relative flex overflow-hidden rounded border border-rule bg-sheet">
      <span ref={thumb} aria-hidden="true" className="thumb bg-graphite" />
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          data-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={`relative px-2.5 py-1.5 ${value === o.value ? "text-white" : "hover:bg-ink-soft"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
