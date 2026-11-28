// The voice engine. Every utterance, spoken or typed, enters at
// handleUtterance() and is routed in this order:
//   1. an answer to a pending confirmation,
//   2. a command (during a consultation only when it starts with "Cura"),
//   3. otherwise a line of the consultation transcript.
// Nothing clinical is saved here without a Confirmation from the clinician.

import { db } from "@/lib/db/dexie";
import { approveEncounter, audit, confirmMedicine, findPatients, saveDraft, saveVitals, startEncounter, todaysPatients, type Actor } from "@/lib/db/repos";
import { answerTrend, type HistoryQuery } from "@/lib/history/trends";
import { structureSimulated, type StructureResponse } from "@/lib/llm/structure";
import { findDrugs, lookupDrug, parseDose, parseMedicines, matchTable, FREQUENCIES } from "@/lib/safety/drugs";
import { applySafety, buildFlags, openFlags, readBack } from "@/lib/safety/policy";
import { normalise, uid } from "@/lib/text";
import { hasVitals, vitalsReadBack, vitalsSpoken, type ParsedVitals } from "@/lib/vitals/parse";
import { guessSpeaker, parseChoice, parseCommand, parseYesNo, stripWake, type Intent } from "@/voice/commands";
import { USERS, useSession, type Pending } from "@/voice/session";
import { stt } from "@/voice/stt";
import { chime, speak, stopSpeaking } from "@/voice/tts";
import { startMeter, stopMeter } from "@/voice/meter";
import { enqueueSync } from "@/lib/sync/queue";
import type { Confirmation, Encounter, Medicine, Patient } from "@/types";

type Source = "voice" | "typed";

const S = () => useSession.getState();
const set = (patch: Parameters<ReturnType<typeof useSession.getState>["set"]>[0]) => S().set(patch);
const actor = (): Actor => ({ name: USERS[S().role], role: S().role });
const confirmation = (by: "voice" | "tap"): Confirmation => ({ by, at: new Date().toISOString() });

let navigate: (path: string) => void = () => {};
export function setNavigator(fn: (path: string) => void) {
  navigate = fn;
}

// ---------- speaking ----------

/** Cura's reply: on screen always, spoken unless muted. Hindi when asked for and available. */
export function say(en: string, hi?: string): Promise<void> {
  const s = S();
  const useHi = s.replyLang === "hi-IN" && Boolean(hi);
  const text = useHi ? hi! : en;
  set({ reply: { text, en, hi, at: Date.now() } });
  if (s.muted) return Promise.resolve();
  return speak(text, useHi ? "hi-IN" : "en-IN");
}

let savedTimer: number | undefined;
function flashSaved() {
  set({ savedFlash: true });
  window.clearTimeout(savedTimer);
  savedTimer = window.setTimeout(() => set({ savedFlash: false }), 2500);
}

// ---------- confirmations ----------

let confirmTimer: number | undefined;

function clearPending() {
  window.clearTimeout(confirmTimer);
  set({ pending: null });
}

/**
 * An unanswered question that is about to be replaced goes to the
 * "Awaiting confirmation" tray, still unsaved, so it can be answered later.
 */
function shelve(p: Pending | null) {
  if (!p?.trayLabel || !p.onYes) return;
  if (p.tag === "vitals") vitalsDraft = null;
  set({ tray: [...(S().tray ?? []).filter((t) => t.id !== p.id), { ...p, timedOut: true }] });
}

/** Asks and waits. After 10 s of silence the item is marked "awaiting"; it is never auto-confirmed. */
async function ask(p: Omit<Pending, "id" | "timedOut">, hi?: string) {
  window.clearTimeout(confirmTimer);
  shelve(S().pending);
  const pending: Pending = { ...p, id: uid("ask"), timedOut: false };
  set({ pending });
  await say(p.prompt, hi);
  confirmTimer = window.setTimeout(() => {
    const cur = S().pending;
    if (cur?.id === pending.id) set({ pending: { ...cur, timedOut: true } });
  }, 10000);
}

/** Tap equivalents of the spoken answers. */
export async function answerYes(by: "voice" | "tap" = "tap") {
  const p = S().pending;
  if (!p?.onYes) return;
  clearPending();
  await p.onYes(by);
}

export async function answerNo() {
  const p = S().pending;
  if (!p) return;
  clearPending();
  if (p.onNo) await p.onNo();
  else await say("Cancelled. Not saved.", "रद्द किया। सेव नहीं हुआ।");
}

export async function answerChoice(option: string) {
  const p = S().pending;
  if (!p?.onChoice) return;
  clearPending();
  await p.onChoice(option);
}

/** Re-asks the oldest unanswered item in the tray ("What's pending?"). */
export async function askPending(id?: string) {
  const tray = S().tray ?? [];
  const item = id ? tray.find((t) => t.id === id) : tray[0];
  if (!item) return say("Nothing is pending.", "कुछ भी बाकी नहीं है।");
  set({ tray: tray.filter((t) => t.id !== item.id) });
  const { prompt, kind, options, onYes, onNo, onChoice, onValue, trayLabel, tag } = item;
  if (tray.length > 1 && !id) await say(`${tray.length} items pending. First one.`, `${tray.length} चीज़ें बाकी हैं। पहली।`);
  await ask({ prompt, kind, options, onYes, onNo, onChoice, onValue, trayLabel, tag });
}

