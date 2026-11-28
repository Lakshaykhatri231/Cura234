"use client";

import { useEffect } from "react";
import { prefersReducedMotion } from "@/lib/motion";
import { formatDate } from "@/lib/text";
import { reviewMedicine } from "@/voice/engine";
import { useSession } from "@/voice/session";
import { NOTE_FIELD_LABELS, NOTE_FIELD_ORDER, type Encounter, type Medicine, type Patient } from "@/types";

function Cell({ label, value, className = "" }: { label: string; value: string; className?: string }) {
  return (
    <div className={`cell ${className}`}>
      <div className="cell-label">{label}</div>
      <div className="font-medium">{value || " "}</div>
    </div>
  );
}

function medicineLine(m: Medicine): string {
  return [m.frequency, m.duration, m.instructions].filter(Boolean).join(", ");
}

/**
 * The note as one sheet, like the printed OPD case paper. Everything Cura
 * wrote from speech is in ballpoint blue, and each line links back to the
 * transcript lines it came from.
 */
export function CasePaper({ patient, enc }: { patient: Patient; enc: Encounter | null }) {
  const set = useSession((s) => s.set);
  const highlight = useSession((s) => s.highlight);
  const focusMedId = useSession((s) => s.focusMedId);
  const structuring = useSession((s) => s.structuring);

  // Bring the medicine Cura is asking about into view.
  useEffect(() => {
    if (focusMedId) document.getElementById(`med-${focusMedId}`)?.scrollIntoView({ block: "center", behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }, [focusMedId]);

  const approved = enc?.status === "approved";
  const reviewing = enc?.status === "review";
  // Lines "ink in" only while Cura is writing them live, not when a finished record is opened.
  const writing = Boolean(enc) && !approved && !reviewing;
  const medicines = (enc?.medicines ?? []).filter((m) => (approved ? m.status === "confirmed" : true));
  const show = (sources: number[]) => set({ highlight: sources });
  const isShown = (sources: number[]) => sources.length > 0 && sources.every((i) => highlight.includes(i)) && highlight.length === sources.length;

  return (
    <article aria-label="Case paper" className="sheet relative px-5 py-5 sm:px-8 sm:py-7">
      <header className="flex flex-wrap items-end justify-between gap-2 border-b-2 border-graphite pb-2">
        <div>
          <h2 className="display text-2xl font-bold">OPD case paper</h2>
          <p className="text-sm text-muted">Cura Demo Clinic, General Medicine</p>
        </div>
        <p className="text-sm text-muted">{structuring ? "Writing…" : enc ? (approved ? "Approved record" : reviewing ? "Draft for review" : "Draft, building as you speak") : "Blank"}</p>
      </header>

      <div className="mt-2 grid grid-cols-2 gap-x-6 sm:grid-cols-4">
        <Cell label="Name" value={patient.name} className="col-span-2" />
        <Cell label="Age / sex" value={`${patient.age} / ${patient.sex}`} />
        <Cell label="Reg. no." value={patient.id} />
        <Cell label="Date" value={formatDate(enc?.date ?? new Date().toISOString())} />
        <Cell label="Doctor" value={enc?.doctor ?? ""} />
        <Cell label="Allergies" value={patient.allergies.join(", ") || "None recorded"} className="col-span-2" />
      </div>

      <dl className="mt-4">
        {NOTE_FIELD_ORDER.map((key) => {
          const items = enc?.note[key] ?? [];
          return (
            <div key={key} className="grid grid-cols-1 gap-x-4 border-b border-rule py-2 sm:grid-cols-[10.5rem_1fr]">
              <dt className="text-sm text-muted">{NOTE_FIELD_LABELS[key]}</dt>
              <dd className="min-h-6">
                {items.map((item, i) => (
                  <button
                    key={`${key}-${i}`}
                    type="button"
                    onClick={() => show(item.sources)}
                    title={`From transcript line ${item.sources.map((s) => s + 1).join(", ")}`}
                    className={`press-tint mr-1 block rounded px-1 text-left text-[1.05rem] font-medium text-ink hover:bg-ink-soft ${isShown(item.sources) ? "bg-ink-soft" : ""} ${writing ? "ink-in" : ""} ${item.changedFrom && writing ? "flash-amber" : ""}`}
                  >
                    {item.text}
                    <sup className="ml-1 text-xs font-normal text-muted">{item.sources.map((s) => s + 1).join(",")}</sup>
                    {item.changedFrom && (
                      <span className="ml-2 text-sm font-normal text-amber">
                        changed from <s>{item.changedFrom}</s>
                      </span>
                    )}
                  </button>
                ))}
              </dd>
            </div>
          );
        })}
      </dl>

      <section aria-label="Prescription" className="mt-5">
        <h3 className="display flex items-baseline gap-2 text-2xl font-bold">
          <span aria-hidden="true" className="text-3xl">
            ℞
          </span>
          Prescription
        </h3>
        {medicines.length === 0 && <p className="mt-1 text-muted">{enc ? "No medicines dictated." : ""}</p>}
        <ol className="mt-1">
          {medicines.map((m, i) => {
            const removed = m.status === "removed";
            const confirmed = m.status === "confirmed";
            const openFlags = m.flags.filter((f) => !f.resolved);
            return (
              <li
                key={m.id}
                id={`med-${m.id}`}
                data-testid={`medicine-${m.name}`}
                className={`grid grid-cols-[1.6rem_1fr_auto] items-start gap-x-2 border-b border-rule py-2.5 transition-[background-color,opacity] duration-300 ease-out ${focusMedId === m.id ? "bg-amber-soft" : ""} ${removed ? "opacity-55" : ""} ${writing ? "ink-in" : ""}`}
              >
                <span className="pt-0.5 text-muted tabular-nums">{i + 1}.</span>
                <div>
                  <button type="button" onClick={() => show(m.sources)} className={`press-tint rounded text-left text-lg font-semibold text-ink ${removed ? "line-through" : ""}`}>
                    {m.name}
                    {m.dose !== undefined && ` ${m.dose}${m.unit ? ` ${m.unit}` : ""}`}
                    <sup className="ml-1 text-xs font-normal text-muted">{m.sources.map((s) => s + 1).join(",")}</sup>
                  </button>
                  {medicineLine(m) && <p className={`text-ink ${removed ? "line-through" : ""}`}>{medicineLine(m)}</p>}
                  {!removed &&
                    !confirmed &&
                    openFlags.map((f) => (
                      <p key={f.kind} className="mt-0.5 text-sm font-medium text-stamp">
                        {f.message}
                      </p>
                    ))}
                  {confirmed && openFlags.filter((f) => f.kind === "allergy" || f.kind === "dose-unusual").map((f) => (
                    <p key={f.kind} className="mt-0.5 text-sm text-stamp">
                      Confirmed despite warning: {f.message}
                    </p>
                  ))}
                </div>
                <div className="text-right text-sm">
                  {removed ? (
                    <span className="text-muted">Not saved</span>
                  ) : confirmed ? (
                    <span className={`font-semibold text-register ${reviewing ? "settle-in" : ""}`}>Confirmed</span>
                  ) : (
                    <>
                      <span className="block font-semibold text-amber">Not confirmed</span>
                      {reviewing && (
                        <button type="button" onClick={() => void reviewMedicine(m.id)} className="no-print mt-1 rounded border border-graphite px-2.5 py-1.5 font-medium">
                          Read back
                        </button>
                      )}
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {enc && (enc.notHeard?.length ?? 0) > 0 && !approved && (
        <p className="mt-3 text-sm text-muted">Left out, no supporting line in the transcript: {enc.notHeard!.join("; ")}.</p>
      )}

      {enc && (
        <footer className="mt-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 text-sm text-muted">
          <p className="max-w-[44ch]">
            Draft written by {enc.model === "simulated" || !enc.model ? "Cura's simulated model" : enc.model} from what was said. Cura does not diagnose or prescribe. The doctor
            reviews and approves.
          </p>
          <div className="ml-auto text-right">
            {approved && enc.approvedAt && (
              <div
                aria-label={`Approved on ${formatDate(enc.approvedAt)}`}
                className="mb-3 inline-block animate-stamp rounded-md border-4 border-double border-register px-4 py-1.5 text-center text-register"
              >
                <div className="display text-3xl font-extrabold tracking-wide">APPROVED</div>
                <div className="text-xs font-semibold">{formatDate(enc.approvedAt)}</div>
              </div>
            )}
            <div className="min-w-44 border-t border-graphite pt-1 text-graphite">{enc.doctor}</div>
          </div>
        </footer>
      )}
    </article>
  );
}
