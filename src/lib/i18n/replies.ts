// Cura's voice copy deck: every spoken reply in English, Hinglish (Roman) and Hindi
// (Devanagari). One line per reply. Status text never says "AI".
import type { Lang, Medication, VitalReading } from "@/types";
import { spokenNumber } from "@/lib/nlp/normalize";

type Tri = Record<Lang, string>;
type V = Record<string, string | number>;

const FREQ_WORDS: Record<string, Tri> = {
  OD: { en: "once daily", hinglish: "din mein ek baar", hi: "दिन में एक बार" },
  BD: { en: "twice daily", hinglish: "din mein do baar", hi: "दिन में दो बार" },
  TDS: { en: "three times daily", hinglish: "din mein teen baar", hi: "दिन में तीन बार" },
  QID: { en: "four times daily", hinglish: "din mein chaar baar", hi: "दिन में चार बार" },
  SOS: { en: "when needed", hinglish: "zarurat padne par", hi: "ज़रूरत पड़ने पर" },
  HS: { en: "at bedtime", hinglish: "raat ko sote waqt", hi: "रात को सोते समय" },
};
const TIMING_HI: Record<string, Tri> = {
  "after food": { en: "after food", hinglish: "khaane ke baad", hi: "खाने के बाद" },
  "empty stomach": { en: "on an empty stomach", hinglish: "khaali pet", hi: "खाली पेट" },
  "before breakfast": { en: "before breakfast", hinglish: "nashte se pehle", hi: "नाश्ते से पहले" },
  "before food": { en: "before food", hinglish: "khaane se pehle", hi: "खाने से पहले" },
};

export function freqWords(f: string | undefined, lang: Lang): string {
  if (!f) return "";
  return FREQ_WORDS[f]?.[lang] ?? f;
}

export function durationWords(d: string | undefined, lang: Lang): string {
  if (!d) return "";
  const m = d.match(/^([\d.]+)\s*(day|month|year)/);
  if (!m) return d;
  const n = Number(m[1]);
  if (lang === "en") return `${spokenNumber(n)} ${m[2]}${n === 1 ? "" : "s"}`;
  const unit = { day: ["din", "दिन"], month: ["mahine", "महीने"], year: ["saal", "साल"] }[m[2] as "day" | "month" | "year"];
  return `${n} ${lang === "hi" ? unit[1] : unit[0]}`;
}

/** "Augmentin 500 mg, twice daily, five days." Says only the parts that exist. */
export function medLine(med: Pick<Medication, "brand" | "strength" | "frequency" | "duration" | "timing">, lang: Lang): string {
  const strength = med.strength?.replace(/^0\.(\d+)/, lang === "en" ? "zero point $1" : "0.$1");
  const parts = [
    [med.brand, strength].filter(Boolean).join(" "),
    freqWords(med.frequency, lang),
    durationWords(med.duration, lang),
    med.timing ? TIMING_HI[med.timing]?.[lang] ?? med.timing : "",
  ].filter(Boolean);
  return parts.join(", ");
}

export function vitalsLine(readings: VitalReading[], lang: Lang): string {
  return readings
    .map((r) => {
      const v = r.value;
      if (lang === "en") {
        switch (r.kind) {
          case "BP": return `BP ${v} mmHg`;
          case "Temp": return `temperature ${v}${r.unit}`;
          case "Pulse": return `pulse ${v} per minute`;
          case "SpO2": return `SpO2 ${v} percent`;
          case "RR": return `respiratory rate ${v} per minute`;
          case "RBS": return `sugar ${v}`;
          case "Pain": return `pain score ${v} out of 10`;
          case "Weight": return `weight ${v} kg`;
        }
      }
      if (lang === "hi") {
        switch (r.kind) {
          case "BP": return `BP ${v}`;
          case "Temp": return `तापमान ${v}${r.unit}`;
          case "Pulse": return `पल्स ${v} प्रति मिनट`;
          case "SpO2": return `SpO2 ${v} प्रतिशत`;
          case "RR": return `साँस की दर ${v}`;
          case "RBS": return `शुगर ${v}`;
          case "Pain": return `दर्द ${v}/10`;
          case "Weight": return `वज़न ${v} किलो`;
        }
      }
      switch (r.kind) {
        case "BP": return `BP ${v}`;
        case "Temp": return `temperature ${v}`;
        case "Pulse": return `pulse ${v}`;
        case "SpO2": return `SpO2 ${v}`;
        case "RR": return `RR ${v}`;
        case "RBS": return `sugar ${v}`;
        case "Pain": return `pain ${v}`;
        case "Weight": return `weight ${v} kilo`;
      }
    })
    .join(", ");
}

