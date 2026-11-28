// Deterministic command grammar (English / Hinglish / Hindi). No LLM in the command
// path: it is fast, works offline and cannot be talked into anything. Pure functions.
import { TESTS, findDrugs } from "@/data/drugs";
import { normalize, parseDuration, parseFrequency, parseStrength } from "@/lib/nlp/normalize";
import { metricFor } from "@/lib/history/trends";
import { parseVitals } from "@/lib/vitals/parse";

export type IntentName =
  | "open_patient" | "disambiguate" | "start_consult" | "end_consult" | "pause" | "resume"
  | "side_start" | "side_end" | "edit_med" | "add_med" | "remove_med" | "add_followup"
  | "add_investigation" | "query_trend" | "query_fact" | "record_vitals" | "record_observation"
  | "confirm" | "cancel" | "undo" | "repeat" | "next_patient" | "save" | "print_rx" | "read_in_lang"
  | "whisper" | "night" | "help" | "whats_pending" | "approve_rx" | "revise_rx" | "show_audit"
  | "go_home" | "login" | "listen_lang" | "walk_in";

export interface Intent {
  name: IntentName;
  slots: Record<string, string>;
}

const WAKE = /^\s*(?:(?:hey|hi|he|hay|ok|okay)[\s,]+)?(?:cura|kura|cora|kyura|qura|kiura|क्यूरा|क्युरा|कुरा)\b[\s,.:!]*/i;

/** "Hey Cura, open Ramesh Sharma" -> wake + "open Ramesh Sharma". */
export function stripWake(text: string): { wake: boolean; rest: string } {
  const m = text.match(WAKE);
  return m ? { wake: true, rest: text.slice(m[0].length).trim() } : { wake: false, rest: text.trim() };
}

const YES = /^(haan|haanji|han|ha|haa|ji haan|yes|yeah|yep|confirm|confirmed|correct|sahi hai|sahi|theek hai|thik hai|ok|okay|done|हाँ|हां|जी हाँ|सही है|ठीक है)$/i;
const NO = /^(nahi|nahin|nahi nahi|na|no|nope|cancel|galat|wrong|rehne do|नहीं|गलत|रद्द)$/i;

/** Only short answers count, so a sentence that merely contains "haan" is never a yes. */
export function yesNo(text: string): "yes" | "no" | null {
  const t = text.toLowerCase().replace(/[.,!?।]/g, "").trim();
  if (!t || t.split(/\s+/).length > 3) return null;
  if (YES.test(t)) return "yes";
  if (NO.test(t)) return "no";
  return null;
}

export interface IntentContext {
  disambig?: boolean;
  focusMed?: boolean;
  hasDraft?: boolean;
}

function clean(text: string): string {
  return normalize(text).toLowerCase().replace(/[?!।]+/g, "").replace(/\.$/, "").trim();
}

