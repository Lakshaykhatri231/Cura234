"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { CasePaper } from "@/components/CasePaper";
import { TranscriptTape } from "@/components/TranscriptTape";
import { ensureSeeded } from "@/lib/db/dexie";
import { approve, handleUtterance, loadEncounter, reviewNext } from "@/voice/engine";
import { useSession } from "@/voice/session";

/** Prescription review: each medicine is read back and confirmed, then the record is approved. */
export default function ReviewPage() {
  const { encounterId } = useParams<{ encounterId: string }>();
  const enc = useSession((s) => s.enc);
  const patient = useSession((s) => s.patient);
  const role = useSession((s) => s.role);
  const pending = useSession((s) => s.pending);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    void ensureSeeded().then(() => loadEncounter(encounterId)).then((ok) => setMissing(!ok));
  }, [encounterId]);

  if (missing) {
    return (
      <p>
        This record was not found. <Link href="/" className="text-ink underline">Back to today&rsquo;s list</Link>
      </p>
    );
  }
  if (!enc || enc.id !== encounterId || !patient) return <p className="text-muted">Opening the record.</p>;

  const approved = enc.status === "approved";
  const drafts = enc.medicines.filter((m) => m.status === "draft").length;
  const confirmed = enc.medicines.filter((m) => m.status === "confirmed").length;

  return (
    <div>
      <div className="no-print flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="display text-4xl font-bold">{approved ? "Approved record" : "Review and approve"}</h1>
          <p className="text-muted">
            {patient.name}, {patient.age}, reg. no. {patient.id}.{" "}
            {approved
              ? "This record is read-only."
              : `${confirmed} confirmed, ${drafts} not confirmed. Only confirmed medicines are saved.`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!approved && drafts > 0 && !pending && (
            <button type="button" onClick={() => void reviewNext()} className="rounded border border-graphite px-4 py-3 font-semibold">
              Read back medicines
            </button>
          )}
          {!approved && role === "doctor" && (
            <button type="button" onClick={() => void approve("tap")} className="rounded bg-register px-5 py-3 font-semibold text-white">
              Approve record
            </button>
          )}
          <button type="button" onClick={() => window.print()} className="rounded border border-graphite px-4 py-3 font-semibold">
            Print prescription
          </button>
          {approved && (
            <button type="button" onClick={() => void handleUtterance("next patient", 1, "typed")} className="rounded bg-ink px-5 py-3 font-semibold text-white">
              Next patient
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 grid items-start gap-5 lg:grid-cols-[3fr_2fr]">
        <CasePaper patient={patient} enc={enc} />
        <div className="no-print">
          <TranscriptTape lines={enc.transcript} live={false} readOnly />
          <p className="mt-2 text-sm text-muted">Tap any line on the case paper to see where it was said.</p>
        </div>
      </div>
    </div>
  );
}
