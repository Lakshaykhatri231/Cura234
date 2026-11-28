// The voice engine: the one place where hearing, confirming and saving meet.
// Speech and typed input both arrive at handleUtterance(), so the two paths can never
// drift apart. Add an intent as its own function plus one `case` line (CLAUDE.md 4.1).
"use client";
import type { Confirmation, ConsultNote, Encounter, Lang, Medication, Method, Patient, PendingItem, Speaker, TranscriptLine } from "@/types";
import { useSession, isOffline, type FactChange, type Session } from "./session";
import { stt } from "./stt";
import { buzz, chime, errorTone, meter, speak, stopSpeaking, tick } from "./audio";
import { parseIntent, stripWake, yesNo, type Intent } from "./commands";
import { reply, medLine, vitalsLine, type ReplyKey } from "@/lib/i18n/replies";
import { db } from "@/lib/db/dexie";
import * as repo from "@/lib/db/repos";
import { processQueue, seedConflict } from "@/lib/db/sync";
import { simulateNote, parseMedParts } from "@/lib/llm/simulated";
import { groundNote } from "@/lib/llm/structure";
import { approvalBlock, can, medFlags } from "@/lib/safety/policy";
import { answerFact, answerTrend, METRICS } from "@/lib/history/trends";
import { implausible, parseVitals, VITAL_NAME } from "@/lib/vitals/parse";
import { scoreWords } from "@/lib/nlp/confidence";
import { normalize, stripFillers } from "@/lib/nlp/normalize";
import { drugByBrand, findDrugs, lasaPartner, similarity } from "@/data/drugs";
import { USERS } from "@/data/seed";
import { fmtDayMonth, nameMatches, sexWord, uid } from "@/lib/text";

export const CONFIRM_MS = 10_000;

const S = () => useSession.getState();
const patch = (p: Partial<Session>) => useSession.setState(p);
const lang = (): Lang => S().settings.lang;

let navigate: (path: string) => void = () => {};
let path = "/";
export function bindNavigator(fn: (path: string) => void) {
  navigate = fn;
}
export function setPath(p: string) {
  path = p;
}

let confirmTimer: ReturnType<typeof setTimeout> | undefined;
let spokenAt = 0;
const undoStack: { what: string; run: (method: Method) => Promise<void> }[] = [];

// ---------- speaking ----------

/** Speaks one reply and resolves when the voice has finished. */
async function utter(text: string, speakLang: Lang = lang()): Promise<void> {
  patch({ caption: { text, from: "cura", at: Date.now() }, lastReply: text });
  if (S().settings.whisper) {
    buzz(); // whisper mode: caption only
    return;
  }
  patch({ speaking: true });
  spokenAt = Date.now();
  await speak(text, speakLang, S().settings.ttsVoice);
  spokenAt = Date.now();
  // The caption stays up for a few seconds after the voice stops.
  if (S().lastReply === text) patch({ speaking: false, caption: { text, from: "cura", at: Date.now() } });
}

/**
 * Starts a reply without waiting for the voice to finish, so the next utterance
 * (a quick "Haan", a tap, a barge-in) is never queued behind Cura's own speech.
 */
export function sayText(text: string, speakLang: Lang = lang()): Promise<void> {
  void utter(text, speakLang);
  return Promise.resolve();
}
const say = (key: ReplyKey, vars?: Record<string, string | number>) => sayText(reply(key, lang(), vars));

const plain = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim();

/** Cura's own voice coming back through the mic must never count as an answer. */
function isEcho(text: string): boolean {
  const s = S();
  if (!s.lastReply || !(s.speaking || Date.now() - spokenAt < 1500)) return false;
  const r = plain(s.lastReply);
  const t = plain(text);
  return !!t && (r.includes(t) || similarity(r, t) > 0.6);
}

// ---------- people ----------

function actor() {
  return S().user;
}
function confirmation(method: Method): Confirmation {
  return { method, at: new Date().toISOString(), by: actor()! };
}
async function currentPatient(): Promise<Patient | undefined> {
  const id = S().patientId;
  return id ? db.patients.get(id) : undefined;
}
async function currentEnc(): Promise<Encounter | undefined> {
  const id = S().encounterId;
  return id ? db.encounters.get(id) : undefined;
}
function patientVars(p: Patient) {
  return { name: p.name, nameHi: p.nameHi ?? "", age: p.age, sex: sexWord(p.sex), bed: p.bed ?? "" };
}

// ---------- confirmation protocol ----------

/** Reads something back and waits for "Haan". Nothing is written here. */
async function ask(item: Omit<PendingItem, "id" | "createdAt" | "deadline"> & { id?: string }, opts: { replaces?: boolean } = {}): Promise<void> {
  clearTimeout(confirmTimer);
  const prev = S().pending;
  // A question that gets interrupted is never dropped silently: it goes to the tray.
  // (A correction replaces the question it corrects.)
  if (prev && !prev.transient && !opts.replaces && prev.id !== item.id) patch({ tray: [...S().tray, { ...prev, deadline: undefined }] });
  const p: PendingItem = { ...item, id: item.id ?? uid("P"), createdAt: Date.now(), deadline: undefined };
  patch({ pending: p, tray: S().tray.filter((t) => t.id !== p.id), armedUntil: Date.now() + 30_000 });
  void utter(p.readback).then(() => {
    // Only if this exact question is still the one on screen (not an older read-back finishing late).
    if (S().pending !== p) return;
    // The 10 s countdown starts when the read-back ends.
    patch({ pending: { ...p, deadline: Date.now() + CONFIRM_MS } });
    clearTimeout(confirmTimer);
    confirmTimer = setTimeout(() => void expire(p.id), CONFIRM_MS);
  });
}