/** Tap on "Confirm" in the tray. The tray shows the full read-back next to the button. */
export async function confirmFromTray(id: string) {
  const tray = S().tray ?? [];
  const item = tray.find((t) => t.id === id);
  if (!item?.onYes) return;
  set({ tray: tray.filter((t) => t.id !== id) });
  await item.onYes("tap");
}

export async function discardFromTray(id: string) {
  const tray = S().tray ?? [];
  const item = tray.find((t) => t.id === id);
  if (!item) return;
  set({ tray: tray.filter((t) => t.id !== id) });
  await audit(actor(), { action: "confirmation.discard", patientId: S().patient?.id, detail: `Discarded without saving: ${item.trayLabel}` });
  await say("Discarded. Not saved.", "हटा दिया। सेव नहीं हुआ।");
}

async function answerPending(text: string, source: Source) {
  const p = S().pending!;
  if (p.kind === "yesno") {
    const yn = parseYesNo(text);
    if (yn === "yes") return answerYes(source === "voice" ? "voice" : "tap");
    if (yn === "no") return answerNo();
    // A command instead of an answer ("change dose to 500 mg"): the question lapses unsaved.
    const intent = parseCommand(text);
    if (intent) {
      shelve(p);
      clearPending();
      return run(intent, source);
    }
    return say("Please say Haan or Nahi.", "कृपया हाँ या नहीं कहिए।");
  }
  if (p.kind === "choice") {
    const choice = parseChoice(text, p.options ?? []);
    if (choice) return answerChoice(choice);
    if (parseYesNo(text) === "no") return answerNo();
    return say(`Please say ${(p.options ?? []).join(" or ")}.`);
  }
  if (p.kind === "value" && p.onValue) {
    if (parseYesNo(text) === "no") return answerNo();
    const ok = await p.onValue(text);
    if (!ok) await say("Please repeat that part.", "कृपया वह हिस्सा दोबारा कहिए।");
  }
}

// ---------- mic ----------

export function startMic() {
  const s = S();
  // Demo mode: the scenario player feeds the pipeline; the mic only drives the level ring
  // (and, in voice-keyed mode, tells the player when the presenter stopped talking).
  if (s.demo) {
    set({ micOn: true, error: null, paused: false });
    chime(true);
    void startMeter();
    return;
  }
  if (!stt.supported) {
    set({ sttSupported: false, error: "Speech recognition needs Chrome or Edge. Type your words below instead." });
    return;
  }
  set({ micOn: true, error: null, paused: false });
  chime(true);
  void startMeter();
  stt.start(s.lang, {
    onInterim: (text) => set({ interim: text }),
    onFinal: (text, confidence) => {
      set({ interim: "" });
      void handleUtterance(text, confidence, "voice");
    },
    onError: (kind) => {
      if (kind === "mic-denied") set({ micOn: false, error: "Microphone is blocked. Allow it in the address bar, or type instead." });
      if (kind === "network") set({ error: "Speech service unreachable. Check the connection, or type instead." });
      if (kind === "unsupported") set({ micOn: false, sttSupported: false });
    },
    onStateChange: (listening) => set({ listening }),
  });
}

export function stopMic() {
  stt.stop();
  stopMeter();
  stopSpeaking();
  chime(false);
  set({ micOn: false, listening: false, interim: "" });
}

export function toggleMic() {
  if (S().micOn) stopMic();
  else startMic();
}

export function setLang(lang: "en-IN" | "hi-IN") {
  set({ lang });
  if (S().micOn) {
    stt.stop();
    startMic();
  }
}

/** Asks the server which model is in use, once. */
export async function loadStatus() {
  if (S().model) return;
  try {
    const res = await fetch("/api/status");
    const data = (await res.json()) as { model: string };
    set({ model: data.model });
  } catch {
    set({ model: "simulated" });
  }
}

// ---------- routing ----------

export async function handleUtterance(text: string, confidence = 1, source: Source = "typed") {
  const clean = text.trim();
  if (!clean) return;
  const s = S();
  const { addressed, rest } = stripWake(clean);

  if (addressed && !rest) {
    chime(true);
    await say("Yes?", "जी?");
    return;
  }

  if (s.paused) {
    const intent = parseCommand(clean);
    if (intent?.type === "resume") await run(intent, source);
    return; // everything else is ignored while paused
  }

  if (s.pending) return answerPending(clean, source);

  if (s.consulting) {
    if (addressed) {
      const intent = parseCommand(clean);
      if (intent) return run(intent, source);
      return say("Command not recognised. Nothing changed.", "कमांड समझ नहीं आया। कुछ नहीं बदला।");
    }
    return addLine(clean, confidence);
  }

  const intent = parseCommand(clean);
  if (intent) return run(intent, source);

  // Last resort for a question the rules could not parse: let the LLM map it to a records query.
  if (s.patient && s.model && s.model !== "simulated" && clean.split(" ").length >= 3) {
    const query = await askLlmForQuery(clean);
    if (query) return historyAnswer(query);
  }
  await say(s.patient ? "Sorry, I didn't catch that." : "Sorry, I didn't catch that. Say open, then the patient's name.", "माफ़ कीजिए, समझ नहीं आया।");
}

