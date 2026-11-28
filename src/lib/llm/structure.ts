// Grounding validator: the safety net that runs after ANY proposer (LLM or simulated).
// A model may only point at transcript lines. Whatever it cannot point at is dropped
// and listed under "Unclear". Pure, runs in browser and server.
import type { ConsultNote, Medication, TranscriptLine, VitalKind } from "@/types";
import { SYMPTOMS, TESTS, drugByBrand, lasaPartner, similarity } from "@/data/drugs";
import { normalize, parseDuration, parseFrequency } from "@/lib/nlp/normalize";
import { medFlags } from "@/lib/safety/policy";
import { RawNoteSchema } from "./schema";

const STOP = new Set(["with", "from", "since", "days", "day", "patient", "noted", "history", "that", "this", "have", "has", "been", "also", "some", "mild", "severe", "acute", "chronic", "present", "absent", "for", "and", "the"]);
const VITAL_KINDS: VitalKind[] = ["BP", "Temp", "Pulse", "SpO2", "RR", "RBS", "Weight", "Pain"];

/** Line text in a comparable form, with the English clinical terms it maps to appended. */
function evidence(text: string): string {
  const n = normalize(text).toLowerCase();
  const extra: string[] = [];
  for (const [re, name] of SYMPTOMS) if (re.test(n)) extra.push(name.toLowerCase());
  for (const [re, name] of TESTS) if (re.test(n)) extra.push(name.toLowerCase());
  for (const part of n.split(/[,;]|\.\s|\b(?:and|aur)\b/)) {
    const f = parseFrequency(part);
    if (f) extra.push(f.toLowerCase());
    const d = parseDuration(part);
    if (d) extra.push(d);
  }
  return `${n} ${extra.join(" ")}`;
}

function contentWords(text: string): string[] {
  return text.toLowerCase().split(/[^a-z0-9ऀ-ॿ]+/).filter((w) => w.length > 3 && !STOP.has(w));
}
function digits(text: string): string[] {
  return text.match(/\d+(?:\.\d+)?/g) ?? [];
}