export function parseIntent(spoken: string, ctx: IntentContext = {}): Intent | null {
  const t = clean(spoken);
  if (!t) return null;
  const is = (name: IntentName, slots: Record<string, string> = {}): Intent => ({ name, slots });
  const drugs = findDrugs(t);
  const hasDose = !!(parseStrength(t.replace(/\b(l|line)\s*\d+/g, "")) || parseFrequency(t) || parseDuration(t));

  if (ctx.disambig) {
    const n = t.match(/\d{2,4}/);
    if (n) return is("disambiguate", { n: n[0] });
  }
  const login = t.match(/\b(?:i'?m|i am|main)\b.*\b(doctor|nurse)\b|\b(doctor|nurse) login\b/);
  if (login) return is("login", { role: login[1] ?? login[2] });
  if (/whisper/.test(t)) return is("whisper", { on: /\b(off|band|stop)\b/.test(t) ? "0" : "1" });
  if (/night (mode|ward)|raat mode/.test(t)) return is("night", { on: /\b(off|band)\b/.test(t) ? "0" : "1" });
  if (/day (mode|theme)/.test(t)) return is("night", { on: "0" });
  if (/what can i say|kya bol sakte|^help$/.test(t)) return is("help");
  if (/what'?s pending|what is pending|kya baaki|kya pending|pending kya/.test(t)) return is("whats_pending");
  if (/^(undo|wapas karo|wapas lo|vapas karo)\b/.test(t)) return is("undo");
  if (/repeat that|phir se bolo|dobara bolo|say that again|^repeat$/.test(t)) return is("repeat");

  if (/side conversation|side baat|side talk/.test(t)) return is("side_start");
  if (/back to (the )?patient|wapas patient|patient par wapas/.test(t)) return is("side_end");
  if (/\b(start|begin)\b.*consult|consult\w* (shuru|start)/.test(t)) return is("start_consult");
  if (/\b(end|finish|stop|close)\b.*consult|consult\w* (khatam|band|end|over|samapt)/.test(t)) return is("end_consult");
  if (/^(pause|ruko|ruk jao|rukiye)\b|pause consult/.test(t)) return is("pause");
  if (/^(resume|continue|chalo shuru|phir shuru|jaari)\b/.test(t)) return is("resume");

  if (/\bapprove\b/.test(t)) return is("approve_rx");
  if (/\brevise\b/.test(t)) return is("revise_rx");
  if (/\bprint\b/.test(t)) return is("print_rx");
  const read = t.match(/(?:read|padho|sunao|bolo).*\b(hindi|english)\b|\b(hindi|english) mein (?:padho|sunao|bolo)/);
  if (read) return is("read_in_lang", { lang: (read[1] ?? read[2]) === "hindi" ? "hi" : "en" });
  const listen = t.match(/\b(hindi|english) mein suno|listen in (hindi|english)/);
  if (listen) return is("listen_lang", { lang: (listen[1] ?? listen[2]) === "hindi" ? "hi-IN" : "en-IN" });
  if (/next patient|agla (patient|mareez|marij)/.test(t)) return is("next_patient");
  if (/\baudit\b/.test(t)) return is("show_audit", { name: t.match(/for (.+)$/)?.[1] ?? "" });
  if (/^(go )?(home|dashboard)$|patient list|queue dikhao|today'?s patients/.test(t)) return is("go_home");
  if (/walk[- ]?in/.test(t)) return is("walk_in");

  const asksHistory = /\b(how|trend|chang\w*|over|kaisa|kaise|graph|chart|last|latest|pichh?l[ai]|show|dikhao|any|koi)\b/.test(t);
  if (parseVitals(t).length && !asksHistory) return is("record_vitals", { text: t });

  if (/allerg/.test(t)) return is("query_fact", { topic: "allergies" });
  if (/(last|latest|pichh?l[ai]) (prescription|rx|dawai)/.test(t)) return is("query_fact", { topic: "prescription" });
  const any = t.match(/^(?:any|koi|is there (?:an?|any))\s+(.+?)(?: on record| report| hai)?$/);
  if (any) {
    const test = TESTS.find(([re]) => re.test(any[1]))?.[1];
    return is("query_fact", { topic: test ?? any[1] });
  }
  const metric = metricFor(t);
  if (metric && asksHistory && !drugs.length) {
    const months = t.match(/(\d+)\s*(?:months?|mahine|mahina)/)?.[1] ?? "6";
    const latest = /\b(last|latest|pichh?l[ai])\b/.test(t) && !/\b(over|chang\w*|trend)\b/.test(t);
    return is("query_trend", { metric: metric.key, months, latest: latest ? "1" : "" });
  }

  if (/\b(remove|delete|hata|hatao|hata do)\b/.test(t)) return is("remove_med", { text: t });
  if (/follow[- ]?up|review after|baad bulao|baad aana|din baad/.test(t) && parseDuration(t)) return is("add_followup", { interval: parseDuration(t)! });
  const tests = TESTS.filter(([re]) => re.test(t)).map(([, name]) => name);
  if (tests.length && /\b(add|karwa|karva|order|likh|get|bhi)\b/.test(t) && !drugs.length) return is("add_investigation", { tests: tests.join("|") });

  const given = /\b(given|de diya|de di|diya gaya|administered)\b/.test(t);
  if (given && drugs.length) return is("record_observation", { kind: "med_given", text: spoken.trim() });
  if (/^add\b|^aur\b|^plus\b|add (karo|kar do)$/.test(t) && (drugs.length || ctx.hasDraft)) return is("add_med", { text: t });
  if (/\b(change|make it|kar do|kardo|instead|badlo|badal|set)\b/.test(t) && (hasDose || drugs.length)) return is("edit_med", { text: t });
  if (drugs.length && hasDose && ctx.hasDraft) return is("edit_med", { text: t });
  if (ctx.focusMed && hasDose && t.split(/\s+/).length <= 5) return is("edit_med", { text: t });

  const obs = t.match(/^(?:note|observation|record)\b[:,]?\s+(.{4,})$/);
  if (obs) return is("record_observation", { kind: "observation", text: spoken.replace(/^\s*(note|observation|record)\b[:,]?\s*/i, "").trim() });
  if (/patient (is )?(complain|c\/o)|iv line|dressing|catheter|cannula/.test(t)) return is("record_observation", { kind: "observation", text: spoken.trim() });

  const open = t.match(/^(?:open|show|kholo)\s+(.+)$/) ?? t.match(/^(.+?)\s+(?:(?:ka|ki|ke)\s+)?(?:(?:record|file)\s+)?(?:kholo|khol do|dikhao)$/);
  if (open) {
    const q = open[1].replace(/\b(patient|record|file|ka|ki|ke)\b/g, " ").replace(/\s+/g, " ").trim();
    const bed = q.match(/bed\s*(?:number\s*)?(\d+)/);
    const id = q.match(/(?:id|cur)[\s-]*(\d{4})/);
    return is("open_patient", bed ? { bed: bed[1] } : id ? { id: id[1] } : { name: q });
  }

  const yn = yesNo(t);
  if (yn) return is(yn === "yes" ? "confirm" : "cancel");
  if (/^save\b/.test(t)) return is("save");
  return null;
}

export interface Chip {
  label: string;
  /** Runs this utterance when tapped. */
  run?: string;
  /** Or puts this text in the type box, for commands that need a value. */
  fill?: string;
}

/** Up to three things worth saying right now. Solves "what can I say?". */
export function chipsFor(c: { path: string; role: "doctor" | "nurse" | null; mode: string; pending: boolean; approved?: boolean; hasPatient: boolean }): Chip[] {
  if (c.pending) return [{ label: "Haan", run: "Haan" }, { label: "Nahi", run: "Nahi" }];
  if (c.mode === "consulting") return [{ label: "Cura, side conversation", run: "Cura, side conversation" }, { label: "Cura, pause", run: "Cura, pause" }, { label: "End consultation", run: "End consultation" }];
  if (c.mode === "paused") return [{ label: "Resume", run: "Resume" }, { label: "End consultation", run: "End consultation" }];
  if (c.path.startsWith("/review")) {
    if (c.approved) return [{ label: "Print prescription", run: "Print prescription" }, { label: "Read in Hindi", run: "Read in Hindi" }, { label: "Next patient", run: "Next patient" }];
    return [{ label: "Change dose…", fill: "Change dose to " }, { label: "Add follow-up…", fill: "Add follow-up after " }, { label: "Approve prescription", run: "Approve prescription" }];
  }
  if (c.role === "nurse") {
    if (c.hasPatient) return [{ label: "Record vitals…", fill: "Record BP " }, { label: "What's pending?", run: "What's pending?" }, { label: "Dose given…", fill: "Dolo given at " }];
    return [{ label: "Open bed 12", run: "Open bed 12" }, { label: "What's pending?", run: "What's pending?" }, { label: "What can I say?", run: "What can I say?" }];
  }
  if (c.path.startsWith("/patients")) return [{ label: "Start consultation", run: "Start consultation" }, { label: "How has BP changed over six months?", run: "How has BP changed over six months?" }, { label: "Any ECG?", run: "Any ECG?" }];
  return [{ label: "Open Ramesh Sharma", run: "Open Ramesh Sharma" }, { label: "Next patient", run: "Next patient" }, { label: "What can I say?", run: "What can I say?" }];
}
