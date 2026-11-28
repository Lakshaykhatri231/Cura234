"use client";
// Patient dashboard: today's OPD queue for the doctor, the ward list for the nurse.
import { useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Cpu, Mic, Play, Search, WifiOff } from "lucide-react";
import { useSession } from "@/voice/session";
import { handleUtterance, login } from "@/voice/engine";
import { demoReset } from "@/voice/demo";
import { OpdQueue, WardList, queueStatus, useAllData } from "@/components/PatientLists";
import { engineLabel, useEngine } from "@/components/Pipeline";
import { fmtDayMonth } from "@/lib/text";
import { btn } from "@/components/ui";

gsap.registerPlugin(useGSAP);

const TRY_DOCTOR = ["Hey Cura, open Ramesh Sharma", "Open Sunita Devi", "Next patient"];
const TRY_NURSE = ["Hey Cura, open bed twelve", "Record BP 130 over 85, temperature 99, pulse 82"];

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default function Dashboard() {
  const s = useSession();
  const all = useAllData();
  const engine = useEngine();
  const root = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const nurse = s.user?.role === "nurse";

  useGSAP(
    () => {
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from("[data-in]", { y: 16, opacity: 0, duration: 0.8, ease: "expo.out", stagger: 0.06 });
      });
    },
    { scope: root },
  );

  async function startDemo() {
    s.setSettings({ demo: true });
    demoReset();
    if (s.user?.role !== "doctor") await login("doctor");
  }

  const opd = all?.patients.filter((p) => p.setting === "opd") ?? [];
  const counts = all
    ? opd.reduce<Record<string, number>>((acc, p) => {
        const st = queueStatus(all, p, s);
        acc[st] = (acc[st] ?? 0) + 1;
        return acc;
      }, {})
    : {};
  const tiles = nurse
    ? []
    : [
        { k: "In queue", v: opd.length },
        { k: "Waiting", v: counts.Waiting ?? 0 },
        { k: "Notes draft", v: counts["Notes draft"] ?? 0, tone: "text-amber-ink" },
        { k: "Approved", v: counts.Approved ?? 0, tone: "text-ok" },
      ];
  const first = s.user?.name.replace(/^(Dr\.|Nurse)\s+/, "").split(" ")[0];

  return (
    <div ref={root}>
      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr] lg:items-end">
        <div data-in>
          <p className="label">
            {fmtDayMonth(new Date())} · {s.user?.unit}
          </p>
          <h1 className="mt-2 text-4xl font-semibold tracking-[-0.035em] md:text-5xl">
            {greeting()}, <span className="display text-accent italic">{first}.</span>
          </h1>
          <p className="mt-2 text-xl text-ink-2">{nurse ? "Ward 3 · vitals due and medicines for today." : "Here is today’s OPD queue. Open a patient by voice or by tapping."}</p>
        </div>
        {!nurse && (
          <div data-in className="grid grid-cols-4 gap-2">
            {tiles.map((t) => (
              <div key={t.k} className="rounded-2xl border border-line bg-surface/70 px-3 py-3">
                <p className={`mono text-3xl font-semibold ${t.tone ?? ""}`}>{t.v}</p>
                <p className="mt-0.5 text-sm text-ink-3">{t.k}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div data-in className="panel relative mt-8 overflow-hidden p-5 md:p-6">
        <span aria-hidden className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-accent/10 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-x-8 gap-y-4">
          <div className="flex min-w-0 flex-1 basis-80 items-start gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-accent text-on-accent shadow-[0_10px_30px_-10px_var(--accent)]">
              <Mic size={22} strokeWidth={2} />
            </span>
            <div className="min-w-0">
              <p className="label">Try saying</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {(nurse ? TRY_NURSE : TRY_DOCTOR).map((t) => (
                  <button key={t} type="button" onClick={() => void handleUtterance({ text: t, method: "touch" })} className="min-h-11 rounded-full border border-line-2 bg-bg-2/60 px-4 text-base font-medium transition-all hover:-translate-y-px hover:border-accent-line hover:text-accent">
                    “{t}”
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line-2 px-3 font-mono text-xs font-semibold text-ink-2" title="Model that structures notes. The grounding and safety layer runs either way.">
              <Cpu size={14} strokeWidth={1.75} className="text-accent" />
              {engineLabel(engine)}
              {engine && !engine.keySet && <span className="text-ink-3">· key not set</span>}
            </span>
            {!s.sttSupported && (
              <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-amber-line px-3 text-sm text-amber-ink">
                <WifiOff size={14} strokeWidth={1.75} />
                Live voice needs Chrome or Edge
              </span>
            )}
            <button type="button" className={btn.secondary} onClick={() => void startDemo()}>
              <Play size={17} strokeWidth={2} />
              {s.settings.demo ? "Restart guided demo" : "Play guided demo"}
            </button>
          </div>
        </div>
      </div>

      <div data-in className="mt-10 mb-4 flex flex-wrap items-end justify-between gap-4">
        <h2 className="text-2xl font-semibold">{nurse ? "Ward 3 patients" : "Today’s patients"}</h2>
        {!nurse && (
          <div className="w-full max-w-sm">
            <label htmlFor="search" className="sr-only">
              Search by name or ID
            </label>
            <div className="field flex items-center gap-2">
              <Search size={18} strokeWidth={1.75} className="text-ink-3" />
              <input id="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name or ID" className="min-h-12 min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-3" autoComplete="off" />
              <kbd className="hidden rounded-md border border-line-2 px-1.5 font-mono text-xs text-ink-3 sm:inline">/ types a command</kbd>
            </div>
          </div>
        )}
      </div>

      <div data-in>{!all ? <p className="shimmer rounded-3xl p-8 text-ink-2">Loading patients…</p> : nurse ? <WardList all={all} /> : <OpdQueue all={all} query={query} />}</div>
    </div>
  );
}
