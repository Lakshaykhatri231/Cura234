// The command grammar: English, Hindi and Hinglish, Roman or Devanagari.
// Pure functions. Typed input and speech both go through here.

import { FREQUENCIES, findDrugs, matchTable, parseDose } from "@/lib/safety/drugs";
import { parseHistoryQuestion, type HistoryQuery } from "@/lib/history/trends";
import { findDuration, hasAny, normalise } from "@/lib/text";
import { hasVitals, parseVitals, type ParsedVitals } from "@/lib/vitals/parse";
import type { Speaker } from "@/types";

export type Intent =
  | { type: "open-patient"; name: string }
  | { type: "start-consultation" }
  | { type: "end-consultation" }
  | { type: "next-patient" }
  | { type: "go"; to: "dashboard" | "nurse" | "audit" | "history" | "review" }
  | { type: "vitals"; vitals: ParsedVitals }
  | { type: "history-question"; query: HistoryQuery; text: string }
  | { type: "change-dose"; dose: number; unit?: string; drug?: string }
  | { type: "change-frequency"; frequency: string; drug?: string }
  | { type: "change-duration"; duration: string; drug?: string }
  | { type: "remove-medicine"; drug: string }
  | { type: "add-medicine"; text: string }
  | { type: "approve" }
  | { type: "print" }
  | { type: "read-hindi" }
  | { type: "read-english" }
  | { type: "repeat" }
  | { type: "undo" }
  | { type: "pause" }
  | { type: "resume" }
  | { type: "side-on" }
  | { type: "set-role"; role: "doctor" | "nurse" }
  | { type: "edit-approved" }
  | { type: "pending" }
  | { type: "fact-question"; topic: string };

/** Things a clinician asks about that are records, not trends: "Any ECG?", "Allergies?" */
const FACT_TOPICS: [string, string[]][] = [
  ["allergies", ["allergy", "allergies", "allergic", "एलर्जी"]],
  ["ECG", ["ecg", "ekg", "e c g", "ईसीजी"]],
  ["X-ray", ["x ray", "xray", "x-ray", "एक्स रे"]],
  ["USG", ["usg", "ultrasound", "sonography", "अल्ट्रासाउंड"]],
  ["Echo", ["echo", "2d echo", "echocardiogram"]],
  ["CBC", ["cbc", "blood count"]],
  ["LFT", ["lft", "liver function"]],
  ["MRI", ["mri"]],
  ["CT", ["ct scan"]],
];

const WAKE = /^(?:(?:hey|hi|hello|ok|okay|हे|हाय|ओके)\s+)?(?:cura|kura|curra|kyura|qura|cure a|क्यूरा|कुरा|क्युरा|क्योरा)\b[\s,]*/;

/** Strips "Hey Cura" from the front. `addressed` is true when it was there. */
export function stripWake(text: string): { addressed: boolean; rest: string } {
  const norm = normalise(text);
  const m = norm.match(WAKE);
  // \b does not see Devanagari word ends, so check those separately.
  const dev = norm.match(/^(?:(?:हे|हाय|ओके)\s+)?(?:क्यूरा|कुरा|क्युरा|क्योरा)[\s,]*/);
  const hit = m ?? dev;
  if (!hit) return { addressed: false, rest: norm };
  return { addressed: true, rest: norm.slice(hit[0].length).replace(/^,\s*/, "").trim() };
}

const YES = ["haan", "han", "ha", "haanji", "haan ji", "ji haan", "ji", "yes", "yeah", "yep", "ya", "confirm", "confirmed", "correct", "sahi", "sahi hai", "theek hai", "thik hai", "theek", "ok", "okay", "bilkul", "right", "kar do", "हाँ", "हां", "हा", "जी", "जी हाँ", "जी हां", "सही", "सही है", "ठीक है", "कन्फर्म", "यस"];
const NO = ["nahi", "nahin", "nahi nahi", "no", "nope", "cancel", "galat", "wrong", "incorrect", "mat karo", "rehne do", "नहीं", "नही", "कैंसिल", "गलत", "नो"];

/** Reads a short reply as yes or no. Long sentences are never an answer. */
export function parseYesNo(text: string): "yes" | "no" | null {
  const { rest } = stripWake(text);
  const tokens = rest.split(" ").filter((t) => t !== ",");
  if (tokens.length === 0 || tokens.length > 4) return null;
  const joined = tokens.join(" ");
  // "no" first: "haan nahi" style hedges should not confirm anything.
  if (NO.some((n) => joined === n || joined.startsWith(`${n} `))) return "no";
  if (YES.some((y) => joined === y || joined.startsWith(`${y} `))) return "yes";
  return null;
}