/** 10 s of silence: the item stays UNSAVED and moves to the "Awaiting confirmation" tray. */
async function expire(id: string) {
  const p = S().pending;
  if (!p || p.id !== id) return;
  patch({ pending: null });
  if (p.transient) return;
  patch({ tray: [...S().tray, { ...p, deadline: undefined }] });
  const user = actor();
  if (user) await repo.logEvent(user, { patient: await patientOf(p), action: "No reply in 10 s", field: p.kind, oldValue: "", newValue: p.title, method: "voice", status: "awaiting" });
}

async function patientOf(p: PendingItem): Promise<Patient | undefined> {
  return p.patientId ? db.patients.get(p.patientId) : currentPatient();
}

async function saved(text?: string) {
  tick();
  patch({ savedAt: Date.now() });
  if (isOffline() && !S().toldOffline) {
    patch({ toldOffline: true });
    await say("offline");
  } else if (text) await sayText(text);
  else await say("saved");
  void syncNow();
}

export async function syncNow() {
  if (isOffline()) return;
  patch({ syncing: true });
  const conflicts = await processQueue(isOffline);
  patch({ syncing: false });
  if (conflicts) await say("conflict");
}

export async function confirmPending(method: Method): Promise<void> {
  const p = S().pending;
  const user = actor();
  if (!p || !user) return;
  clearTimeout(confirmTimer);
  if (p.kind === "lasa") return; // a sound-alike question needs a choice, not a yes
  patch({ pending: null });
  const c = confirmation(method);
  const patient = await patientOf(p);
  try {
    switch (p.kind) {
      case "open_patient":
        tick();
        patch({ patientId: p.patientId!, answer: null, focusMedId: null });
        navigate(user.role === "nurse" ? "/nurse" : `/patients/${p.patientId}`);
        return;
      case "review_now":
        tick();
        navigate(`/review/${p.encId}`);
        return;
      case "vitals": {
        if (isOffline() && patient?.setting === "ward") await seedConflict(); // demo: the server already has a 14:00 set
        const rec = await repo.saveVitals(patient!, p.readings!, c);
        undoStack.push({ what: "vitals", run: (m) => repo.removeVitals(rec.id, user, patient!, m) });
        return saved();
      }
      case "observation": {
        const rec = await repo.saveObservation(patient!, p.obsKind!, p.text!, c);
        undoStack.push({ what: p.obsKind === "med_given" ? "dose given" : "observation", run: (m) => repo.removeObservation(rec.id, user, patient!, m) });
        return saved();
      }
      case "med_edit":
      case "med_add":
      case "med_remove":
      case "followup":
      case "investigation": {
        const before = structuredClone((await db.encounters.get(p.encId!))!);
        const old = before.medications.find((m) => m.id === p.medId);
        const next = p.med ? { ...p.med, pendingChange: undefined } : undefined;
        if (next) next.flags = medFlags(next, { confirmed: true }); // the spoken read-back settles the rest
        const what = p.label ?? "change";
        const unchanged = !!old && !!next && repo.medText(old) === repo.medText(next);
        await repo.changeDraft(
          p.encId!,
          (enc) => {
            const note = (enc.note ??= emptyNote(enc));
            if (p.kind === "med_edit") note.medications = note.medications.map((m) => (m.id === p.medId ? next! : m));
            if (p.kind === "med_add") note.medications = [...note.medications, next!];
            if (p.kind === "med_remove") note.medications = note.medications.filter((m) => m.id !== p.medId);
            if (p.kind === "followup") note.followUp = { ...p.followUp!, source: [] };
            if (p.kind === "investigation") for (const test of p.tests!) if (!note.investigations.some((t) => t.test === test)) note.investigations.push({ test, source: [] });
          },
          c,
          {
            action: unchanged ? "Medicine confirmed by read-back" : { med_edit: "Medicine changed", med_add: "Medicine added", med_remove: "Medicine removed", followup: "Follow-up set", investigation: "Investigation added" }[p.kind],
            field: next?.brand ?? old?.brand ?? p.kind,
            oldValue: old && !unchanged ? repo.medText(old) : "",
            newValue: next ? repo.medText(next) : p.kind === "followup" ? p.followUp!.date : p.kind === "investigation" ? p.tests!.join(", ") : "",
          },
          patient!,
        );
        undoStack.push({ what, run: (m) => repo.restoreDraft(before, user, patient!, what, m) });
        patch({ focusMedId: next?.id ?? null });
        return saved();
      }
      case "approve":
        await repo.approveEncounter(p.encId!, c, patient!);
        undoStack.length = 0; // approved prescriptions cannot be undone by voice
        return saved(reply("approved", lang()));
      case "revise": {
        const next = await repo.reviseEncounter(p.encId!, c, patient!);
        patch({ encounterId: next.id });
        navigate(`/review/${next.id}`);
        return say("revised");
      }
    }
  } catch (err) {
    errorTone();
    patch({ tray: [...S().tray, p] });
    await sayText((err as Error).message.replace(/^Refused: /, ""));
  }
}

export async function cancelPending(method: Method): Promise<void> {
  const p = S().pending;
  const user = actor();
  if (!p) return;
  clearTimeout(confirmTimer);
  patch({ pending: null, disambig: null });
  if (!p.transient && user) await repo.logEvent(user, { patient: await patientOf(p), action: "Cancelled", field: p.kind, oldValue: "", newValue: p.title, method, status: "cancelled" });
  await say("cancelled");
}

/** "Did you say Losar or Lasix?" answered. History never answers this for the doctor. */
export async function chooseLasa(name: string, method: Method): Promise<void> {
  const p = S().pending;
  if (!p || p.kind !== "lasa" || !p.med) return;
  clearTimeout(confirmTimer);
  const drug = drugByBrand(name);
  const med: Medication = { ...p.med, brand: drug?.brand ?? name, generic: drug?.generic };
  const user = actor();
  if (user) await repo.logEvent(user, { patient: await patientOf(p), action: "Sound-alike answered", field: "medicine", oldValue: p.options!.join(" / "), newValue: med.brand, method, status: "confirmed" });
  patch({ pending: null });
  await ask({
    kind: p.medId ? "med_edit" : "med_add", encId: p.encId, medId: p.medId, med, patientId: p.patientId,
    label: p.medId ? "medicine check" : `added ${med.brand}`,
    title: repo.medText(med), readback: reply("confirm_q", lang(), { line: medLine(med, lang()) }),
  });
}