const R = {
  patient_confirm: (v: V): Tri => ({
    en: `${v.name}, ${v.age}, ${v.sex}${v.bed ? `, bed ${v.bed}` : ""}. Correct?`,
    hinglish: `${v.name}, ${v.age}, ${v.sex}${v.bed ? `, bed ${v.bed}` : ""}. Sahi hai?`,
    hi: `${v.nameHi || v.name}, ${v.age}, ${v.sex === "male" ? "पुरुष" : "महिला"}${v.bed ? `, बेड ${v.bed}` : ""}। सही है?`,
  }),
  patient_duplicate: (v: V): Tri => ({
    en: `${spokenNumber(Number(v.n))[0].toUpperCase()}${spokenNumber(Number(v.n)).slice(1)} patients named ${v.name}. Age or patient ID?`,
    hinglish: `${v.name} naam ke ${v.n} patient hain. Age ya patient ID?`,
    hi: `${v.name} नाम के ${v.n} मरीज़ हैं। उम्र या पेशेंट ID बताइए।`,
  }),
  patient_none: (v: V): Tri => ({ en: `No patient found for ${v.name}.`, hinglish: `${v.name} naam ka patient nahi mila.`, hi: `${v.name} नाम का मरीज़ नहीं मिला।` }),
  patient_first: (): Tri => ({ en: "Open a patient first.", hinglish: "Pehle patient kholiye.", hi: "पहले मरीज़ खोलिए।" }),
  next_patient: (v: V): Tri => ({ en: `Next: ${v.name}, ${v.age}, ${v.sex}.`, hinglish: `Agla: ${v.name}, ${v.age}, ${v.sex}.`, hi: `अगला: ${v.nameHi || v.name}, ${v.age}।` }),
  no_next: (): Tri => ({ en: "No more patients waiting.", hinglish: "Aur koi patient waiting nahi.", hi: "और कोई मरीज़ प्रतीक्षा में नहीं।" }),
  consult_start: (): Tri => ({ en: "Consultation started. I'm listening.", hinglish: "Consultation shuru. Boliye.", hi: "कंसल्टेशन शुरू। बोलिए।" }),
  notes_ready: (v: V): Tri => {
    const n = Number(v.n);
    const en = n === 0 ? "No medicines drafted." : `${spokenNumber(n)[0].toUpperCase()}${spokenNumber(n).slice(1)} ${n === 1 ? "medicine" : "medicines"} drafted.`;
    return {
      en: `Notes ready. ${en} Review now?`,
      hinglish: `Notes taiyaar. ${n} ${n === 1 ? "dawai" : "dawaiyan"} draft hain. Abhi review karein?`,
      hi: `नोट्स तैयार। ${n} ${n === 1 ? "दवाई" : "दवाइयाँ"} ड्राफ़्ट की हैं। अभी रिव्यू करें?`,
    };
  },
  nothing_said: (): Tri => ({ en: "Nothing recorded yet.", hinglish: "Abhi kuch record nahi hua.", hi: "अभी कुछ रिकॉर्ड नहीं हुआ।" }),
  confirm_q: (v: V): Tri => ({ en: `${v.line}. Confirm?`, hinglish: `${v.line}. Confirm?`, hi: `${v.line}। पुष्टि करें?` }),
  remove_q: (v: V): Tri => ({ en: `Remove ${v.name}? Confirm?`, hinglish: `${v.name} hata dein? Confirm?`, hi: `${v.name} हटाएँ? पुष्टि करें?` }),
  followup_q: (v: V): Tri => ({ en: `Follow-up on ${v.date}. Confirm?`, hinglish: `Follow-up ${v.date} ko. Confirm?`, hi: `फ़ॉलो-अप ${v.date} को। पुष्टि करें?` }),
  tests_q: (v: V): Tri => ({ en: `${v.tests} added. Confirm?`, hinglish: `${v.tests} add kiya. Confirm?`, hi: `${v.tests} जोड़ा। पुष्टि करें?` }),
  vitals_q: (v: V): Tri => ({ en: `Noted: ${v.line}. Confirm?`, hinglish: `Note kiya: ${v.line}. Confirm?`, hi: `नोट किया: ${v.line}। पुष्टि करें?` }),
  obs_q: (v: V): Tri => ({ en: `Noted: ${v.line}. Confirm?`, hinglish: `Note kiya: ${v.line}. Confirm?`, hi: `नोट किया: ${v.line}। पुष्टि करें?` }),
  approve_q: (v: V): Tri => ({
    en: `Approve ${v.n} ${Number(v.n) === 1 ? "medicine" : "medicines"} for ${v.name}? Say Haan.`,
    hinglish: `${v.name} ke liye ${v.n} dawaiyan approve karein? Haan boliye.`,
    hi: `${v.name} के लिए ${v.n} दवाइयाँ अप्रूव करें? हाँ बोलिए।`,
  }),
  revise_q: (): Tri => ({ en: "Revise the approved prescription? This creates version 2. Confirm?", hinglish: "Approved prescription revise karein? Version 2 banega. Confirm?", hi: "अप्रूव्ड प्रिस्क्रिप्शन बदलें? वर्ज़न 2 बनेगा। पुष्टि करें?" }),
  revised: (): Tri => ({ en: "Version 2 opened as a draft.", hinglish: "Version 2 draft khul gaya.", hi: "वर्ज़न 2 ड्राफ़्ट खुल गया।" }),
  saved: (): Tri => ({ en: "Saved.", hinglish: "Save ho gaya.", hi: "सेव हो गया।" }),
  cancelled: (): Tri => ({ en: "Cancelled.", hinglish: "Cancel kiya.", hi: "रद्द किया।" }),
  undone: (v: V): Tri => ({ en: `Undone: ${v.what}.`, hinglish: `Wapas liya: ${v.what}.`, hi: `वापस लिया: ${v.what}।` }),
  nothing_undo: (): Tri => ({ en: "Nothing to undo.", hinglish: "Wapas lene ko kuch nahi.", hi: "वापस लेने को कुछ नहीं।" }),
  repeat_part: (v: V): Tri => ({ en: `Please repeat the ${v.part}.`, hinglish: `${v.part} dobara boliye.`, hi: `${v.part} दोबारा बोलिए।` }),
  which_med: (): Tri => ({ en: "Which medicine?", hinglish: "Kaun si dawai?", hi: "कौन सी दवाई?" }),
  ask_frequency: (v: V): Tri => ({ en: `Frequency for ${v.name}?`, hinglish: `${v.name} kitni baar?`, hi: `${v.name} कितनी बार?` }),
  lasa: (v: V): Tri => ({ en: `Did you say ${v.a} or ${v.b}?`, hinglish: `${v.a} bola ya ${v.b}?`, hi: `${v.a} बोला या ${v.b}?` }),
  not_found: (): Tri => ({ en: "Not found in records.", hinglish: "Records mein nahi mila.", hi: "रिकॉर्ड में नहीं मिला।" }),
  awaiting: (): Tri => ({ en: "Awaiting confirmation.", hinglish: "Confirmation baaki hai.", hi: "पुष्टि बाकी है।" }),
  nothing_pending: (): Tri => ({ en: "Nothing pending.", hinglish: "Kuch baaki nahi.", hi: "कुछ बाकी नहीं।" }),
  items_pending: (v: V): Tri => ({
    en: `${v.n} ${Number(v.n) === 1 ? "item still needs" : "items still need"} confirmation.`,
    hinglish: `${v.n} items ka confirmation baaki hai.`,
    hi: `${v.n} चीज़ों की पुष्टि बाकी है।`,
  }),
  unsaved_next: (v: V): Tri => ({
    en: `${v.n} ${Number(v.n) === 1 ? "item isn't" : "items aren't"} confirmed. Confirm or discard?`,
    hinglish: `${v.n} items confirm nahi hue. Confirm karein ya hata dein?`,
    hi: `${v.n} चीज़ें पुष्ट नहीं हुईं। पुष्टि करें या हटाएँ?`,
  }),
  side_on: (): Tri => ({ en: "Side conversation. Not in notes.", hinglish: "Side baat. Notes mein nahi.", hi: "अलग बातचीत। नोट्स में नहीं।" }),
  side_off: (v: V): Tri => ({ en: `Back to ${v.name}.`, hinglish: `Wapas ${v.name} par.`, hi: `वापस ${v.name} पर।` }),
  paused: (): Tri => ({ en: "Paused.", hinglish: "Pause.", hi: "रोका गया।" }),
  resumed: (): Tri => ({ en: "Resumed. Listening.", hinglish: "Phir shuru. Boliye.", hi: "फिर शुरू। बोलिए।" }),
  offline: (): Tri => ({ en: "You're offline. Saving on this device.", hinglish: "Offline hain. Isi device par save ho raha hai.", hi: "ऑफ़लाइन हैं। इसी डिवाइस पर सेव हो रहा है।" }),
  conflict: (): Tri => ({ en: "One record needs review.", hinglish: "Ek record review chahiye.", hi: "एक रिकॉर्ड की समीक्षा चाहिए।" }),
  nurse_forbidden: (): Tri => ({ en: "Only a doctor can approve prescriptions.", hinglish: "Prescription sirf doctor approve kar sakte hain.", hi: "प्रिस्क्रिप्शन सिर्फ़ डॉक्टर अप्रूव कर सकते हैं।" }),
  doctor_only: (): Tri => ({ en: "Only a doctor can do that.", hinglish: "Yeh sirf doctor kar sakte hain.", hi: "यह सिर्फ़ डॉक्टर कर सकते हैं।" }),
  nurse_only: (): Tri => ({ en: "Only a nurse records doses given.", hinglish: "Dose sirf nurse record karti hain.", hi: "डोज़ सिर्फ़ नर्स रिकॉर्ड करती हैं।" }),
  approved: (): Tri => ({ en: "Approved and saved.", hinglish: "Approve ho gaya.", hi: "अप्रूव हो गया।" }),
  approve_first: (): Tri => ({ en: "Approve first.", hinglish: "Pehle approve karein.", hi: "पहले अप्रूव करें।" }),
  resolve_first: (v: V): Tri => ({ en: `${v.reason}.`, hinglish: `Pehle ${v.n} safety check poora karein.`, hi: `पहले ${v.n} सुरक्षा जाँच पूरी करें।` }),
  locked: (): Tri => ({ en: "Approved record is locked. Say 'Revise prescription'.", hinglish: "Approved record lock hai. 'Revise prescription' boliye.", hi: "अप्रूव्ड रिकॉर्ड लॉक है। 'Revise prescription' बोलिए।" }),
  no_draft: (): Tri => ({ en: "No prescription draft open.", hinglish: "Koi prescription draft khula nahi.", hi: "कोई प्रिस्क्रिप्शन ड्राफ़्ट खुला नहीं।" }),
  printing: (): Tri => ({ en: "Printing prescription.", hinglish: "Prescription print ho raha hai.", hi: "प्रिस्क्रिप्शन प्रिंट हो रहा है।" }),
  whisper_on: (): Tri => ({ en: "Whisper mode on.", hinglish: "Whisper mode on.", hi: "व्हिस्पर मोड चालू।" }),
  whisper_off: (): Tri => ({ en: "Whisper mode off.", hinglish: "Whisper mode off.", hi: "व्हिस्पर मोड बंद।" }),
  night_on: (): Tri => ({ en: "Night ward theme on.", hinglish: "Night mode on.", hi: "नाइट मोड चालू।" }),
  night_off: (): Tri => ({ en: "Day theme on.", hinglish: "Day mode on.", hi: "डे मोड चालू।" }),
  listen_hi: (): Tri => ({ en: "Listening in Hindi.", hinglish: "Hindi mein sun raha hoon.", hi: "हिंदी में सुन रहा हूँ।" }),
  listen_en: (): Tri => ({ en: "Listening in English.", hinglish: "English mein sun raha hoon.", hi: "अंग्रेज़ी में सुन रहा हूँ।" }),
  not_understood: (): Tri => ({ en: "Didn't catch that. Say 'What can I say?'", hinglish: "Samajh nahi aaya. 'What can I say?' boliye.", hi: "समझ नहीं आया। 'What can I say?' बोलिए।" }),
  help: (v: V): Tri => ({ en: `Try: ${v.tips}.`, hinglish: `Boliye: ${v.tips}.`, hi: `बोलिए: ${v.tips}।` }),
  role_set: (v: V): Tri => ({ en: `Signed in as ${v.name}.`, hinglish: `${v.name} sign in.`, hi: `${v.name} साइन इन।` }),
  mic_blocked: (): Tri => ({ en: "Microphone blocked. Allow mic in the address bar.", hinglish: "Mic blocked hai. Address bar mein mic allow karein.", hi: "माइक ब्लॉक है। एड्रेस बार में माइक की अनुमति दें।" }),
  mic_none: (): Tri => ({ en: "Mic not available.", hinglish: "Mic available nahi.", hi: "माइक उपलब्ध नहीं।" }),
  net_needed: (): Tri => ({ en: "Live voice needs internet. Type or use Demo mode.", hinglish: "Live voice ko internet chahiye. Type karein ya Demo mode.", hi: "लाइव वॉइस को इंटरनेट चाहिए। टाइप करें या डेमो मोड।" }),
  tamil_soon: (): Tri => ({ en: "Tamil coming soon. Replying in English.", hinglish: "Tamil jald aayega. English mein jawab.", hi: "तमिल जल्द आएगा। अंग्रेज़ी में जवाब।" }),
  walkin: (v: V): Tri => ({ en: `Walk-in added: token ${v.token}.`, hinglish: `Walk-in add: token ${v.token}.`, hi: `वॉक-इन जोड़ा: टोकन ${v.token}।` }),
  raw: (v: V): Tri => ({ en: String(v.en), hinglish: String(v.hinglish ?? v.en), hi: String(v.hi ?? v.en) }),
};