/** Picks one of the offered options from a reply: by name, by number, or "first/second". */
export function parseChoice(text: string, options: string[]): string | null {
  const { rest } = stripWake(text);
  const ordinal: [string[], number][] = [
    [["first", "pehla", "pehle", "pahla", "one", "ek", "पहला", "पहले"], 0],
    [["second", "doosra", "dusra", "two", "do", "दूसरा"], 1],
    [["third", "teesra", "three", "teen", "तीसरा"], 2],
  ];
  const matches = options.filter((o) => {
    const on = normalise(o);
    if ((` ${rest} `).includes(` ${on} `)) return true;
    // Drug options: accept any alias of that drug.
    return findDrugs(rest).some((h) => h.entry.name.toLowerCase() === on);
  });
  if (matches.length === 1) return matches[0];
  if (matches.length > 1) return null;
  for (const [words, i] of ordinal) {
    if (hasAny(rest, words) && options[i]) return options[i];
  }
  return null;
}

function drugIn(text: string): string | undefined {
  return findDrugs(text)[0]?.entry.name;
}

const CHANGE_WORDS = ["change", "badal", "badlo", "badal do", "make", "make it", "kar do", "karo", "kar dijiye", "set", "बदलो", "कर दो", "करो"];

/** The intent of an utterance already known to be addressed to Cura. */
export function parseCommand(text: string): Intent | null {
  const { rest } = stripWake(text);
  if (!rest) return null;

  // Open a patient: "open Ramesh Sharma", "Ramesh Sharma ko kholo"
  let m = rest.match(/^(?:open|show|kholo|khol do|खोलो|ओपन|ओपन करो)\s+(?:patient\s+)?(.+)$/);
  if (m && !/^(audit|dashboard|history|nurse|review)/.test(m[1])) return { type: "open-patient", name: m[1] };
  m = rest.match(/^(.+?)\s+(?:ko kholo|ka record kholo|ki file kholo|kholo|khol do|open karo|को खोलो|खोलो|ओपन करो)$/);
  if (m) return { type: "open-patient", name: m[1] };

  if (hasAny(rest, ["edit approved note", "edit approved record", "approved note edit", "unlock record"])) return { type: "edit-approved" };

  if (hasAny(rest, ["start consultation", "consultation start", "start the consultation", "begin consultation", "consultation shuru", "shuru karo", "consultation shuru karo", "शुरू करो", "कंसल्टेशन शुरू", "स्टार्ट कंसल्टेशन", "कंसल्टेशन स्टार्ट"])) return { type: "start-consultation" };
  if (hasAny(rest, ["end consultation", "consultation end", "end the consultation", "stop consultation", "finish consultation", "consultation khatam", "khatam karo", "consultation over", "खत्म करो", "कंसल्टेशन खत्म", "एंड कंसल्टेशन", "कंसल्टेशन एंड"])) return { type: "end-consultation" };
  if (hasAny(rest, ["next patient", "agla patient", "agla mareez", "agle patient", "अगला पेशेंट", "अगला मरीज", "नेक्स्ट पेशेंट"])) return { type: "next-patient" };

  if (hasAny(rest, ["nurse mode", "i am a nurse", "nurse screen", "नर्स मोड"])) return { type: "set-role", role: "nurse" };
  if (hasAny(rest, ["doctor mode", "i am a doctor", "डॉक्टर मोड"])) return { type: "set-role", role: "doctor" };

  if (hasAny(rest, ["dashboard", "home", "go back", "patient list", "wapas jao", "डैशबोर्ड"])) return { type: "go", to: "dashboard" };
  if (hasAny(rest, ["audit log", "audit", "ऑडिट"])) return { type: "go", to: "audit" };
  if (hasAny(rest, ["review now", "review", "prescription dikhao", "show prescription", "रिव्यू"])) return { type: "go", to: "review" };

  if (hasAny(rest, ["undo", "undo karo", "wapas karo", "अनडू"])) return { type: "undo" };
  if (hasAny(rest, ["pause", "ruko", "ruk jao", "रुको", "पॉज़", "पॉज"])) return { type: "pause" };
  if (hasAny(rest, ["resume", "continue", "chalu karo", "jaari rakho", "रिज्यूम", "चालू करो"])) return { type: "resume" };
  if (hasAny(rest, ["what's pending", "whats pending", "what is pending", "pending", "kya baaki hai", "kya pending hai", "baaki kya hai", "क्या बाकी है", "पेंडिंग"])) return { type: "pending" };
  if (hasAny(rest, ["back to patient", "wapas patient", "मरीज़ पर वापस"])) return { type: "resume" };
  if (hasAny(rest, ["side conversation", "side baat", "ignore this", "ye mat likhna"])) return { type: "side-on" };
  if (hasAny(rest, ["repeat", "repeat that", "dobara bolo", "phir se bolo", "phir se", "दोबारा बोलो", "रिपीट"])) return { type: "repeat" };
  if (hasAny(rest, ["read in hindi", "hindi mein padho", "hindi mein batao", "hindi mein bolo", "hindi", "हिंदी में पढ़ो", "हिंदी में बोलो", "हिंदी"])) return { type: "read-hindi" };
  if (hasAny(rest, ["read in english", "english mein bolo", "english", "इंग्लिश"])) return { type: "read-english" };
  if (hasAny(rest, ["print prescription", "print", "prescription print karo", "प्रिंट"])) return { type: "print" };

  // Medicine edits
  const drug = drugIn(rest);
  m = rest.match(/^(?:remove|delete|hatao|hata do|cancel)\s+(.+)$/) ?? rest.match(/^(.+?)\s+(?:hatao|hata do|remove karo|cancel karo|हटाओ|हटा दो)$/);
  if (m && drug) return { type: "remove-medicine", drug };
  if (/^(?:add|aur likho|likho|जोड़ो)\b/.test(rest) && drug) return { type: "add-medicine", text: rest.replace(/^(?:add|aur likho|likho|जोड़ो)\s*/, "") };

  const wantsChange = hasAny(rest, CHANGE_WORDS) || hasAny(rest, ["dose", "dosage", "frequency", "duration", "डोज़", "डोज"]);
  if (wantsChange) {
    const duration = findDuration(rest);
    if (duration && !hasAny(rest, ["dose", "dosage", "डोज़", "डोज"])) return { type: "change-duration", duration: duration.text, drug };
    const freq = matchTable(rest, FREQUENCIES);
    const tokens = rest.split(" ");
    const numAt = tokens.findIndex((t) => /^\d+(\.\d+)?(mg|ml|mcg|g)?$/.test(t));
    if (numAt >= 0) {
      const { dose, unit } = parseDose(tokens.slice(numAt));
      if (dose !== undefined) return { type: "change-dose", dose, unit, drug };
    }
    if (freq) return { type: "change-frequency", frequency: freq, drug };
  }

  if (hasAny(rest, ["approve", "approved", "approve karo", "save", "save karo", "save record", "final karo", "अप्रूव", "सेव", "सेव करो"])) return { type: "approve" };

  // "Any ECG?", "Allergies?", "Last X-ray?": a records lookup, never a guess.
  if (rest.split(" ").length <= 6 && !/\d/.test(rest)) {
    const topic = FACT_TOPICS.find(([, words]) => hasAny(rest, words))?.[0];
    if (topic) return { type: "fact-question", topic };
  }

  // A dictation carries numbers ("BP 130 over 85"); a history question
  // ("how has BP changed") names the vital but gives no value.
  const vitals = parseVitals(rest);
  const hasValues = [vitals.systolic, vitals.pulse, vitals.tempF, vitals.spo2, vitals.weightKg, vitals.respRate].some((x) => x !== undefined);
  if (hasValues) return { type: "vitals", vitals };

  const hq = parseHistoryQuestion(rest);
  if (hq) return { type: "history-question", query: hq, text: rest };
  if (hasAny(rest, ["history", "patient history", "purana record", "old records", "हिस्ट्री"])) return { type: "go", to: "history" };

  if (hasVitals(vitals)) return { type: "vitals", vitals };

  return null;
}