export async function reopenTray(id: string) {
  const item = S().tray.find((t) => t.id === id);
  if (!item) return;
  patch({ trayOpen: false });
  if (item.patientId && item.patientId !== S().patientId) patch({ patientId: item.patientId });
  await ask(item);
}

export async function discardTray(id: string) {
  const item = S().tray.find((t) => t.id === id);
  const user = actor();
  if (!item) return;
  patch({ tray: S().tray.filter((t) => t.id !== id) });
  if (user) await repo.logEvent(user, { patient: await patientOf(item), action: "Discarded unconfirmed item", field: item.kind, oldValue: "", newValue: item.title, method: "touch", status: "cancelled" });
}

function emptyNote(enc: Encounter): ConsultNote {
  return {
    patientId: enc.patientId, encounterId: enc.id, createdAt: new Date().toISOString(), language: "en",
    chiefComplaint: [], symptoms: [], history: [], examination: [], vitals: [], diagnosisAsStated: [],
    investigations: [], medications: enc.medications, advice: [], unclear: [], excludedLines: [],
  };
}

// ---------- microphone ----------

function startStt() {
  const s = S();
  if (s.settings.demo) return;
  if (!stt.supported) {
    // Honest fallback: this browser has no speech recognition.
    patch({ sttSupported: false, caption: { text: "Live voice not supported in this browser. Demo mode on.", from: "cura", at: Date.now() } });
    s.setSettings({ demo: true });
    return;
  }
  stt.start(s.settings.sttLang, {
    onInterim(text) {
      patch({ interim: text });
      if (text && S().speaking && !isEcho(text)) stopSpeaking(); // barge-in
    },
    onFinal(r) {
      patch({ interim: "" });
      const cur = S();
      const { wake } = stripWake(r.text);
      if (wake) {
        chime();
        patch({ armedUntil: Date.now() + 15_000 });
      }
      // Hands-free wake mode: stay deaf to everything except "Hey Cura" and pending answers.
      if (cur.mic === "wake" && !wake && !cur.pending && cur.mode === "idle" && Date.now() > cur.armedUntil) return;
      void handleUtterance({ text: r.text, method: "voice", conf: r.conf, alts: r.alts });
    },
    onError(code) {
      errorTone();
      const key: ReplyKey = code === "not-allowed" ? "mic_blocked" : code === "network" ? "net_needed" : "mic_none";
      const text = reply(key, lang());
      patch({ error: text, caption: { text, from: "cura", at: Date.now() } });
      if (code === "not-allowed" || code === "audio-capture" || code === "unsupported") patch({ mic: "off" });
    },
  });
}

export async function startMic(mode: "open" | "wake" = "open") {
  patch({ mic: mode, error: null });
  meter.setWhisper(S().settings.whisper);
  void meter.start();
  startStt();
}

export function stopMic() {
  const wake = S().settings.wake;
  if (wake) return patch({ mic: "wake", interim: "" });
  stt.stop();
  meter.stop();
  patch({ mic: "off", interim: "" });
}

/** The big button. Tap to talk; during a consultation it pauses and resumes. */
export async function micTap() {
  const s = S();
  if (s.mode === "consulting") return handleUtterance({ text: "Cura, pause", method: "touch" });
  if (s.mode === "paused") return handleUtterance({ text: "Resume", method: "touch" });
  if (s.mic === "open") return stopMic();
  chime();
  await startMic("open");
}

/** Called when the STT language or the wake setting changes. */
export function refreshMic() {
  const s = S();
  if (s.mic === "off" && s.settings.wake) return void startMic("wake");
  if (s.mic === "wake" && !s.settings.wake) {
    stt.stop();
    meter.stop();
    return patch({ mic: "off" });
  }
  if (s.mic !== "off") startStt();
}

// ---------- the pipeline ----------

export interface Utterance {
  text: string;
  method: Method;
  conf?: number;
  alts?: string[];
  /** Demo scenarios script the speaker, side conversations and low-confidence words. */
  speaker?: Speaker;
  side?: boolean;
  lowConf?: Record<string, number>;
  scripted?: boolean;
}

let chain: Promise<void> = Promise.resolve();

/** Every utterance, spoken or typed, goes through here, one at a time. */
export function handleUtterance(u: Utterance): Promise<void> {
  chain = chain.then(() => route(u)).catch((err) => console.error("[cura]", err));
  return chain;
}

async function route(u: Utterance): Promise<void> {
  const raw = u.text.trim();
  if (!raw) return;
  if (u.method === "voice" && !u.scripted && isEcho(raw)) return;
  const s = S();
  const { wake, rest } = stripWake(raw);
  if (!rest) return; // just "Hey Cura": the chime already answered
  patch({ error: null });

  // 1. An answer to a pending question
  if (s.pending) {
    patch({ caption: { text: raw, from: "heard", at: Date.now() } });
    if (s.pending.kind === "lasa") {
      const said = plain(rest);
      const pick = s.pending.options!.find((o) => said.split(" ").includes(o.toLowerCase()));
      if (pick) return chooseLasa(pick, u.method);
      if (yesNo(rest) === "no") return cancelPending(u.method);
      if (yesNo(rest) === "yes") return say("lasa", { a: s.pending.options![0], b: s.pending.options![1] });
    } else {
      const yn = yesNo(rest);
      if (yn === "yes") return confirmPending(u.method);
      if (yn === "no") return cancelPending(u.method);
      if (await correctPending(rest)) return;
    }
  }

  // 2. During a consultation everything is transcript unless it starts with "Cura"
  if (s.mode === "consulting" || s.mode === "paused") {
    const bare = /^(end|finish|pause)\b.*consult|consult\w* (khatam|band)/i.test(rest);
    if (!wake && !bare && s.mode === "consulting") return addLine(u, raw);
    if (!wake && !bare && s.mode === "paused" && !/^(resume|continue|chalo|phir)/i.test(rest)) return;
  }

  // 3. A command
  patch({ caption: { text: raw, from: "heard", at: Date.now() } });
  const enc = await currentEnc();
  const intent = parseIntent(rest, { disambig: !!s.disambig, focusMed: !!s.focusMedId, hasDraft: enc?.status === "draft" && path.startsWith("/review") });
  if (!intent) return say("not_understood");
  if (!actor() && intent.name !== "login") return say("raw", { en: "Choose doctor or nurse to sign in." });
  return dispatch(intent, u, rest);
}