async function askLlmForQuery(question: string): Promise<HistoryQuery | null> {
  try {
    const res = await fetch("/api/history", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question }) });
    const data = (await res.json()) as { query: HistoryQuery | null };
    return data.query;
  } catch {
    return null;
  }
}

async function run(intent: Intent, source: Source): Promise<void> {
  const s = S();
  switch (intent.type) {
    case "open-patient":
      return openPatient(intent.name);
    case "start-consultation":
      return startConsultation();
    case "end-consultation":
      return endConsultation();
    case "next-patient":
      return nextPatient();
    case "set-role":
      set({ role: intent.role });
      if (intent.role === "nurse") navigate("/nurse");
      return say(intent.role === "nurse" ? "Nurse mode." : "Doctor mode.", intent.role === "nurse" ? "नर्स मोड।" : "डॉक्टर मोड।");
    case "go":
      return go(intent.to);
    case "vitals":
      return recordVitals(intent.vitals);
    case "history-question":
      return historyAnswer(intent.query);
    case "change-dose":
    case "change-frequency":
    case "change-duration":
      return editMedicine(intent);
    case "remove-medicine":
      return removeMedicine(intent.drug);
    case "add-medicine":
      return addMedicine(intent.text);
    case "approve":
      return approve(source === "voice" ? "voice" : "tap");
    case "print":
      await say("Printing prescription.", "प्रिस्क्रिप्शन प्रिंट हो रहा है।");
      window.setTimeout(() => window.print(), 400);
      return;
    case "read-hindi":
      set({ replyLang: "hi-IN" });
      return s.reply?.hi ? say(s.reply.en, s.reply.hi) : say("Replies will be in Hindi where available.", "अब जवाब हिंदी में मिलेंगे।");
    case "read-english":
      set({ replyLang: "en-IN" });
      return say(s.reply?.en ?? "Replies will be in English.");
    case "repeat":
      return s.reply ? say(s.reply.en, s.reply.hi) : say("Nothing to repeat.");
    case "undo":
      return undo();
    case "pause":
      set({ paused: true });
      return say("Paused. Say Cura, resume.", "रुका हुआ है।");
    case "resume":
      set({ paused: false, sideMode: false });
      return say("Resumed. I'm listening.", "फिर से सुन रहा हूँ।");
    case "side-on":
      set({ sideMode: true });
      return say("Side conversation. Not in notes. Say Cura, resume.");
    case "edit-approved":
      return reopenApproved();
    case "pending":
      return askPending();
    case "fact-question":
      return factAnswer(intent.topic);
  }
}

async function go(to: "dashboard" | "nurse" | "audit" | "history" | "review") {
  const s = S();
  if (to === "dashboard") {
    navigate("/");
    return say("Dashboard.", "डैशबोर्ड।");
  }
  if (to === "audit") {
    navigate("/audit");
    return say("Audit log.");
  }
  if (to === "nurse") {
    navigate("/nurse");
    return say("Nurse observations.");
  }
  if (to === "history") {
    if (!s.patient) return say("Open a patient first.", "पहले मरीज़ खोलिए।");
    navigate(`/patients/${s.patient.id}`);
    return say(`History for ${s.patient.name}.`);
  }
  if (to === "review") {
    if (!s.enc || s.enc.status === "recording") return say("No notes to review yet.");
    navigate(`/review/${s.enc.id}`);
    return reviewNext();
  }
}

// ---------- patients ----------

const sexWord = (p: Patient) => (p.sex === "M" ? "male" : "female");
const sexWordHi = (p: Patient) => (p.sex === "M" ? "पुरुष" : "महिला");

async function openPatient(spokenName: string) {
  if (S().consulting) return say("End this consultation first.", "पहले यह कंसल्टेशन खत्म कीजिए।");
  const matches = await findPatients(spokenName);
  if (matches.length === 0) return say("Patient not found in records.", "यह मरीज़ रिकॉर्ड में नहीं मिला।");
  if (matches.length === 1) return askIdentity(matches[0]);

  const count = ["Two", "Three", "Four", "Five"][matches.length - 2] ?? String(matches.length);
  await ask({
    kind: "value",
    prompt: `${count} patients named ${matches[0].name}. Age or patient ID?`,
    options: matches.map((p) => `${p.id}, age ${p.age}`),
    onValue: async (text) => {
      const norm = normalise(text);
      const nums = norm.match(/\d+/g)?.map(Number) ?? [];
      let pick = matches.find((p) => nums.includes(p.age) || nums.includes(Number(p.id.replace(/\D/g, ""))));
      if (!pick) {
        const choice = parseChoice(text, matches.map((p) => p.id));
        pick = matches.find((p) => p.id === choice);
      }
      if (!pick) return false;
      clearPending();
      await askIdentity(pick);
      return true;
    },
  });
}

/** Tap equivalent: a row on the dashboard. Still asks the identity question. */
export async function openPatientById(id: string) {
  if (S().consulting) return say("End this consultation first.");
  const p = await db.patients.get(id);
  if (p) await askIdentity(p);
}