export type ReplyKey = keyof typeof R;

export function reply(key: ReplyKey, lang: Lang, vars: V = {}): string {
  return R[key](vars)[lang];
}

/** Short state labels, shown beside an icon so state never depends on colour. */
export const STATE_LABEL: Record<string, Tri> = {
  idle: { en: "Ready", hinglish: "Taiyaar", hi: "तैयार" },
  listening: { en: "Listening", hinglish: "Sun raha hai", hi: "सुन रहा है" },
  consulting: { en: "Recording consultation", hinglish: "Consultation record ho raha hai", hi: "कंसल्टेशन रिकॉर्ड हो रहा है" },
  paused: { en: "Paused", hinglish: "Ruka hua", hi: "रुका हुआ" },
  processing: { en: "Structuring notes", hinglish: "Notes ban rahe hain", hi: "नोट्स बन रहे हैं" },
  speaking: { en: "Replying", hinglish: "Jawab", hi: "जवाब" },
  awaiting: { en: "Awaiting confirmation", hinglish: "Confirmation baaki", hi: "पुष्टि बाकी" },
  saved: { en: "Saved", hinglish: "Save ho gaya", hi: "सेव हो गया" },
  error: { en: "Mic problem", hinglish: "Mic problem", hi: "माइक समस्या" },
};