async function dispatch(intent: Intent, u: Utterance, rest: string): Promise<void> {
  const s = S();
  switch (intent.name) {
    case "login": return login(intent.slots.role as "doctor" | "nurse");
    case "open_patient": return openPatient(intent.slots);
    case "disambiguate": return disambiguate(intent.slots.n);
    case "next_patient": return nextPatient();
    case "go_home": return void navigate("/");
    case "walk_in": return walkIn();
    case "start_consult": return startConsult();
    case "end_consult": return endConsult();
    case "pause": return pause();
    case "resume": return resume();
    case "side_start": return sideMode(true);
    case "side_end": return sideMode(false);
    case "edit_med": return editMed(intent.slots.text);
    case "add_med": return addMed(intent.slots.text, u.alts ?? []);
    case "remove_med": return removeMed(intent.slots.text);
    case "add_followup": return addFollowUp(intent.slots.interval);
    case "add_investigation": return addInvestigation(intent.slots.tests.split("|"));
    case "approve_rx": return approveRx(u.method);
    case "revise_rx": return reviseRx();
    case "print_rx": return printRx();
    case "read_in_lang": return readIn(intent.slots.lang as Lang);
    case "query_trend": return queryTrend(intent.slots, rest);
    case "query_fact": return queryFact(intent.slots.topic, rest);
    case "record_vitals": return recordVitals(intent.slots.text);
    case "record_observation": return recordObservation(intent.slots.kind as "observation" | "med_given", intent.slots.text);
    case "whats_pending": return whatsPending();
    case "confirm":
    case "cancel": return say("nothing_pending");
    case "save": return s.tray.length ? say("items_pending", { n: s.tray.length }) : say("saved");
    case "undo": return undo(u.method);
    case "repeat": return s.lastReply ? sayText(s.lastReply) : say("not_understood");
    case "help": patch({ helpAt: Date.now() }); return say("help", { tips: helpTips() });
    case "show_audit": return void navigate("/audit");
    case "whisper": return whisper(intent.slots.on === "1");
    case "night": s.setSettings({ night: intent.slots.on === "1" }); return say(intent.slots.on === "1" ? "night_on" : "night_off");
    case "listen_lang":
      s.setSettings({ sttLang: intent.slots.lang as "en-IN" | "hi-IN" });
      refreshMic();
      return say(intent.slots.lang === "hi-IN" ? "listen_hi" : "listen_en");
  }
}

function helpTips(): string {
  if (S().mode === "consulting") return "Cura, pause. End consultation";
  if (path.startsWith("/review")) return "Change dose to 500 mg. Approve prescription";
  if (actor()?.role === "nurse") return "Open bed 12. Record BP 130 over 85";
  return "Open Ramesh Sharma. Start consultation";
}

// ---------- intents ----------

export async function login(role: "doctor" | "nurse") {
  const user = USERS[role];
  undoStack.length = 0;
  patch({ user, patientId: null, encounterId: null, pending: null, answer: null, disambig: null, mode: "idle", lines: [], draft: null });
  navigate("/");
  await say("role_set", { name: user.name });
}

async function confirmPatient(p: Patient) {
  patch({ disambig: null });
  await ask({ kind: "open_patient", transient: true, patientId: p.id, title: p.name, readback: reply("patient_confirm", lang(), patientVars(p)) });
}

async function openPatient(slots: Record<string, string>) {
  const all = await db.patients.toArray();
  const found = slots.bed
    ? all.filter((p) => String(p.bed) === slots.bed)
    : slots.id
      ? all.filter((p) => p.id.endsWith(slots.id))
      : all.filter((p) => nameMatches(p.name, slots.name));
  if (!found.length) return say("patient_none", { name: slots.name ?? (slots.bed ? `bed ${slots.bed}` : `ID ${slots.id}`) });
  if (found.length > 1) {
    patch({ disambig: found.map((p) => p.id), armedUntil: Date.now() + 30_000 });
    if (path !== "/") navigate("/");
    return say("patient_duplicate", { n: found.length, name: found[0].name });
  }
  return confirmPatient(found[0]);
}

async function disambiguate(n: string) {
  const ids = S().disambig ?? [];
  const all = (await db.patients.bulkGet(ids)).filter((p): p is Patient => !!p);
  const hit = all.find((p) => String(p.age) === n) ?? all.find((p) => p.id.endsWith(n));
  if (!hit) return say("patient_duplicate", { n: all.length, name: all[0]?.name ?? "" });
  return confirmPatient(hit);
}

async function nextPatient() {
  const s = S();
  if (s.tray.length) {
    patch({ trayOpen: true });
    return say("unsaved_next", { n: s.tray.length });
  }
  const role = actor()?.role;
  const all = (await db.patients.toArray()).filter((p) => (role === "nurse" ? p.setting === "ward" : p.setting === "opd"));
  all.sort((a, b) => (a.token ?? a.bed ?? 0) - (b.token ?? b.bed ?? 0));
  const i = all.findIndex((p) => p.id === s.patientId);
  const next = all[i + 1];
  if (!next) return say("no_next");
  patch({ patientId: next.id, answer: null, focusMedId: null, encounterId: null });
  navigate(role === "nurse" ? "/nurse" : `/patients/${next.id}`);
  return say("next_patient", patientVars(next));
}

