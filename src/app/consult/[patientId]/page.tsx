"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CasePaper } from "@/components/CasePaper";
import { PatientBrief } from "@/components/PatientBrief";
import { SwipePanels } from "@/components/SwipePanels";
import { TranscriptTape } from "@/components/TranscriptTape";
import { ensureSeeded } from "@/lib/db/dexie";
import { endConsultation, loadPatient, startConsultation } from "@/voice/engine";
import { useSession } from "@/voice/session";

/** Live consultation: the transcript on the left, the case paper filling in on the right. */
export default function ConsultPage() {
  const { patientId } = useParams<{ patientId: string }>();
  const patient = useSession((s) => s.patient);
  const enc = useSession((s) => s.enc);
  const consulting = useSession((s) => s.consulting);
  const role = useSession((s) => s.role);
  const [missing, setMissing] = useState(false);
  const [tab, setTab] = useState<"paper" | "transcript">("transcript");
  const tabThumb = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    void ensureSeeded().then(() => loadPatient(patientId)).then((ok) => setMissing(!ok));
  }, [patientId]);

  if (missing) {
    return (
      <p>
        No patient with reg. no. {patientId}, or another consultation is still running. <Link href="/" className="text-ink underline">Back to today&rsquo;s list</Link>
      </p>
    );
  }
  if (!patient || patient.id !== patientId) return <p className="text-muted">Opening the patient.</p>;

  const mine = enc?.patientId === patient.id ? enc : null;
  const started = Boolean(mine);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="display text-4xl font-bold">{patient.name}</h1>
          <p className="text-muted">
            {patient.age} years, {patient.sex === "M" ? "male" : "female"}, reg. no. {patient.id}
            {patient.todayReason ? `. Here for: ${patient.todayReason}` : ""}
          </p>
        </div>
        <div className="no-print flex gap-2">
          {!started && role === "doctor" && (
            <button type="button" onClick={() => void startConsultation()} className="rounded bg-ink px-5 py-3 font-semibold text-white">
              Start consultation
            </button>
          )}
          {consulting && (
            <button type="button" onClick={() => void endConsultation()} className="rounded bg-graphite px-5 py-3 font-semibold text-white">
              End consultation
            </button>
          )}
          {mine && !consulting && (
            <Link href={`/review/${mine.id}`} className="rounded bg-ink px-5 py-3 font-semibold text-white">
              Review prescription
            </Link>
          )}
        </div>
      </div>

      {/* Phones show one panel at a time and swipe between them; wider screens show both. */}
      <div role="tablist" aria-label="Panel" className="no-print relative mt-4 flex overflow-hidden rounded border border-rule bg-sheet lg:hidden">
        {/* Tracks the swipe 1:1, so the tab bar always shows where the panels are. */}
        <span ref={tabThumb} aria-hidden="true" className="thumb w-1/2 bg-graphite" />
        {(["transcript", "paper"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            type="button"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`relative flex-1 px-3 py-2.5 font-medium ${tab === t ? "text-white" : ""}`}
          >
            {t === "transcript" ? (started ? "Transcript" : "Records") : "Case paper"}
          </button>
        ))}
      </div>

      <SwipePanels
        index={tab === "transcript" ? 0 : 1}
        onIndexChange={(i) => setTab(i === 0 ? "transcript" : "paper")}
        onProgress={(p) => {
          if (tabThumb.current) tabThumb.current.style.transform = `translateX(${p * 100}%)`;
        }}
      >
        <div>
          {started ? <TranscriptTape lines={mine!.transcript} live={consulting} readOnly={mine!.status === "approved"} /> : <PatientBrief patient={patient} />}
          {started && (mine!.changes?.length ?? 0) > 0 && (
            <div className="mt-3 border border-rule bg-paper px-4 py-2 text-sm">
              <h3 className="font-semibold">Facts changed during the consultation</h3>
              <ul>
                {mine!.changes!.map((c, i) => (
                  <li key={i} className="text-muted">
                    <s>{c.oldValue}</s> became <span className="font-medium text-amber">{c.newValue}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <div>
          <CasePaper patient={patient} enc={mine} />
        </div>
      </SwipePanels>
    </div>
  );
}
