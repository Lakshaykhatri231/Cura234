"use client";
// Live consultation: transcript on the left, the draft note building on the right.
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { Check, Pause, Play, Square } from "lucide-react";
import { db } from "@/lib/db/dexie";
import { useSession } from "@/voice/session";
import { handleUtterance, restoreConsult } from "@/voice/engine";
import { TranscriptTape } from "@/components/TranscriptTape";
import { NotePane } from "@/components/NotePane";
import { btn } from "@/components/ui";

const STEPS = ["Cleaning transcript", "Extracting fields", "Checking medicines"];

function Timer({ from, running }: { from: number | null; running: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);
  const sec = from ? Math.max(0, Math.floor((now - from) / 1000)) : 0;
  return <span className="mono text-xl font-semibold">{String(Math.floor(sec / 60)).padStart(2, "0")}:{String(sec % 60).padStart(2, "0")}</span>;
}

export default function Consult() {
  const { patientId } = useParams<{ patientId: string }>();
  const s = useSession();
  const [highlight, setHighlight] = useState<string | null>(null);
  const [tab, setTab] = useState<"transcript" | "draft">("transcript");
  const patient = useLiveQuery(() => db.patients.get(patientId), [patientId]);
  const enc = useLiveQuery(() => (s.encounterId ? db.encounters.get(s.encounterId) : undefined), [s.encounterId]);

  // After a reload the autosaved transcript comes back, paused.
  useEffect(() => {
    if (enc && enc.patientId === patientId) restoreConsult(enc);
  }, [enc, patientId]);

  const active = s.mode === "consulting" || s.mode === "paused";
  const done = !active && s.mode !== "processing" && !!enc?.note;
  const lines = s.lines.length ? s.lines : (enc?.lines ?? []);
  const note = s.draft ?? enc?.note ?? null;
  const fields = note ? note.symptoms.length + note.examination.length + note.vitals.length + note.diagnosisAsStated.length + note.medications.length + note.investigations.length + (note.followUp ? 1 : 0) : 0;
  const say = (text: string) => void handleUtterance({ text, method: "touch" });

  if (!active && s.mode !== "processing" && !lines.length) {
    return (
      <div>
        <h1 className="text-3xl font-semibold">{patient?.name ?? "Consultation"}</h1>
        <p className="mt-2 text-ink-2">No consultation is running for this patient.</p>
        <button type="button" className={`${btn.primary} mt-4`} onClick={() => say("Start consultation")}>
          Start consultation
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-21rem)] min-h-[26rem] flex-col">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line pb-3">
        <h1 className="text-2xl font-semibold">Consultation · {patient?.name}</h1>
        <Timer from={s.startedAt} running={s.mode === "consulting"} />
        {s.mode === "consulting" && (
          <span className="flex items-center gap-2 font-medium">
            <span className="size-3 rounded-full bg-danger" aria-hidden />
            Recording{s.sideMode ? " · side conversation, not in notes" : ""}
          </span>
        )}
        {s.mode === "paused" && <span className="font-medium text-ink-2">Paused: say “Resume”</span>}
        {done && (
          <span className="flex items-center gap-1.5 font-medium text-ok">
            <Check size={18} strokeWidth={2.25} /> Notes ready
          </span>
        )}
        <div className="ml-auto flex flex-wrap gap-2">
          {active && (
            <>
              <button type="button" className={btn.secondary} onClick={() => say(s.mode === "paused" ? "Resume" : "Cura, pause")}>
                {s.mode === "paused" ? <Play size={18} strokeWidth={1.75} /> : <Pause size={18} strokeWidth={1.75} />}
                {s.mode === "paused" ? "Resume" : "Pause"}
              </button>
              <button type="button" className={btn.secondary} aria-pressed={s.sideMode} onClick={() => say(s.sideMode ? "Cura, back to patient" : "Cura, side conversation")}>
                {s.sideMode ? "Back to patient" : "Side conversation"}
              </button>
              <button type="button" className={btn.primary} onClick={() => say("End consultation")}>
                <Square size={16} strokeWidth={1.75} />
                End consultation
              </button>
            </>
          )}
          {done && enc && (
            <Link href={`/review/${enc.id}`} className={btn.primary}>
              Review notes and prescription
            </Link>
          )}
        </div>
      </div>

      <div className="flex gap-2 py-2 lg:hidden" role="tablist" aria-label="Consultation panes">
        {(["transcript", "draft"] as const).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`min-h-12 flex-1 rounded-md border px-3 font-medium ${tab === t ? "border-accent bg-accent-soft text-accent" : "border-line text-ink-2"}`}>
            {t === "transcript" ? "Transcript" : `Draft · ${fields} fields${s.changes.length ? ` · ${s.changes.length} changed` : ""}`}
          </button>
        ))}
      </div>

      <div className="grid min-h-0 flex-1 gap-x-8 pt-3 lg:grid-cols-[58fr_42fr]">
        <section className={`min-h-0 ${tab === "transcript" ? "" : "hidden lg:block"}`} aria-label="Transcript">
          <TranscriptTape lines={lines} interim={active ? s.interim : ""} threshold={s.settings.threshold} showIds={s.settings.showLineIds} showRaw={s.settings.showRaw} highlight={highlight} live={active} dim={s.mode === "paused"} />
        </section>
        <section className={`min-h-0 overflow-y-auto lg:border-l lg:border-line lg:pl-8 ${tab === "draft" ? "" : "hidden lg:block"}`} aria-label="Draft note">
          <h2 className="mb-2 flex items-baseline justify-between text-xl font-semibold">
            {done ? "Note" : "Draft note"}
            <span className="text-base font-normal text-ink-2">only what was said</span>
          </h2>
          {s.mode === "processing" ? (
            <ol className="border-t border-line py-3 text-xl" aria-live="polite">
              {STEPS.map((step, i) => (
                <li key={step} className={`flex items-center gap-3 py-1 ${i > s.procStep ? "text-ink-2" : ""}`}>
                  <span className="flex size-6 items-center justify-center">{i < s.procStep ? <Check size={20} strokeWidth={2.25} className="text-ok" /> : <span className="mono text-base">{i + 1}</span>}</span>
                  {step}
                  {i === s.procStep && <span className="text-base text-ink-2">in progress</span>}
                </li>
              ))}
            </ol>
          ) : (
            <NotePane note={note} live={active} onSource={(id) => { setHighlight(id); setTab("transcript"); }} />
          )}
          {s.changes.length > 0 && s.mode !== "processing" && (
            <div className="border-t border-line py-2.5 text-base">
              <h3 className="label">Change log</h3>
              <ul>
                {s.changes.map((c) => (
                  <li key={`${c.field}-${c.at}`} className="mono">
                    {c.field}: {c.old} → {c.new} <span className="text-ink-2">({c.source})</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