async function askIdentity(p: Patient) {
  await ask(
    {
      kind: "yesno",
      prompt: `${p.name}, ${p.age}, ${sexWord(p)}. Correct?`,
      onYes: async () => {
        set({ patient: p, enc: null, focusMedId: null, declined: [], highlight: [], undoStack: [] });
        await audit(actor(), { action: "patient.open", patientId: p.id, detail: `Opened ${p.name} (${p.id})` });
        if (S().role === "nurse") {
          navigate("/nurse");
          await say("Opened. Say the vitals.", "खुल गया। वाइटल्स बोलिए।");
        } else {
          navigate(`/consult/${p.id}`);
          await say("Opened. Say start consultation.", "खुल गया। स्टार्ट कंसल्टेशन कहिए।");
        }
      },
      onNo: () => say("Okay. Say the name again.", "ठीक है। नाम दोबारा बोलिए।"),
    },
    `${p.nameHi ?? p.name}, ${p.age}, ${sexWordHi(p)}। सही है?`,
  );
}

async function nextPatient() {
  if (S().consulting) return say("End this consultation first.");
  const list = await todaysPatients();
  if (!list.length) return say("No patients on today's list.");
  const cur = S().patient;
  const at = cur ? list.findIndex((p) => p.id === cur.id) : -1;
  const next = list[at + 1];
  if (!next) return say("No more patients on today's list.", "आज की लिस्ट में और मरीज़ नहीं हैं।");
  return askIdentity(next);
}

// ---------- consultation ----------

export async function startConsultation() {
  const s = S();
  if (s.role !== "doctor") return say("Only a doctor can start a consultation.");
  if (!s.patient) return say("Open a patient first.", "पहले मरीज़ खोलिए।");
  if (s.consulting) return say("Consultation is already running.");
  const enc = await startEncounter(s.patient, actor());
  set({ enc, consulting: true, sideMode: false, focusMedId: null, declined: [], highlight: [], undoStack: [] });
  navigate(`/consult/${s.patient.id}`);
  await say("Consultation started. I'm listening.", "कंसल्टेशन शुरू। मैं सुन रहा हूँ।");
}

/** Set by the demo scenario player: who said the next line and how sure each word was. */
type LineHint = { speaker?: Encounter["transcript"][number]["speaker"]; words?: Encounter["transcript"][number]["words"] };
let lineHint: LineHint | null = null;
export function setLineHint(hint: LineHint | null) {
  lineHint = hint;
}

let structureTimer: number | undefined;
let wordsSinceStructure = 0;
let structureSeq = 0;

async function addLine(text: string, confidence: number) {
  const s = S();
  if (!s.enc) return;
  const idx = s.enc.transcript.length;
  const hint = lineHint;
  lineHint = null;
  const speaker = s.sideMode ? ("side" as const) : (hint?.speaker ?? guessSpeaker(text));
  const line = { idx, text, speaker, confidence, at: Date.now(), ...(hint?.words ? { words: hint.words } : {}) };
  const enc: Encounter = { ...s.enc, transcript: [...s.enc.transcript, line] };
  set({ enc });
  void saveDraft(enc); // never lose what was said
  if (line.speaker === "side") return;

  wordsSinceStructure += text.split(/\s+/).length;
  window.clearTimeout(structureTimer);
  // The simulated model is instant; a real LLM is called less often (rate limits).
  const usingLlm = s.model !== null && s.model !== "simulated";
  if (wordsSinceStructure >= 40) void structureNow();
  else structureTimer = window.setTimeout(() => void structureNow(), usingLlm ? 6000 : 700);
}

/** Tap on a speaker label cycles it; the note is rebuilt because "side" lines are excluded. */
export async function setSpeaker(idx: number, speaker: Encounter["transcript"][number]["speaker"]) {
  const s = S();
  if (!s.enc || s.enc.status === "approved") return;
  const enc = { ...s.enc, transcript: s.enc.transcript.map((l) => (l.idx === idx ? { ...l, speaker } : l)) };
  set({ enc });
  await saveDraft(enc);
  if (s.consulting) await structureNow();
}

async function fetchStructure(enc: Encounter, allergies: string[]): Promise<StructureResponse> {
  try {
    const res = await fetch("/api/structure", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lines: enc.transcript, allergies }),
    });
    if (!res.ok) throw new Error(String(res.status));
    return (await res.json()) as StructureResponse;
  } catch {
    // Offline or server down: the same rule parser runs in the browser.
    return structureSimulated(enc.transcript, allergies, "server unreachable");
  }
}