async function walkIn() {
  const p = await repo.addWalkIn();
  return say("walkin", { token: p.token ?? "" });
}

async function startConsult() {
  const user = actor()!;
  if (!can(user.role, "consult")) return say("doctor_only");
  const patient = await currentPatient();
  if (!patient) return say("patient_first");
  const encounterId = `ENC-${patient.id.slice(4)}-${Date.now().toString(36).toUpperCase()}`;
  patch({ encounterId, lines: [], draft: null, changes: [], sideMode: false, startedAt: Date.now(), mode: "consulting", procStep: -1, focusMedId: null });
  navigate(`/consult/${patient.id}`);
  if (S().mic !== "open") await startMic("open");
  await say("consult_start");
}

function draftEncounter(patient: Patient, lines: TranscriptLine[], note?: ConsultNote, engine?: "llm" | "simulated"): Encounter {
  const s = S();
  return {
    id: s.encounterId!, patientId: patient.id, date: new Date(s.startedAt ?? Date.now()).toISOString(), doctor: actor()!.name,
    language: note?.language ?? "mixed", status: "draft", version: 1, vitals: [], chiefComplaint: [], diagnosisAsStated: [],
    medications: note?.medications ?? [], reports: [], note, lines, engine,
  };
}

function guessSpeaker(text: string, lines: TranscriptLine[]): Speaker {
  if (findDrugs(text).length || /impression|diagnosis|karwa|review after|follow[- ]?up|temperature|\bbp\b|chest|throat|abdomen/i.test(text)) return "doctor";
  if (/\?\s*$/.test(text) || /^(kya|kab se|kitne|bataiye|aur koi|koi)\b|bataiye/i.test(text)) return "doctor";
  if (/\b(mujhe|mere|meri|mera|doctor sahab|ho raha|ho rahi|lag raha|i have|i am|i feel|my)\b/i.test(text)) return "patient";
  const prev = [...lines].reverse().find((l) => l.channel === "consult");
  if (prev?.speaker === "doctor" && /\?\s*$|^(kya|kab|kitne|koi)\b|\bhai\s*$/i.test(prev.text)) return "patient";
  return "unclear";
}

function diffDraft(prev: ConsultNote | null, next: ConsultNote, source: string): FactChange[] {
  if (!prev) return [];
  const out: FactChange[] = [];
  for (const sym of next.symptoms) {
    const before = prev.symptoms.find((x) => x.name === sym.name);
    if (before?.duration && sym.duration && before.duration !== sym.duration) out.push({ field: `${sym.name} duration`, old: before.duration, new: sym.duration, source, at: Date.now() });
  }
  for (const v of next.vitals) {
    const before = prev.vitals.find((x) => x.kind === v.kind);
    if (before && before.value !== v.value) out.push({ field: v.kind, old: before.value, new: v.value, source, at: Date.now() });
  }
  return out;
}

/** One final line of dictation: store it, update the live draft, autosave. */
async function addLine(u: Utterance, raw: string) {
  const s = S();
  const patient = await currentPatient();
  if (!patient) return;
  const text = stripFillers(raw);
  if (!text) return;
  const known = (await db.dictionary.where("userId").equals(actor()!.id).toArray()).map((d) => d.term);
  // Lines addressed to "Sister" or "bed N" are suggested as side conversation; tap the label to change it.
  const side = u.side ?? (s.sideMode || /\b(sister|bhaiya|ward boy|bed (number )?\d+|bed (one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve))\b/i.test(text));
  const line: TranscriptLine = {
    id: `L${s.lines.length + 1}`,
    speaker: u.speaker ?? (side ? "doctor" : guessSpeaker(text, s.lines)),
    channel: side ? "side" : "consult",
    text, raw: raw !== text ? raw : undefined,
    words: scoreWords(text, u.conf, u.lowConf, u.alts, known),
    at: Date.now(),
  };
  applyLines([...s.lines, line], line.id);
  await repo.saveDraft(draftEncounter(patient, S().lines));
}

function applyLines(lines: TranscriptLine[], source: string) {
  const s = S();
  const meta = { patientId: s.patientId ?? "", encounterId: s.encounterId ?? "", threshold: s.settings.threshold };
  // The live draft runs through the same grounding + safety layer as the final note.
  const draft = groundNote(simulateNote(lines, meta), lines, meta);
  patch({ lines, draft, changes: [...s.changes, ...diffDraft(s.draft, draft, source)] });
}

/** Touch fallbacks on the transcript: relabel a speaker, mark side conversation, correct a word. */
export async function editLine(id: string, change: Partial<Pick<TranscriptLine, "speaker" | "channel" | "text">>) {
  const s = S();
  const lines = s.lines.map((l) => {
    if (l.id !== id) return l;
    const next = { ...l, ...change };
    if (change.text) next.words = scoreWords(change.text, 1);
    return next;
  });
  applyLines(lines, id);
  const patient = await currentPatient();
  if (patient && s.encounterId) await repo.saveDraft(draftEncounter(patient, lines));
}

