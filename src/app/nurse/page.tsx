"use client";
// Nurse observations: the last vitals set large enough to read from the bedside, new
// readings arriving by voice into a staging row, doses given, and observation notes.
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { AlertTriangle, Check } from "lucide-react";
import type { VitalKind } from "@/types";
import { db } from "@/lib/db/dexie";
import { useSession } from "@/voice/session";
import { handleUtterance } from "@/voice/engine";
import { WardList, dueText, useAllData } from "@/components/PatientLists";
import { formatReading, rangeFlag } from "@/lib/vitals/parse";
import { fmtDateTime, fmtTime, sexWord } from "@/lib/text";
import { btn } from "@/components/ui";

const ORDER: VitalKind[] = ["BP", "Temp", "Pulse", "SpO2", "RR", "RBS", "Pain"];
const FIELDS: { key: string; label: string; say: (v: string) => string; hint: string }[] = [
  { key: "bp", label: "BP", say: (v) => `BP ${v.replace("/", " over ")}`, hint: "130/85" },
  { key: "temp", label: "Temperature", say: (v) => `temperature ${v}`, hint: "99" },
  { key: "pulse", label: "Pulse", say: (v) => `pulse ${v}`, hint: "82" },
  { key: "spo2", label: "SpO2", say: (v) => `SpO2 ${v}`, hint: "97" },
  { key: "rr", label: "RR", say: (v) => `RR ${v}`, hint: "18" },
];

