"use client";
// Nurse observations: the last vitals set large enough to read from the bedside, new
// readings arriving by voice into a staging row, doses given, and observation notes.
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { AlertTriangle, Check, Clock, Hourglass, Mic, NotebookPen } from "lucide-react";
import type { VitalKind } from "@/types";
import { db } from "@/lib/db/dexie";
import { useSession } from "@/voice/session";
import { handleUtterance } from "@/voice/engine";
import { WardList, dueText, useAllData } from "@/components/PatientLists";
import { formatReading, rangeFlag } from "@/lib/vitals/parse";
import { fmtDateTime, fmtTime, sexWord } from "@/lib/text";
import { Avatar, btn } from "@/components/ui";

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
        <p className="label mb-1.5">{s.user?.unit ?? "Ward"}</p>
        <h1 className="mb-5 text-3xl font-semibold md:text-4xl">Ward 3 patients</h1>
        {all ? <WardList all={all} /> : <p className="label">Loading ward…</p>}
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
    <div className="grid gap-x-8 gap-y-8 xl:grid-cols-[1.3fr_1fr]">
      <div className="min-w-0 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <Avatar name={patient.name} size={60} />
            <div className="min-w-0">
              {patient.bed && <p className="label mb-1">Bed {patient.bed}{patient.ward ? ` · ${patient.ward}` : ""}</p>}
              <h1 className="text-3xl font-semibold md:text-4xl">{patient.name}</h1>
              <p className="mono text-ink-2">
                {patient.age} {sexWord(patient.sex)} · {patient.id}
              </p>
            </div>
          </div>
          <p className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 font-semibold ${due.overdue ? "border-danger/50 bg-danger-soft text-danger" : "border-line-2 text-ink"}`}>
            {due.overdue ? <AlertTriangle size={18} strokeWidth={1.75} /> : <Clock size={18} strokeWidth={1.75} className="text-accent" />}
            Vitals: {due.text}
          </p>
        </div>

        <section aria-label="Last recorded vitals">
          <h2 className="label mb-2">Last recorded{last ? ` · ${fmtDateTime(last.at)} · ${last.by}` : ""}</h2>
          <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {ORDER.map((kind) => {
              const x = latest(kind);
              const flag = x?.r ? rangeFlag(x.r) : undefined;
              return (
                <div key={kind} className={`panel relative overflow-hidden p-4 ${flag ? "!border-danger/45" : ""}`}>
                  {flag && <span aria-hidden className="absolute inset-x-0 top-0 h-0.5 bg-danger" />}
                  <dt className="label">{kind}</dt>
                  <dd className="mono mt-1 text-4xl font-semibold whitespace-nowrap">
                    {x?.r ? x.r.value : <span className="text-ink-3">—</span>}
                    {x?.r && <span className="ml-1 text-base font-normal text-ink-3">{x.r.unit}</span>}
                  </dd>
                  {flag ? (
                    <dd className="mt-2 inline-flex items-center gap-1 rounded-full border border-danger/50 bg-danger-soft px-2 py-0.5 text-xs font-semibold text-danger">
                      <AlertTriangle size={12} strokeWidth={2} />
                      {flag.split(" · ")[1]}
                    </dd>
                  ) : x && x.rec !== last ? (
                    <dd className="mono mt-2 text-sm text-ink-3">{fmtTime(x.rec.at)}</dd>
                  ) : null}
                </div>
              );
            })}
          </dl>
        </section>

        {(staged || waiting.length > 0) && (
          <section className="rise rounded-3xl border border-amber-line bg-amber-bg p-5 shadow-[0_0_0_4px_var(--amber-bg),0_20px_50px_-20px_var(--amber-ink)]" aria-live="polite">
            <h2 className="label flex items-center gap-2 !text-amber-ink">
              <Hourglass size={14} strokeWidth={2} />
              {staged ? "Heard · not saved until you confirm" : "Awaiting confirmation · not saved"}
            </h2>
            {[...(staged ? [staged] : []), ...waiting].map((p) => (
              <div key={p.id} className="mt-3 flex flex-wrap gap-2">
                {p.readings!.map((r) => (
                  <span key={r.kind} className="rounded-2xl border border-amber-line bg-bg-2/40 px-3.5 py-2">
                    <span className="label block !text-amber-ink">{r.kind}</span>
                    <span className="mono text-2xl font-semibold">{formatReading(r)}</span>
                  </span>
                ))}
              </div>
            ))}
            {!staged && (
              <button type="button" className={`${btn.primary} mt-4`} onClick={() => say("What's pending?")}>
                Read back again
              </button>
            )}
          </section>
        )}

        <section className="panel p-5">
          <h2 className="text-xl font-semibold">Record vitals</h2>
          <p className="mt-1 flex items-start gap-2 text-base text-ink-2">
            <Mic size={16} strokeWidth={1.75} className="mt-1 shrink-0 text-accent" />
            <span>
              Say <span className="font-semibold text-ink">“Record BP 130 over 85, temperature 99, pulse 82”</span>. Or enter them here; Cura reads them back either way.
            </span>
          </p>
          <form
            className="mt-4 grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap"
            onSubmit={(e) => {
              e.preventDefault();
              submitVitals();
            }}
          >
            {FIELDS.map((f) => (
              <div key={f.key} className="sm:w-28">
                <label htmlFor={`v-${f.key}`} className="label mb-1.5 block">
                  {f.label}
                </label>
                <input id={`v-${f.key}`} inputMode="decimal" value={form[f.key] ?? ""} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} placeholder={f.hint} className="field mono w-full text-xl" />
              </div>
            ))}
            <button type="submit" className={`${btn.secondary} col-span-2 sm:col-span-1`}>
              Read back vitals
            </button>
          </form>
        </section>

        <section>
          <h2 className="mb-2 text-xl font-semibold">Earlier sets</h2>
          <div className="panel overflow-x-auto p-2">
            <table className="mono w-full min-w-[560px] text-base">
              <thead>
                <tr className="text-left">
                  <th className="label px-3 py-2">Time</th>
                  {ORDER.slice(0, 5).map((k) => (
                    <th key={k} className="label px-3 py-2">
                      {k}
                    </th>
                  ))}
                  <th className="label px-3 py-2">By</th>
                </tr>
              </thead>
              <tbody>
                {sets.slice(0, 8).map((v) => (
                  <tr key={v.id} className="border-t border-line transition-colors hover:bg-surface-2/50">
                    <td className="px-3 py-2 text-ink-2">{fmtDateTime(v.at)}</td>
                    {ORDER.slice(0, 5).map((k) => {
                      const r = v.readings.find((x) => x.kind === k);
                      return (
                        <td key={k} className={`px-3 py-2 font-semibold ${r && rangeFlag(r) ? "text-danger" : ""}`}>
                          {r ? r.value : <span className="text-ink-3">—</span>}
                        </td>
                      );
                    })}
                    <td className="px-3 py-2 font-sans text-ink-2">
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

      <div className="min-w-0 space-y-6">
        <section className="panel p-5">
          <h2 className="text-xl font-semibold">Medicines due today</h2>
          {!patient.schedule?.length && <p className="mt-3 text-ink-2">No scheduled doses for this patient.</p>}
          <ul className="mt-3 space-y-2">
            {[...(patient.schedule ?? [])]
              .sort((a, b) => a.time.localeCompare(b.time))
              .map((d) => {
                const done = given.find((g) => g.text.toLowerCase().includes(d.drug.toLowerCase()) && g.text.includes(d.time));
                return (
                  <li key={d.drug + d.time} className={`flex flex-wrap items-center gap-3 rounded-2xl border p-3 ${done ? "border-ok/35 bg-ok-soft" : "border-line bg-bg-2/50"}`}>
                    <span className="mono rounded-full border border-line-2 bg-surface px-3 py-1 text-lg font-semibold">{d.time}</span>
                    <span className="min-w-0 flex-1">
                      <span className="font-semibold">{d.drug}</span> <span className="w-dose">{d.dose}</span>
                    </span>
                    {done ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-ok/40 px-3 py-1 text-sm font-semibold text-ok">
                        <Check size={16} strokeWidth={2.5} />
                        Given · {done.by.replace("Nurse ", "")}
                      </span>
                    ) : s.user?.role === "nurse" ? (
                      <button type="button" className={`${btn.secondary} min-h-11 text-sm`} onClick={() => say(`${d.drug} ${d.dose} given at ${d.time}`)}>
                        Record as given
                      </button>
                    ) : (
                      <span className="text-sm text-ink-3">Not recorded</span>
                    )}
                  </li>
                );
              })}
          </ul>
          <p className="mt-3 text-sm text-ink-3">Voice: “Dolo given at 2 pm”.</p>
        </section>

        <section className="panel p-5">
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <NotebookPen size={19} strokeWidth={1.75} className="text-accent" />
            Observations
          </h2>
          <form
            className="mt-3 flex flex-wrap gap-2"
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
            <input id="obs" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Patient complaining of nausea" className="field min-w-0 flex-1 basis-56" />
            <button type="submit" className={btn.secondary}>
              Read back note
            </button>
          </form>
          {!notes.length && <p className="mt-3 text-ink-2">No observations recorded yet.</p>}
          <ul className="mt-4 space-y-2 border-l border-line-2 pl-4">
            {notes.map((o) => (
              <li key={o.id} className="relative">
                <span aria-hidden className="absolute top-2 -left-[21px] size-2.5 rounded-full border-2 border-surface bg-accent" />
                <p>{o.text}</p>
                <p className="mono text-sm text-ink-3">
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
