"use client";
// Live consultation: transcript on the left, the draft note building on the right.
// The pipeline strip says where we are; after "End consultation" the full pipeline shows
// each stage with real numbers from this consultation.
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowRight, Check, MessagesSquare, Pause, Play, ScanText, Square, Stethoscope } from "lucide-react";
import { db } from "@/lib/db/dexie";
import { useSession } from "@/voice/session";
import { handleUtterance, restoreConsult } from "@/voice/engine";
import { TranscriptTape } from "@/components/TranscriptTape";
import { NotePane } from "@/components/NotePane";
import { Pipeline, PipelineStrip, engineLabel, pipelineFrom, useEngine } from "@/components/Pipeline";
import { Avatar, btn } from "@/components/ui";
import { sexWord } from "@/lib/text";

function Timer({ from, running }: { from: number | null; running: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);
  const sec = from ? Math.max(0, Math.floor((now - from) / 1000)) : 0;
  return (
    <span className="mono text-4xl font-semibold tracking-tight tabular-nums" aria-label={`${Math.floor(sec / 60)} minutes ${sec % 60} seconds`}>
      {String(Math.floor(sec / 60)).padStart(2, "0")}
      <span className="text-ink-3">:</span>
      {String(sec % 60).padStart(2, "0")}
    </span>
  );
}

/** X-ray preference survives reloads; it is a view setting, not clinical data. */
function useXray(): [boolean, (v: boolean) => void] {
  // The shell renders screens only after hydration, so localStorage is available here.
  const [on, setOn] = useState(() => typeof window !== "undefined" && localStorage.getItem("cura-xray") === "1");
  return [on, (v) => (localStorage.setItem("cura-xray", v ? "1" : "0"), setOn(v))];
}