async function pause() {
  if (S().mode !== "consulting") return;
  patch({ mode: "paused" });
  tick();
  await say("paused");
}
async function resume() {
  if (S().mode !== "paused") return;
  patch({ mode: "consulting" });
  if (S().mic !== "open") await startMic("open");
  await say("resumed");
}
async function sideMode(on: boolean) {
  if (S().mode !== "consulting") return say("not_understood");
  patch({ sideMode: on });
  const p = await currentPatient();
  await (on ? say("side_on") : say("side_off", { name: p?.name ?? "patient" }));
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function structure(lines: TranscriptLine[], patient: Patient): Promise<{ note: ConsultNote; engine: "llm" | "simulated" }> {
  const s = S();
  const meta = { patientId: patient.id, encounterId: s.encounterId!, threshold: s.settings.threshold };
  if (!isOffline()) {
    try {
      const res = await fetch("/api/structure", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Patient context helps spelling only. It is never evidence of what was said.
        body: JSON.stringify({ lines, ...meta, forceMock: s.settings.forceMock, context: [...patient.conditions, ...patient.currentMeds].join("; ") }),
        signal: AbortSignal.timeout(7000),
      });
      if (res.ok) {
        const data = (await res.json()) as { note: unknown; engine: "llm" | "simulated" };
        // Grounded again on this side: the browser never trusts a note it did not check.
        return { note: groundNote(data.note, lines, meta), engine: data.engine };
      }
    } catch {
      /* offline or slow: fall through to the simulated model on this device */
    }
  }
  return { note: groundNote(simulateNote(lines, meta), lines, meta), engine: "simulated" };
}

async function endConsult() {
  const s = S();
  if (s.mode !== "consulting" && s.mode !== "paused") return say("not_understood");
  const patient = await currentPatient();
  if (!patient) return;
  if (!s.lines.some((l) => l.channel === "consult")) {
    patch({ mode: "idle" });
    return say("nothing_said");
  }
  patch({ mode: "processing", procStep: 0, sideMode: false, interim: "" });
  await wait(450);
  patch({ procStep: 1 });
  const [{ note, engine }] = await Promise.all([structure(s.lines, patient), wait(600)]);
  patch({ procStep: 2 });
  await wait(450);
  await repo.saveDraft(draftEncounter(patient, s.lines, note, engine));
  patch({ procStep: 3, mode: "idle", draft: note });
  await ask({ kind: "review_now", transient: true, encId: s.encounterId!, title: "Review notes", readback: reply("notes_ready", lang(), { n: note.medications.length }) });
}

async function draftForEdit(): Promise<{ enc: Encounter; patient: Patient } | undefined> {
  const user = actor()!;
  if (!can(user.role, "edit_rx")) return void (await say("doctor_only"));
  const enc = await currentEnc();
  const patient = enc ? await db.patients.get(enc.patientId) : undefined;
  if (!enc || !patient) return void (await say("no_draft"));
  if (enc.status !== "draft") return void (await say("locked"));
  return { enc, patient };
}

function pickMed(enc: Encounter, text: string): Medication | undefined {
  const named = findDrugs(text).map((h) => enc.medications.find((m) => m.brand === h.drug.brand)).find(Boolean);
  if (named) return named;
  const focus = enc.medications.find((m) => m.id === S().focusMedId);
  return focus ?? (enc.medications.length === 1 ? enc.medications[0] : undefined);
}

async function editMed(text: string) {
  const ctx = await draftForEdit();
  if (!ctx) return;
  const med = pickMed(ctx.enc, text);
  if (!med) return say("which_med");
  const hit = findDrugs(text)[0];
  const parts = parseMedParts(text, drugByBrand(med.brand), hit ? text.slice(hit.index, hit.index + hit.length) : undefined);
  const changed = Object.fromEntries(Object.entries(parts).filter(([, v]) => v !== undefined));
  // Ask for only the part that was unclear, never the whole sentence.
  if (!Object.keys(changed).length) return say("repeat_part", { part: /freq|baar|times/i.test(text) ? "frequency" : /din|day|week/i.test(text) ? "duration" : "dose" });
  const next: Medication = { ...med, ...changed };
  const label = parts.strength ? "dose change" : parts.frequency ? "frequency change" : parts.duration ? "duration change" : "timing change";
  patch({ focusMedId: med.id });
  await ask({ kind: "med_edit", encId: ctx.enc.id, medId: med.id, med: next, patientId: ctx.patient.id, label, title: `${repo.medText(med)} → ${repo.medText(next)}`, readback: reply("confirm_q", lang(), { line: medLine(next, lang()) }) });
}

async function addMed(text: string, alts: string[]) {
  const ctx = await draftForEdit();
  if (!ctx) return;
  const body = text.replace(/^(add|aur|plus)\b\s*/i, "").replace(/\badd (karo|kar do)$/i, "").trim();
  const hit = findDrugs(body)[0];
  const spokenBrand = hit ? body.slice(hit.index, hit.index + hit.length) : body.split(/\s+/).find((w) => /^[a-z]{3,}$/i.test(w));
  if (!spokenBrand) return say("repeat_part", { part: "medicine name" });
  const brand = hit?.drug.brand ?? spokenBrand[0].toUpperCase() + spokenBrand.slice(1);
  const med: Medication = { id: uid("M"), brand, generic: hit?.drug.generic, ...parseMedParts(body, hit?.drug, spokenBrand), flags: [], source: [] };
  // Sound-alike drugs are never resolved silently, whatever the patient's history says.
  const partner = lasaPartner(brand) ?? alts.flatMap((a) => findDrugs(a)).map((h) => h.drug.brand).find((b) => b !== brand && lasaPartner(b) === brand);
  if (partner) {
    return ask({ kind: "lasa", encId: ctx.enc.id, med, patientId: ctx.patient.id, options: [brand, partner], title: `Sound-alike: ${brand} or ${partner}`, readback: reply("lasa", lang(), { a: brand, b: partner }) });
  }
  await ask({ kind: "med_add", encId: ctx.enc.id, med, patientId: ctx.patient.id, label: `added ${brand}`, title: `Add ${repo.medText(med)}`, readback: reply("confirm_q", lang(), { line: medLine(med, lang()) }) });
}