async function structureNow() {
  const start = S();
  if (!start.enc || start.enc.transcript.length === 0) return;
  window.clearTimeout(structureTimer);
  wordsSinceStructure = 0;
  const seq = ++structureSeq;
  set({ structuring: true });
  const result = await fetchStructure(start.enc, start.patient?.allergies ?? []);
  const s = S();
  // A newer call has started, or the encounter changed: this result is stale.
  if (seq !== structureSeq || !s.enc || s.enc.id !== start.enc.id) return;

  const changes = [...(s.enc.changes ?? [])];
  for (const [field, items] of Object.entries(result.note)) {
    for (const item of items) {
      if (item.changedFrom && !changes.some((c) => c.field === field && c.newValue === item.text)) {
        changes.push({ field, oldValue: item.changedFrom, newValue: item.text, at: new Date().toISOString() });
      }
    }
  }
  // Keep medicine ids stable across re-structuring so the screen does not jump.
  const medicines = result.medicines.map((m) => {
    const prev = s.enc!.medicines.find((p) => p.name === m.name);
    return prev ? { ...m, id: prev.id } : m;
  });
  const enc: Encounter = { ...s.enc, note: result.note, medicines, notHeard: result.notHeard, model: result.model, changes };
  set({ enc, structuring: false, model: result.fallbackReason ? s.model : result.model });
  void saveDraft(enc);
}

export async function endConsultation() {
  const s = S();
  if (!s.consulting || !s.enc) return say("No consultation is running.");
  set({ consulting: false, sideMode: false, busy: true, interim: "" });
  await structureNow();
  const enc: Encounter = { ...S().enc!, status: "review" };
  set({ enc, busy: false, structuring: false });
  await saveDraft(enc);
  await audit(actor(), { action: "encounter.end", patientId: enc.patientId, resourceId: enc.id, detail: `Consultation ended; ${enc.transcript.length} lines, ${enc.medicines.length} medicines drafted` });

  const n = enc.medicines.length;
  const count = n === 0 ? "No medicines" : n === 1 ? "One medicine" : `${["Two", "Three", "Four", "Five", "Six"][n - 2] ?? n} medicines`;
  await ask(
    {
      kind: "yesno",
      prompt: `Notes ready. ${count} drafted. Review now?`,
      onYes: async () => {
        navigate(`/review/${enc.id}`);
        await reviewNext();
      },
      onNo: () => say("Okay. Say review when ready.", "ठीक है। तैयार हों तो रिव्यू कहिए।"),
    },
    `नोट्स तैयार हैं। ${n} दवाएँ ड्राफ्ट हुई हैं। अभी रिव्यू करें?`,
  );
}

// ---------- prescription review ----------

async function putEnc(enc: Encounter) {
  set({ enc });
  await saveDraft(enc);
}

function pushUndo(label: string, before: Encounter) {
  const stack = [...S().undoStack, { label, undo: async () => putEnc({ ...S().enc!, medicines: before.medicines }) }];
  set({ undoStack: stack.slice(-20) });
}

async function undo() {
  const stack = S().undoStack;
  const last = stack[stack.length - 1];
  if (!last) return say("Nothing to undo.", "अनडू करने को कुछ नहीं है।");
  if (S().enc?.status === "approved") return say("Record is approved and read-only.");
  await last.undo();
  set({ undoStack: stack.slice(0, -1) });
  await audit(actor(), { action: "edit.undo", patientId: S().enc?.patientId, resourceId: S().enc?.id, detail: `Undone: ${last.label}` });
  await say(`Undone: ${last.label}.`);
}

/** Reads back the next unconfirmed medicine, asking about anything unclear first. */
export async function reviewNext(): Promise<void> {
  const s = S();
  const enc = s.enc;
  if (!enc || enc.status === "approved") return;
  const next = enc.medicines.find((m) => m.status === "draft" && !s.declined.includes(m.id));
  if (!next) {
    const confirmed = enc.medicines.filter((m) => m.status === "confirmed").length;
    const left = enc.medicines.filter((m) => m.status === "draft").length;
    set({ focusMedId: null });
    if (left) return say(`${left} not confirmed. Say approve to save without ${left === 1 ? "it" : "them"}.`);
    return say(
      confirmed ? "All medicines confirmed. Say approve to save." : "No medicines. Say approve to save the note.",
      confirmed ? "सभी दवाएँ कन्फर्म हैं। सेव करने के लिए अप्रूव कहिए।" : "कोई दवा नहीं। नोट सेव करने के लिए अप्रूव कहिए।",
    );
  }
  return askMedicine(next);
}

async function updateMedicine(id: string, patch: Partial<Medicine>, resolve?: Medicine["flags"][number]["kind"]): Promise<Medicine> {
  const s = S();
  const enc = s.enc!;
  const cur = enc.medicines.find((m) => m.id === id)!;
  const merged: Medicine = { ...cur, ...patch };
  const kept = resolve ? cur.flags.map((f) => (f.kind === resolve ? { ...f, resolved: true } : f)) : cur.flags;
  merged.flags = buildFlags(merged, s.patient?.allergies ?? [], kept);
  await putEnc({ ...enc, medicines: enc.medicines.map((m) => (m.id === id ? merged : m)) });
  return merged;
}