export default function Nurse() {
  const s = useSession();
  const all = useAllData();
  const patient = useLiveQuery(() => (s.patientId ? db.patients.get(s.patientId) : undefined), [s.patientId]);
  const vitals = useLiveQuery(() => (s.patientId ? db.vitals.where("patientId").equals(s.patientId).toArray() : []), [s.patientId]);
  const observations = useLiveQuery(() => (s.patientId ? db.observations.where("patientId").equals(s.patientId).toArray() : []), [s.patientId]);
  const [form, setForm] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const say = (text: string) => void handleUtterance({ text, method: "touch" });

  if (!s.patientId || !patient) {
    return (
      <div>
        <h1 className="mb-4 text-3xl font-semibold">Ward 3 patients</h1>
        {all ? <WardList all={all} /> : <p className="text-ink-2">Loading ward…</p>}
      </div>
    );
  }

  const sets = [...(vitals ?? [])].sort((a, b) => b.at.localeCompare(a.at));
  const last = sets[0];
  const latest = (kind: VitalKind) => sets.map((v) => ({ rec: v, r: v.readings.find((x) => x.kind === kind) })).find((x) => x.r);
  const staged = s.pending?.kind === "vitals" && s.pending.patientId === patient.id ? s.pending : null;
  const waiting = s.tray.filter((t) => t.kind === "vitals" && t.patientId === patient.id);
  const due = dueText(last, now);
  const today = new Date().toDateString();
  const given = (observations ?? []).filter((o) => o.kind === "med_given" && new Date(o.at).toDateString() === today);
  const notes = (observations ?? []).filter((o) => o.kind === "observation").sort((a, b) => b.at.localeCompare(a.at));

  function submitVitals() {
    const parts = FIELDS.filter((f) => form[f.key]?.trim()).map((f) => f.say(form[f.key].trim()));
    if (!parts.length) return;
    setForm({});
    say(`Record ${parts.join(", ")}`);
  }

  return (
    <div className="grid gap-x-10 gap-y-8 xl:grid-cols-[1.3fr_1fr]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold">
              {patient.bed ? `Bed ${patient.bed} · ` : ""}
              {patient.name}
            </h1>
            <p className="mono text-ink-2">
              {patient.age} {sexWord(patient.sex)} · {patient.id}
              {patient.ward ? ` · ${patient.ward}` : ""}
            </p>
          </div>
          <p className={`flex items-center gap-1.5 font-semibold ${due.overdue ? "text-danger" : ""}`}>
            {due.overdue && <AlertTriangle size={18} strokeWidth={1.75} />}
            Vitals: {due.text}
          </p>
        </div>

        <section className="mt-4" aria-label="Last recorded vitals">
          <h2 className="label mb-1">Last recorded{last ? ` · ${fmtDateTime(last.at)} · ${last.by}` : ""}</h2>
          <dl className="grid grid-cols-2 gap-x-6 border-y border-line sm:grid-cols-4">
            {ORDER.map((kind) => {
              const x = latest(kind);
              const flag = x?.r ? rangeFlag(x.r) : undefined;
              return (
                <div key={kind} className="border-b border-line py-2 last:border-b-0 sm:[&:nth-last-child(-n+3)]:border-b-0">
                  <dt className="label">{kind}</dt>
                  <dd className="mono text-3xl font-semibold whitespace-nowrap">
                    {x?.r ? x.r.value : "—"}
                    {x?.r && <span className="ml-1 text-base font-normal text-ink-2">{x.r.unit}</span>}
                  </dd>
                  {flag ? (
                    <dd className="flex items-center gap-1 text-sm font-semibold text-danger">
                      <AlertTriangle size={14} strokeWidth={1.75} />
                      {flag.split(" · ")[1]}
                    </dd>
                  ) : x && x.rec !== last ? (
                    <dd className="mono text-sm text-ink-2">{fmtTime(x.rec.at)}</dd>
                  ) : null}
                </div>
              );
            })}
          </dl>
        </section>

        {(staged || waiting.length > 0) && (
          <section className="rise mt-4 border border-amber-ink bg-amber-bg p-3" aria-live="polite">
            <h2 className="label !text-amber-ink">{staged ? "Heard · not saved until you confirm" : "Awaiting confirmation · not saved"}</h2>
            {[...(staged ? [staged] : []), ...waiting].map((p) => (
              <p key={p.id} className="mono mt-1 flex flex-wrap items-center gap-x-6 text-2xl font-semibold">
                {p.readings!.map((r) => (
                  <span key={r.kind}>
                    <span className="label mr-1">{r.kind}</span>
                    {formatReading(r)}
                  </span>
                ))}
              </p>
            ))}
            {!staged && (
              <button type="button" className={`${btn.primary} mt-2`} onClick={() => say("What's pending?")}>
                Read back again
              </button>
            )}
          </section>
        )}

        <section className="mt-6">
          <h2 className="text-xl font-semibold">Record vitals</h2>
          <p className="text-base text-ink-2">Say “Record BP 130 over 85, temperature 99, pulse 82”. Or enter them here; Cura reads them back either way.</p>
          <form
            className="mt-2 flex flex-wrap items-end gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              submitVitals();
            }}
          >
            {FIELDS.map((f) => (
              <div key={f.key} className="w-28">
                <label htmlFor={`v-${f.key}`} className="label mb-1 block">
                  {f.label}
                </label>
                <input id={`v-${f.key}`} inputMode="decimal" value={form[f.key] ?? ""} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} placeholder={f.hint} className="mono min-h-12 w-full rounded-md border border-line bg-surface px-2 text-xl placeholder:text-interim" />
              </div>
            ))}
            <button type="submit" className={btn.secondary}>
              Read back vitals
            </button>
          </form>
        </section>

        <section className="mt-6">
          <h2 className="mb-1 text-xl font-semibold">Earlier sets</h2>
          <div className="overflow-x-auto">
            <table className="mono w-full min-w-[560px] text-base">
              <thead>
                <tr className="border-b border-ink text-left">
                  <th className="label py-1 pr-3">Time</th>
                  {ORDER.slice(0, 5).map((k) => (
                    <th key={k} className="label py-1 pr-3">{k}</th>
                  ))}
                  <th className="label py-1">By</th>
                </tr>
              </thead>
              <tbody>
                {sets.slice(0, 8).map((v) => (
                  <tr key={v.id} className="border-b border-line">
                    <td className="py-1.5 pr-3">{fmtDateTime(v.at)}</td>
                    {ORDER.slice(0, 5).map((k) => {
                      const r = v.readings.find((x) => x.kind === k);
                      return <td key={k} className="py-1.5 pr-3 font-semibold">{r ? r.value : "—"}</td>;
                    })}
                    <td className="py-1.5 font-sans text-ink-2">
                      {v.by}
                      {v.origin === "device" ? " · this device" : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div className="min-w-0">
        <section>
          <h2 className="text-xl font-semibold">Medicines due today</h2>
          {!patient.schedule?.length && <p className="border-y border-line py-3 text-ink-2">No scheduled doses for this patient.</p>}
          <ul className="border-t border-line">
            {[...(patient.schedule ?? [])].sort((a, b) => a.time.localeCompare(b.time)).map((d) => {
              const done = given.find((g) => g.text.toLowerCase().includes(d.drug.toLowerCase()) && g.text.includes(d.time));
              return (
                <li key={d.drug + d.time} className="flex flex-wrap items-center gap-3 border-b border-line py-2">
                  <span className="mono w-14 text-xl font-semibold">{d.time}</span>
                  <span className="flex-1">
                    <span className="font-semibold">{d.drug}</span> <span className="w-dose">{d.dose}</span>
                  </span>
                  {done ? (
                    <span className="flex items-center gap-1.5 font-semibold text-ok">
                      <Check size={18} strokeWidth={2.25} />
                      Given · {done.by.replace("Nurse ", "")}
                    </span>
                  ) : s.user?.role === "nurse" ? (
                    <button type="button" className={btn.secondary} onClick={() => say(`${d.drug} ${d.dose} given at ${d.time}`)}>
                      Record as given
                    </button>
                  ) : (
                    <span className="text-base text-ink-2">Not recorded</span>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="mt-1 text-base text-ink-2">Voice: “Dolo given at 2 pm”.</p>
        </section>

        <section className="mt-8">
          <h2 className="text-xl font-semibold">Observations</h2>
          <form
            className="mt-2 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!note.trim()) return;
              say(`Note ${note.trim()}`);
              setNote("");
            }}
          >
            <label htmlFor="obs" className="sr-only">
              Observation note
            </label>
            <input id="obs" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Patient complaining of nausea" className="min-h-12 min-w-0 flex-1 rounded-md border border-line bg-surface px-3 placeholder:text-ink-2" />
            <button type="submit" className={btn.secondary}>
              Read back note
            </button>
          </form>
          {!notes.length && <p className="mt-2 text-ink-2">No observations recorded yet.</p>}
          <ul className="mt-2 border-t border-line">
            {notes.map((o) => (
              <li key={o.id} className="border-b border-line py-2">
                <p>{o.text}</p>
                <p className="mono text-sm text-ink-2">
                  {fmtDateTime(o.at)} · {o.by} · {o.method}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