async function removeMed(text: string) {
  const ctx = await draftForEdit();
  if (!ctx) return;
  const med = pickMed(ctx.enc, text);
  if (!med) return say("which_med");
  const name = [med.brand, med.strength?.replace(/\s*mg$/, "")].filter(Boolean).join(" ");
  await ask({ kind: "med_remove", encId: ctx.enc.id, medId: med.id, patientId: ctx.patient.id, label: `removed ${med.brand}`, title: `Remove ${repo.medText(med)}`, readback: reply("remove_q", lang(), { name }) });
}

async function addFollowUp(interval: string) {
  const ctx = await draftForEdit();
  if (!ctx) return;
  const days = interval.includes("month") ? parseInt(interval) * 30 : interval.includes("year") ? parseInt(interval) * 365 : parseInt(interval);
  const date = fmtDayMonth(new Date(Date.now() + days * 86400_000));
  await ask({ kind: "followup", encId: ctx.enc.id, patientId: ctx.patient.id, followUp: { interval, date }, label: "follow-up", title: `Follow-up on ${date}`, readback: reply("followup_q", lang(), { date }) });
}

async function addInvestigation(tests: string[]) {
  const ctx = await draftForEdit();
  if (!ctx) return;
  const list = tests.length > 1 ? `${tests.slice(0, -1).join(", ")} and ${tests[tests.length - 1]}` : tests[0];
  await ask({ kind: "investigation", encId: ctx.enc.id, patientId: ctx.patient.id, tests, label: "investigation", title: `Add ${list}`, readback: reply("tests_q", lang(), { tests: list }) });
}

/** Touch path for a flag chip: runs the same read-back as the voice path. */
export async function resolveFlag(medId: string) {
  const ctx = await draftForEdit();
  const med = ctx?.enc.medications.find((m) => m.id === medId);
  if (!ctx || !med) return;
  patch({ focusMedId: medId });
  const partner = lasaPartner(med.brand);
  if (med.flags.includes("LASA") && partner) {
    return ask({ kind: "lasa", encId: ctx.enc.id, medId, med, patientId: ctx.patient.id, options: [med.brand, partner], title: `Sound-alike: ${med.brand} or ${partner}`, readback: reply("lasa", lang(), { a: med.brand, b: partner }) });
  }
  if (med.flags.includes("MISSING_FREQUENCY") && !med.pendingChange) return say("ask_frequency", { name: med.brand });
  const next: Medication = med.pendingChange ? { ...med, [med.pendingChange.field]: med.pendingChange.to } : med;
  await ask({ kind: "med_edit", encId: ctx.enc.id, medId, med: next, patientId: ctx.patient.id, label: "medicine check", title: repo.medText(next), readback: reply("confirm_q", lang(), { line: medLine(next, lang()) }) });
}

/** Keeps the first dictated value and drops the later change. Tap only, logged. */
export async function keepOriginal(medId: string) {
  const ctx = await draftForEdit();
  const med = ctx?.enc.medications.find((m) => m.id === medId);
  if (!ctx || !med?.pendingChange) return;
  const next = { ...med, pendingChange: undefined };
  next.flags = medFlags(next, { confirmed: false }).filter((f) => f !== "CHANGED_IN_CONSULT");
  await repo.changeDraft(ctx.enc.id, (enc) => {
    if (enc.note) enc.note.medications = enc.note.medications.map((m) => (m.id === medId ? next : m));
  }, confirmation("touch"), { action: "Kept original dose", field: med.brand, oldValue: "", newValue: repo.medText(next) }, ctx.patient);
}

async function approveRx(method: Method) {
  const user = actor()!;
  const enc = await currentEnc();
  const patient = enc ? await db.patients.get(enc.patientId) : undefined;
  // Blocked on the voice path too, not only on the button.
  if (!can(user.role, "approve_rx")) {
    await repo.logEvent(user, { patient, action: "Approval refused", field: "prescription", oldValue: "", newValue: "nurse cannot approve", method, status: "refused" });
    return say("nurse_forbidden");
  }
  if (!enc || !patient) return say("no_draft");
  if (enc.status !== "draft") return say("locked");
  const block = approvalBlock(enc.medications);
  if (block) return say("resolve_first", { reason: block, n: enc.medications.filter((m) => m.flags.length).length });
  const n = enc.medications.length;
  await ask({
    kind: "approve", encId: enc.id, patientId: patient.id, title: `Approve prescription · ${n} medicines`,
    readback: n ? reply("approve_q", lang(), { n, name: patient.name }) : reply("raw", lang(), { en: `Approve notes for ${patient.name} with no medicines? Say Haan.` }),
  });
}

async function reviseRx() {
  const user = actor()!;
  if (!can(user.role, "approve_rx")) return say("nurse_forbidden");
  const enc = await currentEnc();
  if (!enc || enc.status !== "approved") return say("approve_first");
  await ask({ kind: "revise", encId: enc.id, patientId: enc.patientId, title: "Revise prescription (creates v2)", readback: reply("revise_q", lang()) });
}

async function printRx() {
  const enc = await currentEnc();
  if (!enc || enc.status !== "approved") return say("approve_first");
  if (!path.startsWith("/review")) navigate(`/review/${enc.id}`);
  await say("printing");
  setTimeout(() => window.print(), 300);
}

/** Patient instructions, read in the chosen language. One short sentence per medicine. */
async function readIn(to: Lang) {
  const enc = await currentEnc();
  if (!enc?.medications.length) return say("no_draft");
  const lines = enc.medications.map((m) => medLine(m, to));
  const follow = enc.note?.followUp?.interval ? (to === "hi" ? `${enc.note.followUp.interval.replace(/days?/, "दिन").replace(/months?/, "महीने")} बाद दोबारा दिखाएँ` : `Review after ${enc.note.followUp.interval}`) : "";
  const text = [...lines, follow].filter(Boolean).join(to === "hi" ? "। " : ". ") + (to === "hi" ? "।" : ".");
  await sayText(text, to);
}