async function askMedicine(med: Medicine): Promise<void> {
  set({ focusMedId: med.id, highlight: med.sources });

  // 1. Sound-alike: never pick for the clinician.
  const alike = med.flags.find((f) => f.kind === "soundalike" && !f.resolved);
  if (alike?.options) {
    return ask({
      kind: "choice",
      prompt: alike.message,
      options: alike.options,
      onChoice: async (option) => {
        const entry = lookupDrug(option);
        // If the other drug was meant, its strengths differ: the heard dose is re-checked by buildFlags.
        const updated = await updateMedicine(med.id, { name: entry?.name ?? option }, "soundalike");
        await audit(actor(), { action: "medicine.clarify", patientId: S().enc!.patientId, resourceId: S().enc!.id, detail: `Sound-alike resolved by clinician`, oldValue: alike.options!.join(" / "), newValue: updated.name });
        await askMedicine(updated);
      },
      onNo: async () => {
        set({ declined: [...S().declined, med.id] });
        await say(`${med.name} not saved.`);
        await reviewNext();
      },
    });
  }

  // 2. Missing details: ask for that part only.
  const gap = openFlags(med)[0];
  if (gap) {
    const what = gap.kind === "dose-missing" ? "dose" : gap.kind === "unit-missing" ? "unit" : "frequency";
    return ask({
      kind: "value",
      prompt: `${med.name}: please say the ${what}.`,
      onValue: async (text) => {
        const norm = normalise(text);
        const patch: Partial<Medicine> = {};
        if (gap.kind === "dose-missing") {
          const { dose, unit } = parseDose(norm.split(" ").filter((t) => /\d/.test(t) || /^(mg|ml|mcg|g|units?)$/.test(t)));
          if (dose === undefined) return false;
          patch.dose = dose;
          patch.unit = unit ?? med.unit ?? (lookupDrug(med.name)?.strengths.includes(dose) ? lookupDrug(med.name)!.unit : undefined);
        } else if (gap.kind === "unit-missing") {
          const unit = norm.split(" ").find((t) => /^(mg|ml|mcg|g|units?|milligram|microgram)$/.test(t));
          if (!unit) return false;
          patch.unit = unit.startsWith("milli") ? "mg" : unit.startsWith("micro") ? "mcg" : unit;
        } else {
          const freq = matchTable(norm, FREQUENCIES);
          if (!freq) return false;
          patch.frequency = freq;
        }
        clearPending();
        const updated = await updateMedicine(med.id, patch);
        await askMedicine(updated);
        return true;
      },
      onNo: async () => {
        set({ declined: [...S().declined, med.id] });
        await say(`${med.name} not saved.`);
        await reviewNext();
      },
    });
  }

  // 3. Read-back and confirm.
  const warnings = med.flags.filter((f) => f.kind === "allergy" || f.kind === "dose-unusual" || f.kind === "unknown-drug");
  const warn = warnings.length ? ` Warning: ${warnings.map((w) => w.message).join(" ")}` : "";
  return ask({
    kind: "yesno",
    prompt: `${readBack(med)}.${warn} Confirm?`,
    onYes: async (by) => {
      const cur = S().enc!;
      const fresh = cur.medicines.find((m) => m.id === med.id);
      if (!fresh) return;
      const enc = await confirmMedicine(cur, fresh, actor(), confirmation(by));
      set({ enc });
      flashSaved();
      await say("Saved.", "सेव हो गया।");
      await reviewNext();
    },
    onNo: async () => {
      set({ declined: [...S().declined, med.id] });
      await say("Not saved. Say the change, or say remove.", "सेव नहीं हुआ। बदलाव बोलिए, या रिमूव कहिए।");
    },
  });
}

/** Tap equivalent of answering the read-back for one medicine. */
export async function reviewMedicine(id: string) {
  const med = S().enc?.medicines.find((m) => m.id === id);
  if (!med || S().enc?.status !== "review") return;
  clearPending();
  set({ declined: S().declined.filter((d) => d !== id) });
  await askMedicine(med);
}

function targetMedicine(drug?: string): Medicine | null {
  const s = S();
  const meds = (s.enc?.medicines ?? []).filter((m) => m.status !== "removed");
  if (drug) return meds.find((m) => m.name.toLowerCase() === drug.toLowerCase()) ?? null;
  if (s.focusMedId) return meds.find((m) => m.id === s.focusMedId) ?? null;
  return meds.length === 1 ? meds[0] : null;
}

function reviewGuard(): string | null {
  const enc = S().enc;
  if (!enc) return "Open a consultation first.";
  if (enc.status === "approved") return "Record is approved. Say edit approved note to change it.";
  if (enc.status === "recording") return "Say Cura, end consultation first.";
  return null;
}

async function editMedicine(intent: Extract<Intent, { type: "change-dose" | "change-frequency" | "change-duration" }>) {
  const blocked = reviewGuard();
  if (blocked) return say(blocked);
  const med = targetMedicine(intent.drug);
  if (!med) return say("Which medicine? Say its name with the change.", "कौन सी दवा? नाम के साथ बदलाव बोलिए।");
  const before = S().enc!;
  let label = "";
  let patch: Partial<Medicine> = {};
  if (intent.type === "change-dose") {
    patch = { dose: intent.dose, unit: intent.unit ?? med.unit };
    label = "dose change";
  } else if (intent.type === "change-frequency") {
    patch = { frequency: intent.frequency };
    label = "frequency change";
  } else {
    patch = { duration: intent.duration };
    label = "duration change";
  }
  pushUndo(label, before);
  const updated = await updateMedicine(med.id, { ...patch, status: "draft" });
  set({ declined: S().declined.filter((d) => d !== med.id) });
  await audit(actor(), { action: "medicine.edit", patientId: before.patientId, resourceId: before.id, detail: `${med.name}: ${label} (unconfirmed until read-back)`, oldValue: readBack(med), newValue: readBack(updated) });
  await askMedicine(updated);
}

