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
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr] lg:items-end">
        <div data-in>
          <p className="label">
            {fmtDayMonth(new Date())} · {s.user?.unit}
          </p>
          <h1 className="mt-1.5 text-3xl font-semibold tracking-[-0.035em] md:text-4xl">
            {greeting()}, <span className="display text-accent italic">{first}.</span>
          </h1>
        </div>
        {!nurse && (
          <div data-in className="grid grid-cols-4 gap-2">
            {tiles.map((t) => (
              <div key={t.k} className="border-l border-line pl-3">
                <p className={`mono text-2xl font-semibold ${t.tone ?? ""}`}>{t.v}</p>
                <p className="text-xs text-ink-3">{t.k}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div data-in className="panel mt-6 px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="flex min-w-0 flex-1 basis-80 items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
              <Mic size={15} strokeWidth={2} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap gap-1.5">
                {(nurse ? TRY_NURSE : TRY_DOCTOR).map((t) => (
                  <button key={t} type="button" onClick={() => void handleUtterance({ text: t, method: "touch" })} className="min-h-8 rounded-full border border-line-2 bg-surface px-3 text-sm transition-all hover:-translate-y-px hover:border-accent-line hover:text-accent">
                    “{t}”
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[0.68rem] text-ink-3" title="Model that structures notes. The grounding and safety layer runs either way.">
              <Cpu size={12} strokeWidth={1.75} className="text-accent" />
              {engineLabel(engine)}
            </span>
            {!s.sttSupported && (
              <span className="inline-flex items-center gap-1.5 text-xs text-amber-ink">
                <WifiOff size={12} strokeWidth={1.75} />
                Use Chrome or Edge
              </span>
            )}
            <button type="button" className={btn.secondary} onClick={() => void startDemo()}>
              <Play size={14} strokeWidth={2.25} />
              {s.settings.demo ? "Restart demo" : "Play demo"}
            </button>
          </div>
        </div>
      </div>

      <div data-in className="mt-8 mb-3 flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-lg font-semibold">{nurse ? "Ward 3 patients" : "Today’s patients"}</h2>
        {!nurse && (
          <div className="w-full max-w-xs">
            <label htmlFor="search" className="sr-only">
              Search by name or ID
            </label>
            <div className="field flex !min-h-9 items-center gap-2">
              <Search size={15} strokeWidth={1.75} className="text-ink-3" />
              <input id="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name or ID" className="min-h-9 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-ink-3" autoComplete="off" />
            </div>
          </div>
        )}
      </div>

      <div data-in>{!all ? <p className="shimmer rounded-3xl p-8 text-ink-2">Loading patients…</p> : nurse ? <WardList all={all} /> : <OpdQueue all={all} query={query} />}</div>
    </div>
  );
}
