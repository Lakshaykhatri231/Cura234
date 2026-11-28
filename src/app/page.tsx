"use client";
// Patient dashboard: today's OPD queue for the doctor, the ward list for the nurse.
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { useSession } from "@/voice/session";
import { login } from "@/voice/engine";
import { demoReset } from "@/voice/demo";
import { OpdQueue, WardList, useAllData } from "@/components/PatientLists";
import { fmtDayMonth } from "@/lib/text";
import { btn } from "@/components/ui";

export default function Dashboard() {
  const s = useSession();
  const all = useAllData();
  const [query, setQuery] = useState("");
  const [keySet, setKeySet] = useState<boolean | null>(null);
  useEffect(() => {
    fetch("/api/status").then((r) => r.json()).then((d: { keySet: boolean }) => setKeySet(d.keySet)).catch(() => setKeySet(null));
  }, []);
  const nurse = s.user?.role === "nurse";

  async function startDemo() {
    s.setSettings({ demo: true });
    demoReset();
    if (s.user?.role !== "doctor") await login("doctor");
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label">{fmtDayMonth(new Date())} · {s.user?.unit}</p>
          <h1 className="text-3xl font-semibold">{nurse ? "Ward 3 patients" : "Today’s patients"}</h1>
        </div>
        {!nurse && (
          <div className="w-full max-w-sm">
            <label htmlFor="search" className="label mb-1 block">
              Search by name or ID
            </label>
            <div className="flex items-center gap-2 rounded-md border border-line bg-surface px-3 focus-within:border-accent">
              <Search size={20} strokeWidth={1.75} className="text-ink-2" />
              <input id="search" value={query} onChange={(e) => setQuery(e.target.value)} className="min-h-12 min-w-0 flex-1 bg-transparent outline-none" autoComplete="off" />
            </div>
          </div>
        )}
      </div>

      {!all ? <p className="text-ink-2">Loading patients…</p> : nurse ? <WardList all={all} /> : <OpdQueue all={all} query={query} />}

      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line pt-4 text-base text-ink-2">
        <p className="max-w-xl">
          Say <span className="font-semibold text-ink">“Hey Cura, open Ramesh Sharma”</span>, or tap a name. No microphone? Demo mode plays the scripted consultation through the same pipeline.
        </p>
        <button type="button" className={btn.secondary} onClick={() => void startDemo()}>
          {s.settings.demo ? "Restart guided demo" : "Play guided demo"}
        </button>
        {keySet === false && <p>Notes model: simulated rule parser · LLM key not set</p>}
        {!s.sttSupported && <p>Live voice is not supported in this browser. Use Chrome or Edge, or Demo mode.</p>}
      </div>
    </div>
  );
}