async function removeMedicine(drug: string) {
  const blocked = reviewGuard();
  if (blocked) return say(blocked);
  const med = targetMedicine(drug);
  if (!med) return say(`${drug} is not in this prescription.`);
  const before = S().enc!;
  pushUndo(`removal of ${med.name}`, before);
  await putEnc({ ...before, medicines: before.medicines.map((m) => (m.id === med.id ? { ...m, status: "removed" } : m)) });
  await audit(actor(), { action: "medicine.remove", patientId: before.patientId, resourceId: before.id, detail: `Removed from draft`, oldValue: readBack(med) });
  await say(`Removed: ${med.name}.`);
  await reviewNext();
}

/** The doctor dictates one more medicine during review. The utterance joins the transcript as its source. */
async function addMedicine(text: string) {
  const blocked = reviewGuard();
  if (blocked) return say(blocked);
  if (!findDrugs(text).length) return say("Medicine name not recognised. Please repeat the name.");
  const s = S();
  const before = s.enc!;
  const idx = before.transcript.length;
  const line = { idx, text, speaker: "doctor" as const, confidence: 1, at: Date.now() };
  const { medicines } = applySafety(parseMedicines(text, idx), [line], s.patient?.allergies ?? []);
  if (!medicines.length) return say("Medicine name not recognised. Please repeat the name.");
  pushUndo(`adding ${medicines[0].name}`, before);
  const others = before.medicines.filter((m) => !medicines.some((n) => n.name === m.name));
  await putEnc({ ...before, transcript: [...before.transcript, line], medicines: [...others, ...medicines] });
  await askMedicine(medicines[0]);
}

export async function approve(by: "voice" | "tap" = "tap") {
  const s = S();
  const enc = s.enc;
  // Checked first, for voice and touch alike: a nurse never approves.
  if (s.role !== "doctor") {
    await audit(actor(), { action: "encounter.approve.denied", patientId: enc?.patientId ?? s.patient?.id, resourceId: enc?.id, detail: "Approval refused: nurse role" });
    return say("Only a doctor can approve prescriptions.", "प्रिस्क्रिप्शन सिर्फ़ डॉक्टर अप्रूव कर सकते हैं।");
  }
  if (!enc) return say("Nothing to approve.");
  if (enc.status === "approved") return say("Already approved.", "पहले से अप्रूव्ड है।");
  if (enc.status === "recording") return say("Say Cura, end consultation first.");
  // Medicines that were never read back must be heard first.
  const unheard = enc.medicines.filter((m) => m.status === "draft" && !s.declined.includes(m.id));
  if (unheard.length) {
    await say("First, the medicines.", "पहले दवाएँ।");
    return reviewNext();
  }
  const confirmedCount = enc.medicines.filter((m) => m.status === "confirmed").length;
  const name = s.patient?.name ?? "this patient";
  const what = confirmedCount === 0 ? "the note" : `${confirmedCount} medicine${confirmedCount === 1 ? "" : "s"}`;
  // Approval is never by timeout and never implied: one more read-back, one more Haan.
  void by;
  await ask(
    {
      kind: "yesno",
      prompt: `Approve ${what} for ${name}? Say Haan.`,
      onYes: (by2) => finishApproval(by2),
      onNo: () => say("Not approved. Still a draft.", "अप्रूव नहीं हुआ। अभी ड्राफ्ट है।"),
    },
    `${name} के लिए ${confirmedCount} दवाएँ अप्रूव करें? हाँ कहिए।`,
  );
}

async function finishApproval(by: "voice" | "tap") {
  const s = S();
  const enc = s.enc;
  if (!enc || enc.status === "approved" || s.role !== "doctor") return;
  const left = enc.medicines.filter((m) => m.status === "draft").length;
  const approved = await approveEncounter(enc, actor(), confirmation(by));
  void enqueueSync({ entity: "encounter", entityId: approved.id, patientId: approved.patientId, label: `Approved note: ${s.patient?.name ?? approved.patientId}` });
  set({ enc: approved, focusMedId: null, undoStack: [] });
  flashSaved();
  await say(
    left ? `Approved and saved. ${left} unconfirmed medicine${left === 1 ? "" : "s"} left out.` : "Approved and saved.",
    left ? `अप्रूव और सेव हो गया। ${left} दवा कन्फर्म नहीं थी, छोड़ दी गई।` : "अप्रूव और सेव हो गया।",
  );
}

async function reopenApproved() {
  const enc = S().enc;
  if (!enc || enc.status !== "approved") return say("No approved record is open.");
  if (S().role !== "doctor") return say("Only a doctor can edit an approved record.");
  await ask({
    kind: "yesno",
    prompt: "Reopen this approved record for editing?",
    onYes: async (by) => {
      const next: Encounter = { ...enc, status: "review", approvedAt: undefined };
      await db.encounters.put(next);
      set({ enc: next });
      await audit(actor(), { action: "encounter.reopen", patientId: enc.patientId, resourceId: enc.id, detail: "Approved record reopened by clinician", oldValue: enc.summary, confirmedBy: by });
      await say("Reopened. Changes are logged.");
    },
  });
}