export function groundNote(
  raw: unknown,
  lines: TranscriptLine[],
  meta: { patientId: string; encounterId: string; threshold?: number },
): ConsultNote {
  const parsed = RawNoteSchema.parse(raw);
  const threshold = meta.threshold ?? 0.8;
  const consult = new Map(lines.filter((l) => l.channel === "consult").map((l) => [l.id, l]));
  const unclear: ConsultNote["unclear"] = parsed.unclear.map((u) => ({ ...u, source: u.source.filter((id) => consult.has(id)) }));

  const validSource = (source: string[]) => source.filter((id) => consult.has(id));
  const ev = (source: string[]) => source.map((id) => evidence(consult.get(id)!.text)).join(" ");
  const drop = (text: string, reason: string, source: string[]) => unclear.push({ text, reason, source: validSource(source) });

  /** Keeps an item only if it cites a real consult line that actually supports it. */
  function grounded<T extends { source: string[] }>(items: T[], label: (t: T) => string, supported: (t: T, evidence: string) => boolean): T[] {
    const out: T[] = [];
    for (const item of items) {
      const source = validSource(item.source);
      if (!source.length) {
        drop(label(item), "No source line in this consultation", item.source);
        continue;
      }
      if (!supported(item, ev(source))) {
        drop(label(item), "Not supported by the cited line", source);
        continue;
      }
      out.push({ ...item, source });
    }
    return out;
  }
  const overlaps = (text: string, e: string) => {
    const words = contentWords(text);
    return !words.length || words.some((w) => e.includes(w));
  };
  const hasDigits = (text: string, e: string) => digits(text).every((n) => e.includes(n));

  const medications: Medication[] = [];
  for (const m of grounded(parsed.medications, (m) => `Medicine: ${m.brand}`, (m, e) => {
    // The brand has to have been spoken on the cited line.
    const drug = drugByBrand(m.brand);
    const names = drug ? drug.aliases : [m.brand.toLowerCase()];
    const tokens = e.split(/[^a-z0-9]+/);
    return names.some((n) => e.includes(n)) || tokens.some((t) => similarity(t, m.brand.split(" ")[0]) >= 0.85);
  })) {
    const e = ev(m.source);
    const drug = drugByBrand(m.brand);
    const med: Medication = {
      id: `M${medications.length + 1}`,
      brand: drug?.brand ?? m.brand,
      generic: drug?.generic,
      source: m.source,
      flags: [],
    };
    // Strength, frequency and duration must literally be in the source. Otherwise they stay missing.
    if (m.strength && hasDigits(m.strength, e) && digits(m.strength).length) med.strength = m.strength;
    if (m.frequency && e.includes(m.frequency.toLowerCase())) med.frequency = m.frequency;
    if (m.duration && hasDigits(m.duration, e) && digits(m.duration).length) med.duration = m.duration;
    if (m.timing && overlaps(m.timing, e)) med.timing = m.timing;
    if (m.pendingChange) {
      const cs = validSource(m.pendingChange.source);
      if (cs.length && hasDigits(m.pendingChange.to, ev(cs))) med.pendingChange = { ...m.pendingChange, source: cs };
    }
    const strengthDigits = med.strength ? digits(med.strength)[0] : undefined;
    // A sound-alike brand already gets its own question, so it is not also "heard unclearly".
    const brandWord = lasaPartner(med.brand) ? null : m.brand.toLowerCase().split(" ")[0];
    const lowConfidence = m.source.some((id) =>
      consult.get(id)!.words.some((w) => w.conf < threshold && ((!!brandWord && w.w.toLowerCase().includes(brandWord)) || (!!strengthDigits && w.w.includes(strengthDigits)))),
    );
    med.flags = medFlags(med, { lowConfidence });
    medications.push(med);
  }

  const followSource = parsed.followUp ? validSource(parsed.followUp.source) : [];
  let followUp: ConsultNote["followUp"];
  if (parsed.followUp && followSource.length && hasDigits(`${parsed.followUp.interval ?? ""} ${parsed.followUp.date ?? ""}`, ev(followSource))) {
    followUp = {
      interval: parsed.followUp.interval ?? undefined,
      date: parsed.followUp.date ?? undefined,
      condition: parsed.followUp.condition ?? undefined,
      source: followSource,
    };
  } else if (parsed.followUp) drop(`Follow-up: ${parsed.followUp.interval ?? parsed.followUp.date ?? ""}`, "Not supported by the cited line", parsed.followUp.source);

  return {
    patientId: meta.patientId,
    encounterId: meta.encounterId,
    createdAt: new Date().toISOString(),
    language: parsed.language,
    chiefComplaint: grounded(parsed.chiefComplaint, (t) => t.text, (t, e) => overlaps(t.text, e) && hasDigits(t.text, e)),
    symptoms: grounded(parsed.symptoms, (s) => `Symptom: ${s.name}`, (s, e) => overlaps(s.name, e) && (!s.duration || hasDigits(s.duration, e))).map((s) => ({
      name: s.name,
      duration: s.duration ?? undefined,
      severity: s.severity ?? undefined,
      negated: s.negated,
      was: s.was ?? undefined,
      source: s.source,
    })),
    history: grounded(parsed.history, (t) => t.text, (t, e) => overlaps(t.text, e)),
    examination: grounded(parsed.examination, (t) => t.text, (t, e) => overlaps(t.text, e)),
    vitals: grounded(parsed.vitals, (v) => `${v.kind} ${v.value}`, (v, e) => VITAL_KINDS.includes(v.kind as VitalKind) && hasDigits(v.value, e)).map((v) => ({
      ...v,
      kind: v.kind as VitalKind,
    })),
    diagnosisAsStated: grounded(parsed.diagnosisAsStated, (t) => `Diagnosis: ${t.text}`, (t, e) => {
      // Stated by the doctor, in so many words: most of its words must be on the line.
      const words = contentWords(t.text);
      return words.length > 0 && words.filter((w) => e.includes(w)).length / words.length >= 0.6;
    }),
    investigations: grounded(parsed.investigations, (t) => `Test: ${t.test}`, (t, e) => e.includes(t.test.toLowerCase())),
    medications,
    advice: grounded(parsed.advice, (t) => t.text, (t, e) => overlaps(t.text, e)),
    followUp,
    unclear,
    // Computed here, never trusted from the model.
    excludedLines: lines.filter((l) => l.channel === "side").map((l) => l.id),
  };
}