export default function Consult() {
  const { patientId } = useParams<{ patientId: string }>();
  const s = useSession();
  const engine = useEngine();
  const [highlight, setHighlight] = useState<string | null>(null);
  const [tab, setTab] = useState<"transcript" | "draft">("transcript");
  const [xray, setXray] = useXray();
  const patient = useLiveQuery(() => db.patients.get(patientId), [patientId]);
  const enc = useLiveQuery(() => (s.encounterId ? db.encounters.get(s.encounterId) : undefined), [s.encounterId]);

  // After a reload the autosaved transcript comes back, paused.
  useEffect(() => {
    if (enc && enc.patientId === patientId) restoreConsult(enc);
  }, [enc, patientId]);

  const active = s.mode === "consulting" || s.mode === "paused";
  const processing = s.mode === "processing";
  const done = !active && !processing && !!enc?.note;
  const lines = s.lines.length ? s.lines : (enc?.lines ?? []);
  const note = s.draft ?? enc?.note ?? null;
  const fields = note ? note.symptoms.length + note.examination.length + note.vitals.length + note.diagnosisAsStated.length + note.medications.length + note.investigations.length + (note.followUp ? 1 : 0) : 0;
  const say = (text: string) => void handleUtterance({ text, method: "touch" });
  const pipe = pipelineFrom({ mode: s.mode, procStep: s.procStep, lines, note: processing ? null : note, enc: processing ? null : enc, pending: s.pending });

  if (!active && !processing && !lines.length) {
    return (
      <div className="panel mx-auto mt-6 max-w-2xl p-8 text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-accent-soft text-accent">
          <Stethoscope size={26} strokeWidth={1.75} />
        </span>
        <h1 className="mt-4 text-3xl font-semibold">{patient?.name ?? "Consultation"}</h1>
        <p className="mt-2 text-ink-2">No consultation is running for this patient. Say “Start consultation”, or tap below.</p>
        <button type="button" className={`${btn.primary} mt-6`} onClick={() => say("Start consultation")}>
          Start consultation
        </button>
      </div>
    );
  }

  return (
    <div className={`flex flex-col gap-4 ${active ? "h-[calc(100dvh-24rem)] min-h-[30rem]" : ""}`}>
      <div className="panel flex flex-wrap items-center gap-x-6 gap-y-3 p-4 md:px-5">
        <div className="flex min-w-0 items-center gap-3">
          {patient && <Avatar name={patient.name} size={48} />}
          <div className="min-w-0">
            <p className="label">Consultation</p>
            <h1 className="truncate text-2xl font-semibold">{patient?.name}</h1>
            {patient && (
              <p className="mono text-sm text-ink-3">
                {patient.age} {sexWord(patient.sex)} · {patient.id}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-4">
          <Timer from={s.startedAt} running={s.mode === "consulting"} />
          {s.mode === "consulting" && (
            <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-semibold ${s.sideMode ? "border-line-2 text-ink-2" : "border-danger/50 bg-danger-soft text-danger"}`}>
              <span className="live-dot size-2 rounded-full bg-danger" aria-hidden />
              {s.sideMode ? "Side conversation · not in notes" : "Recording"}
            </span>
          )}
          {s.mode === "paused" && <span className="rounded-full border border-line-2 px-3 py-1 text-sm font-semibold text-ink-2">Paused · say “Resume”</span>}
          {done && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-ok/40 bg-ok-soft px-3 py-1 text-sm font-semibold text-ok">
              <Check size={15} strokeWidth={2.5} /> Notes ready
            </span>
          )}
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          {active && (
            <>
              <button type="button" className={btn.secondary} onClick={() => say(s.mode === "paused" ? "Resume" : "Cura, pause")}>
                {s.mode === "paused" ? <Play size={17} strokeWidth={1.75} /> : <Pause size={17} strokeWidth={1.75} />}
                {s.mode === "paused" ? "Resume" : "Pause"}
              </button>
              <button type="button" className={btn.secondary} aria-pressed={s.sideMode} onClick={() => say(s.sideMode ? "Cura, back to patient" : "Cura, side conversation")}>
                <MessagesSquare size={17} strokeWidth={1.75} />
                {s.sideMode ? "Back to patient" : "Side conversation"}
              </button>
              <button type="button" className={btn.primary} onClick={() => say("End consultation")}>
                <Square size={15} strokeWidth={2} />
                End consultation
              </button>
            </>
          )}
          {done && enc && (
            <Link href={`/review/${enc.id}`} className={btn.primary}>
              Review notes and prescription
              <ArrowRight size={18} strokeWidth={2} />
            </Link>
          )}
        </div>
        <PipelineStrip state={pipe.state} className="basis-full border-t border-line pt-3" />
      </div>

      {(processing || done) && (
        <section className="panel rise p-5 md:p-6" aria-live="polite" aria-label="Pipeline">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl font-semibold">{processing ? "Structuring the note…" : "How this note was made"}</h2>
            <p className="font-mono text-xs text-ink-3">engine · {engineLabel(engine, processing ? undefined : enc?.engine)}</p>
          </div>
          <Pipeline state={pipe.state} stats={pipe.stats} engine={engineLabel(engine, processing ? undefined : enc?.engine)} />
        </section>
      )}

      <div className="flex gap-2 lg:hidden" role="tablist" aria-label="Consultation panes">
        {(["transcript", "draft"] as const).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`min-h-12 flex-1 rounded-full border px-3 font-medium ${tab === t ? "border-accent-line bg-accent-soft text-accent" : "border-line-2 text-ink-2"}`}>
            {t === "transcript" ? "Transcript" : `Draft · ${fields} fields${s.changes.length ? ` · ${s.changes.length} changed` : ""}`}
          </button>
        ))}
      </div>

      <div className={`grid gap-4 lg:grid-cols-[58fr_42fr] ${active ? "min-h-0 flex-1" : ""}`}>
        <section className={`panel flex min-h-0 flex-col p-3 md:p-4 ${tab === "transcript" ? "" : "hidden lg:flex"} ${active ? "" : "max-h-[70vh]"}`} aria-label="Transcript">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-2">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              Transcript
              <span className="font-mono text-xs font-normal text-ink-3">{lines.length} lines</span>
            </h2>
            <button
              type="button"
              aria-pressed={xray}
              onClick={() => setXray(!xray)}
              title="Show what Cura understood: drugs, doses, frequencies, medical terms, confidence"
              className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-3.5 text-sm font-semibold transition-colors ${xray ? "border-accent bg-accent text-on-accent" : "border-line-2 text-ink-2 hover:border-accent-line hover:text-accent"}`}
            >
              <ScanText size={16} strokeWidth={2} />
              X-ray {xray ? "on" : "off"}
            </button>
          </div>
          {xray && (
            <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 px-2 font-mono text-[0.65rem] font-semibold tracking-wider uppercase">
              <span className="text-accent">■ drug · generic</span>
              <span className="text-saffron">■ dose · frequency</span>
              <span className="text-ok">■ medical term</span>
              <span className="text-amber-ink">■ low confidence</span>
            </div>
          )}
          <div className="min-h-0 flex-1">
            <TranscriptTape lines={lines} interim={active ? s.interim : ""} threshold={s.settings.threshold} showIds={s.settings.showLineIds} showRaw={s.settings.showRaw} highlight={highlight} live={active} dim={s.mode === "paused"} xray={xray} />
          </div>
        </section>
        <section className={`panel min-h-0 overflow-y-auto p-4 md:p-5 ${tab === "draft" ? "" : "hidden lg:block"} ${active ? "" : "max-h-[70vh]"}`} aria-label="Draft note">
          <h2 className="mb-2 flex flex-wrap items-baseline justify-between gap-2 text-lg font-semibold">
            {done ? "Note" : "Draft note"}
            <span className="font-mono text-xs font-normal text-ink-3">only what was said · {fields} fields</span>
          </h2>
          {processing ? (
            <div className="space-y-3 py-2" aria-hidden>
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="shimmer h-14 rounded-2xl border border-line" />
              ))}
            </div>
          ) : (
            <NotePane
              note={note}
              live={active}
              onSource={(id) => {
                setHighlight(id);
                setTab("transcript");
              }}
            />
          )}
          {s.changes.length > 0 && !processing && (
            <div className="mt-2 rounded-2xl border border-amber-line p-3 text-base">
              <h3 className="label !text-amber-ink">Changed during the consultation</h3>
              <ul className="mt-1 space-y-0.5">
                {s.changes.map((c) => (
                  <li key={`${c.field}-${c.at}`} className="mono text-sm">
                    {c.field}: <span className="text-ink-3 line-through">{c.old}</span> → <span className="font-semibold">{c.new}</span> <span className="text-ink-3">({c.source})</span>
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