/** Loads an encounter into the session, e.g. after a page reload. */
export async function loadEncounter(id: string): Promise<boolean> {
  const cur = S().enc;
  if (cur?.id === id) return true;
  const enc = await db.encounters.get(id);
  if (!enc) return false;
  const patient = (await db.patients.get(enc.patientId)) ?? null;
  set({ enc, patient, consulting: false, focusMedId: null, declined: [], highlight: [], undoStack: [] });
  return true;
}

export async function loadPatient(id: string): Promise<boolean> {
  const s = S();
  if (s.patient?.id === id) return true;
  if (s.consulting) return false;
  const patient = await db.patients.get(id);
  if (!patient) return false;
  set({ patient, enc: null, focusMedId: null, declined: [], highlight: [], undoStack: [] });
  return true;
}

// ---------- vitals ----------

let vitalsDraft: ParsedVitals | null = null;

async function recordVitals(heard: ParsedVitals) {
  const s = S();
  if (!s.patient) return say("Open a patient first.", "पहले मरीज़ खोलिए।");
  if (s.consulting) return say("End the consultation first.");
  // Merge with what was heard before, so only the unclear part needs repeating.
  const merged: ParsedVitals = { ...(vitalsDraft ?? {}), ...Object.fromEntries(Object.entries(heard).filter(([, v]) => v !== undefined)), issues: heard.issues };
  if (!hasVitals(merged)) return say("No vitals heard. Please repeat.");
  if (merged.issues.length) {
    vitalsDraft = merged;
    return say(`Please repeat the ${merged.issues[0]}.`, `कृपया ${merged.issues[0]} दोबारा बोलिए।`);
  }
  vitalsDraft = merged;
  const patient = s.patient;
  await ask(
    {
      kind: "yesno",
      prompt: `Noted: ${vitalsReadBack(merged)}. Confirm?`,
      trayLabel: `${patient.name}: ${vitalsReadBack(merged)}`,
      tag: "vitals",
      onYes: async (by) => {
        const rec = await saveVitals(patient, merged, actor(), confirmation(by));
        void enqueueSync({ entity: "vitals", entityId: rec.id, patientId: patient.id, label: `Vitals: ${vitalsReadBack(merged)}` });
        vitalsDraft = null;
        flashSaved();
        await say("Saved.", "सेव हो गया।");
      },
      onNo: async () => {
        vitalsDraft = null;
        await say("Not saved. Say the vitals again.", "सेव नहीं हुआ। वाइटल्स दोबारा बोलिए।");
      },
    },
    `नोट किया: ${vitalsSpoken(merged)}। कन्फर्म करें?`,
  );
}

// ---------- history ----------

async function historyAnswer(query: HistoryQuery) {
  const s = S();
  if (!s.patient) return say("Open a patient first.", "पहले मरीज़ खोलिए।");
  if (s.consulting) return say("End the consultation first.");
  const [vitals, labs] = await Promise.all([
    db.vitals.where("patientId").equals(s.patient.id).toArray(),
    db.labs.where("patientId").equals(s.patient.id).toArray(),
  ]);
  const answer = answerTrend(query, vitals, labs);
  await audit(actor(), { action: "history.query", patientId: s.patient.id, detail: `Asked: ${query.metric}, last ${query.months} months` });
  navigate(`/patients/${s.patient.id}?metric=${query.metric}&months=${query.months}`);
  await say(answer.text, answer.found ? undefined : "रिकॉर्ड में नहीं मिला।");
}

// ---------- record lookups ----------

const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

/** "Any ECG?" is answered from saved records only. Missing means "Not found in records." */
async function factAnswer(topic: string) {
  const s = S();
  if (!s.patient) return say("Open a patient first.", "पहले मरीज़ खोलिए।");
  if (s.consulting) return say("End the consultation first.");
  const p = s.patient;
  await audit(actor(), { action: "history.query", patientId: p.id, detail: `Asked: ${topic}` });
  if (topic === "allergies") {
    return p.allergies.length ? say(`Recorded allergies: ${p.allergies.join(", ")}.`) : say("No allergies recorded.", "कोई एलर्जी दर्ज नहीं है।");
  }
  const needle = topic.toLowerCase();
  const labs = (await db.labs.where("patientId").equals(p.id).toArray()).filter((l) => l.test.toLowerCase() === needle).sort((a, b) => a.date.localeCompare(b.date));
  const last = labs[labs.length - 1];
  if (last) return say(`Last ${topic}: ${last.value} ${last.unit}, ${shortDate(last.date)}. Source: ${last.source}.`);
  const encs = await db.encounters.where("patientId").equals(p.id).toArray();
  const advised = encs
    .filter((e) => e.status === "approved" && e.note.plan.some((i) => i.text.toLowerCase().includes(needle)))
    .sort((a, b) => a.date.localeCompare(b.date))
    .pop();
  if (advised) return say(`${topic} advised on ${shortDate(advised.date)}. No result in records.`);
  return say("Not found in records.", "रिकॉर्ड में नहीं मिला।");
}