const PATIENT_CUES = ["mujhe", "mujhko", "mera", "meri", "mere", "main", "i have", "i feel", "i am", "i'm", "my", "doctor sahab", "doctor saab", "daktar sahab", "मुझे", "मेरा", "मेरी", "मेरे", "मैं", "डॉक्टर साहब"];
const DOCTOR_CUES = ["aapko", "aap", "patient ko", "dena hai", "lijiye", "leni hai", "lena hai", "karwaiye", "karwa lijiye", "follow up", "diagnosis", "on examination", "prescribe", "kab se", "kya takleef", "kya problem", "bataiye", "dikhaiye", "advise", "आपको", "आप", "लीजिए", "बताइए", "कब से"];
const SIDE_CUES = ["sister", "nurse", "bhaiya", "chhotu", "excuse me", "ek minute", "phone", "chai", "agle patient ko", "बहन जी", "सिस्टर"];

/**
 * Best guess at who is speaking. The browser recogniser has no speaker
 * detection, so this is a heuristic and the label can be corrected by tap.
 */
export function guessSpeaker(text: string): Speaker {
  const norm = normalise(text);
  const first = norm.split(" ").slice(0, 3).join(" ");
  if (SIDE_CUES.some((c) => (` ${first} `).includes(` ${c} `))) return "side";
  if (findDrugs(text).length && !hasAny(norm, PATIENT_CUES)) return "doctor";
  if (hasAny(norm, PATIENT_CUES)) return "patient";
  if (hasAny(norm, DOCTOR_CUES) || /\b(bp|pulse|temperature|chest|throat)\b/.test(norm)) return "doctor";
  return "unclear";
}