async function loadData(patient: Patient) {
  const [encounters, reports, vitals] = await Promise.all([
    db.encounters.where("patientId").equals(patient.id).toArray(),
    db.reports.where("patientId").equals(patient.id).toArray(),
    db.vitals.where("patientId").equals(patient.id).toArray(),
  ]);
  return { patient, encounters, reports, vitals };
}

async function queryTrend(slots: Record<string, string>, question: string) {
  const patient = await currentPatient();
  if (!patient) return say("patient_first");
  const metric = METRICS.find((m) => m.key === slots.metric)!;
  const answer = answerTrend(metric, Number(slots.months) || 6, await loadData(patient), lang(), slots.latest === "1");
  patch({ answer: { ...answer, patientId: patient.id, question } });
  if (!path.startsWith(`/patients/${patient.id}`)) navigate(`/patients/${patient.id}`);
  await sayText(answer.text);
}

async function queryFact(topic: string, question: string) {
  const patient = await currentPatient();
  if (!patient) return say("patient_first");
  const answer = answerFact(topic, await loadData(patient), lang());
  patch({ answer: { ...answer, patientId: patient.id, question } });
  if (!path.startsWith(`/patients/${patient.id}`)) navigate(`/patients/${patient.id}`);
  await sayText(answer.text);
}

async function recordVitals(text: string) {
  const user = actor()!;
  if (!can(user.role, "record_vitals")) return say("not_understood");
  const patient = await currentPatient();
  if (!patient) return say("patient_first");
  const readings = parseVitals(text);
  const bad = implausible(readings);
  if (bad) return say("repeat_part", { part: VITAL_NAME[bad] });
  if (user.role === "nurse" && path !== "/nurse") navigate("/nurse");
  await ask({ kind: "vitals", patientId: patient.id, readings, title: repo.vitalsText(readings), readback: reply("vitals_q", lang(), { line: vitalsLine(readings, lang()) }) });
}

async function recordObservation(kind: "observation" | "med_given", text: string) {
  const user = actor()!;
  const patient = await currentPatient();
  if (!patient) return say("patient_first");
  if (kind === "med_given" && !can(user.role, "record_med_given")) return say("nurse_only");
  const clean = stripFillers(normalize(text));
  await ask({ kind: "observation", obsKind: kind, text: clean, patientId: patient.id, title: clean, readback: reply("obs_q", lang(), { line: clean.replace(/\.$/, "") }) });
}

async function whatsPending() {
  const s = S();
  if (s.pending) return sayText(s.pending.readback);
  if (!s.tray.length) return say("nothing_pending");
  await reopenTray(s.tray[0].id);
}

async function undo(method: Method) {
  const last = undoStack.pop();
  if (!last) return say("nothing_undo");
  try {
    await last.run(method);
    tick();
    await say("undone", { what: last.what });
  } catch (err) {
    await sayText((err as Error).message.replace(/^Refused: /, ""));
  }
}

async function whisper(on: boolean) {
  S().setSettings({ whisper: on });
  meter.setWhisper(on);
  if (on) stopSpeaking();
  await say(on ? "whisper_on" : "whisper_off");
}

/** "No, 500 mg" while a read-back is waiting: treat it as a correction, read back again. */
async function correctPending(rest: string): Promise<boolean> {
  const p = S().pending!;
  const text = normalize(rest.replace(/^(no|nahi|nahin|not)\b[,\s]*/i, ""));
  if ((p.kind === "med_edit" || p.kind === "med_add") && p.med) {
    const parts = Object.fromEntries(Object.entries(parseMedParts(text, drugByBrand(p.med.brand))).filter(([, v]) => v !== undefined));
    if (!Object.keys(parts).length || findDrugs(text).some((h) => h.drug.brand !== p.med!.brand)) return false;
    const med = { ...p.med, ...parts };
    await ask({ ...p, id: undefined, med, title: repo.medText(med), readback: reply("confirm_q", lang(), { line: medLine(med, lang()) }) }, { replaces: true });
    return true;
  }
  if (p.kind === "vitals" && p.readings) {
    const fresh = parseVitals(text);
    if (!fresh.length) return false;
    const readings = [...p.readings.filter((r) => !fresh.some((f) => f.kind === r.kind)), ...fresh];
    const bad = implausible(readings);
    if (bad) {
      await say("repeat_part", { part: VITAL_NAME[bad] });
      return true;
    }
    await ask({ ...p, id: undefined, readings, title: repo.vitalsText(readings), readback: reply("vitals_q", lang(), { line: vitalsLine(readings, lang()) }) }, { replaces: true });
    return true;
  }
  return false;
}

/** Restores an interrupted consultation after a reload: the transcript was autosaved. */
export function restoreConsult(enc: Encounter) {
  if (S().lines.length || !enc.lines?.length || enc.status !== "draft" || enc.note) return;
  patch({ mode: "paused", startedAt: new Date(enc.date).getTime(), encounterId: enc.id, patientId: enc.patientId });
  applyLines(enc.lines, enc.lines[enc.lines.length - 1].id);
  patch({ changes: [] });
}

export function setOffline(simulate: boolean) {
  S().setSettings({ simulateOffline: simulate });
  if (!simulate) {
    patch({ toldOffline: false });
    void syncNow();
  }
}

/** Touch path for opening a patient: picking a row is itself the explicit choice. */
export function openPatientTouch(id: string) {
  const s = S();
  clearTimeout(confirmTimer);
  patch({ patientId: id, answer: null, disambig: null, focusMedId: null, pending: s.pending?.transient ? null : s.pending });
  navigate(actor()?.role === "nurse" ? "/nurse" : `/patients/${id}`);
}

export function signOut() {
  stt.stop();
  meter.stop();
  undoStack.length = 0;
  patch({ user: null, mic: "off", mode: "idle", patientId: null, encounterId: null, pending: null, lines: [], draft: null, answer: null });
  navigate("/");
}
