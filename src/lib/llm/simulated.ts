// The simulated model: a deterministic rule parser for English, Hindi and
// Hinglish consultation speech. It is what runs when no LLM key is set, and
// what the app falls back to if the LLM call fails. It only ever restates
// what a transcript line says; anything it does not recognise is left out.

import { findDrugs, isReportedUse, parseMedicines, type RawMedicine } from "@/lib/safety/drugs";
import { capitalise, findDuration, hasAny, normalise } from "@/lib/text";
import { EMPTY_NOTE, type NoteFields, type NoteItem, type TranscriptLine } from "@/types";

export interface Proposal {
  note: NoteFields;
  rawMedicines: RawMedicine[];
}

// [spoken forms], clinical term
const SYMPTOMS: [string[], string][] = [
  [["bukhar", "bukhaar", "fever", "taap", "बुखार", "फीवर"], "fever"],
  [["body ache", "bodyache", "body pain", "badan dard", "badan mein dard", "sharir mein dard", "बदन दर्द", "बॉडी एक", "बदन में दर्द"], "myalgia"],
  [["khansi", "khaansi", "cough", "खांसी", "खाँसी", "कफ"], "cough"],
  [["sir dard", "sar dard", "sir mein dard", "sar mein dard", "headache", "सिर दर्द", "सर दर्द", "सिर में दर्द", "हेडेक"], "headache"],
  [["ulti", "vomiting", "vomit", "उल्टी"], "vomiting"],
  [["ji machlana", "nausea", "jee machlana", "मतली"], "nausea"],
  [["dast", "loose motion", "loose motions", "diarrhoea", "diarrhea", "दस्त", "लूज मोशन"], "diarrhoea"],
  [["pet dard", "pet mein dard", "stomach pain", "stomach ache", "abdominal pain", "पेट दर्द", "पेट में दर्द"], "abdominal pain"],
  [["chakkar", "dizziness", "giddiness", "चक्कर"], "dizziness"],
  [["kamzori", "kamjori", "weakness", "कमजोरी", "कमज़ोरी"], "weakness"],
  [["thakan", "thakaan", "fatigue", "tiredness", "थकान"], "fatigue"],
  [["saans phoolna", "saans phool", "saans lene mein", "breathlessness", "shortness of breath", "breathing difficulty", "सांस फूल", "साँस फूल"], "breathlessness"],
  [["seene mein dard", "chhati mein dard", "chest pain", "सीने में दर्द", "छाती में दर्द"], "chest pain"],
  [["gala kharab", "gale mein dard", "gala dard", "sore throat", "throat pain", "गला खराब", "गले में दर्द"], "sore throat"],
  [["zukam", "zukaam", "jukam", "nazla", "runny nose", "cold", "जुकाम", "ज़ुकाम", "नाक बह"], "coryza"],
  [["sujan", "soojan", "swelling", "सूजन"], "swelling"],
  [["peshab mein jalan", "burning urine", "burning micturition", "पेशाब में जलन"], "burning micturition"],
  [["jalan", "acidity", "heartburn", "seene mein jalan", "जलन", "एसिडिटी"], "heartburn"],
  [["neend nahi", "neend nahin", "insomnia", "cannot sleep", "can't sleep", "नींद नहीं"], "insomnia"],
  [["bhookh nahi", "bhookh nahin", "bhukh nahi", "loss of appetite", "no appetite", "भूख नहीं"], "loss of appetite"],
  [["khujli", "itching", "खुजली"], "itching"],
  [["kamar dard", "back pain", "backache", "कमर दर्द"], "back pain"],
  [["ghutno mein dard", "joint pain", "jodo mein dard", "जोड़ों में दर्द"], "joint pain"],
  [["thand lagna", "chills", "kapkapi", "ठंड लग"], "chills"],
];

// Symptoms whose spoken form already contains a negative word.
const INHERENTLY_NEGATIVE = new Set(["insomnia", "loss of appetite"]);

const NEGATIONS = ["no", "not", "nahi", "nahin", "nahi hai", "without", "denies", "na", "नहीं", "नही", "bilkul nahi"];

const CONDITIONS: [string[], string][] = [
  [["diabetes", "sugar ki bimari", "sugar ki problem", "sugar hai", "madhumeh", "डायबिटीज", "शुगर"], "diabetes"],
  [["hypertension", "high bp", "bp high", "bp ki problem", "bp ki bimari", "blood pressure", "हाई बीपी", "ब्लड प्रेशर"], "hypertension"],
  [["asthma", "dama", "अस्थमा", "दमा"], "asthma"],
  [["thyroid", "थायराइड"], "thyroid disease"],
  [["tb", "tuberculosis", "टीबी"], "tuberculosis"],
  [["heart attack", "dil ka daura", "हार्ट अटैक"], "myocardial infarction"],
];

const HISTORY_CUES = ["history", "pehle se", "pahle se", "known", "known case", "mujhe", "i have", "patient has", "purani", "purana", "saal se", "years", "family mein", "allergy", "allergic", "smoker", "smoking", "sharab", "alcohol", "tambaku", "मुझे", "पहले से", "एलर्जी"];

const DIAGNOSES: [string[], string][] = [
  [["viral fever", "viral bukhar", "वायरल फीवर", "वायरल बुखार"], "Viral fever"],
  [["viral infection", "viral hai", "वायरल"], "Viral infection"],
  [["upper respiratory tract infection", "urti", "u r t i"], "Upper respiratory tract infection"],
  [["gastroenteritis"], "Gastroenteritis"],
  [["gastritis", "गैस्ट्राइटिस"], "Gastritis"],
  [["acid reflux", "gerd"], "Gastro-oesophageal reflux"],
  [["urinary tract infection", "uti", "u t i"], "Urinary tract infection"],
  [["migraine", "माइग्रेन"], "Migraine"],
  [["typhoid", "टाइफाइड"], "Typhoid fever"],
  [["dengue", "डेंगू"], "Dengue fever"],
  [["malaria", "मलेरिया"], "Malaria"],
  [["tonsillitis"], "Tonsillitis"],
  [["pharyngitis"], "Pharyngitis"],
  [["bronchitis"], "Bronchitis"],
  [["anaemia", "anemia", "khoon ki kami", "खून की कमी"], "Anaemia"],
  [["uncontrolled hypertension", "bp uncontrolled", "bp control mein nahi"], "Uncontrolled hypertension"],
  [["uncontrolled diabetes", "sugar uncontrolled", "sugar control mein nahi"], "Uncontrolled diabetes"],
];

const DIAGNOSIS_CUES = ["diagnosis", "impression", "lag raha hai", "lag rahi hai", "lagta hai", "looks like", "seems like", "seems to be", "this is", "it is", "its", "it's", "case of", "ye", "yeh", "aapko", "लग रहा है", "लगता है", "यह", "ये", "आपको"];

const ADVICE: [string[], string][] = [
  [["rest", "aaram", "bed rest", "आराम"], "Rest"],
  [["plenty of fluids", "fluids", "pani zyada", "paani zyada", "zyada pani", "zyada paani", "khoob pani", "khoob paani", "पानी ज्यादा", "ज्यादा पानी", "खूब पानी"], "Plenty of fluids"],
  [["steam", "bhaap", "भाप"], "Steam inhalation"],
  [["salt kam", "namak kam", "low salt", "less salt", "नमक कम"], "Low-salt diet"],
  [["oily", "tel kam", "masala kam", "spicy", "tala hua", "तला हुआ"], "Avoid oily and spicy food"],
  [["walk", "exercise", "sair", "टहलना"], "Daily walk"],
  [["sugar check", "sugar monitor", "sugar chart"], "Monitor blood sugar at home"],
  [["bp check", "bp monitor", "bp chart", "bp record"], "Monitor BP at home"],
  [["garam pani", "warm water", "gargle", "garare", "गरारे"], "Warm saline gargles"],
];

const TESTS: [string[], string][] = [
  [["cbc", "c b c", "complete blood count", "सीबीसी"], "CBC"],
  [["lft", "l f t", "liver function"], "LFT"],
  [["kft", "k f t", "rft", "kidney function"], "KFT"],
  [["hba1c", "hb a1c", "h b a 1 c", "a1c"], "HbA1c"],
  [["ecg", "e c g", "ईसीजी"], "ECG"],
  [["x ray", "xray", "x-ray", "एक्स रे"], "X-ray"],
  [["urine routine", "urine test", "urine r m", "पेशाब की जांच"], "Urine routine"],
  [["fasting sugar", "fbs", "blood sugar", "sugar test", "शुगर टेस्ट"], "Blood sugar"],
  [["thyroid profile", "tsh", "t s h"], "Thyroid profile"],
  [["lipid profile"], "Lipid profile"],
  [["dengue test", "ns1", "n s 1", "dengue ns1"], "Dengue NS1"],
  [["malaria test", "mp test", "malaria parasite"], "Malaria parasite test"],
  [["widal"], "Widal"],
  [["ultrasound", "usg", "sonography", "अल्ट्रासाउंड"], "Ultrasound"],
  [["echo", "2d echo"], "Echocardiogram"],
];

const TEST_CUES = ["karwa", "karwao", "karwaiye", "karao", "karaiye", "karwana", "karana", "karwa lo", "karwa lijiye", "test", "tests", "advise", "advised", "get", "send", "likh", "order", "check", "investigation", "investigations", "jaanch", "janch", "कराओ", "करवा", "जांच", "करवाइए", "कराइए"];

const FOLLOWUP_CUES = ["follow up", "follow-up", "followup", "wapas aana", "wapas aaiye", "wapas aaiyega", "wapas aao", "dobara dikha", "dobara dikhana", "phir dikhana", "dikhana", "dikhaiye", "review after", "review in", "come back", "aaiyega", "फॉलो अप", "वापस आना", "वापस आइए", "दिखाना", "दिखाइए"];

const EXAM_PHRASES: [string[], string][] = [
  [["chest clear", "lungs clear", "chest is clear", "seena saaf"], "Chest clear"],
  [["throat congested", "throat is congested", "gala laal", "throat red", "throat is red"], "Throat congested"],
  [["abdomen soft", "pet soft", "abdomen is soft"], "Abdomen soft"],
  [["no tenderness"], "No tenderness"],
  [["heart sounds normal", "s1 s2 normal"], "Heart sounds normal"],
  [["pallor", "pale"], "Pallor present"],
  [["pedal edema", "pedal oedema", "pairon mein sujan"], "Pedal oedema"],
  [["wheeze", "wheezing"], "Wheeze present"],
  [["tonsils enlarged", "tonsil enlarged"], "Tonsils enlarged"],
];

function splitClauses(norm: string): string[] {
  return norm
    .split(/\s,\s|\s(?:aur|and|lekin|but|par|और|लेकिन)\s/)
    .map((c) => c.trim())
    .filter(Boolean);
}

function matchAll(norm: string, table: [string[], string][]): string[] {
  const out: string[] = [];
  for (const [phrases, value] of table) {
    if (hasAny(norm, phrases) && !out.includes(value)) out.push(value);
  }
  return out;
}

/** Vitals a doctor states during examination: "BP 140 over 90", "temperature 101". */
function examFindings(norm: string): string[] {
  const out: string[] = [];
  const bp = norm.match(/(?:bp|blood pressure|बीपी)\s*(?:is|hai|=)?\s*(\d{2,3})\s*(?:\/|over|by|upon|baai|bata)\s*(\d{2,3})/);
  if (bp) out.push(`BP ${bp[1]}/${bp[2]} mmHg`);
  const pulse = norm.match(/(?:pulse|heart rate|nabz|पल्स)\s*(?:is|hai|=|rate)?\s*(\d{2,3})/);
  if (pulse) out.push(`Pulse ${pulse[1]}/min`);
  const temp = norm.match(/(?:temperature|temp|taapmaan|टेम्परेचर)\s*(?:is|hai|=)?\s*(\d{2,3}(?:\.\d)?)/);
  if (temp) out.push(`Temperature ${temp[1]}°F`);
  const spo2 = norm.match(/(?:spo2|sp o2|oxygen|saturation)\s*(?:is|hai|=|level)?\s*(\d{2,3})/);
  if (spo2) out.push(`SpO2 ${spo2[1]}%`);
  out.push(...matchAll(norm, EXAM_PHRASES));
  return out;
}

const QUESTION_WORDS = ["kya", "kab se", "kitne din", "koi", "any", "do you", "have you", "is there", "hai kya", "toh nahi", "क्या", "कब से", "कोई"];

/** The doctor asking about a symptom, not reporting one. */
export function isQuestion(line: TranscriptLine): boolean {
  if (/[?？]\s*$/.test(line.text.trim())) return true;
  return line.speaker === "doctor" && hasAny(normalise(line.text), QUESTION_WORDS);
}

class FieldBuilder {
  items: NoteItem[] = [];
  private keys = new Map<string, number>();

  /** Adds an item, or updates it (recording the old value) when the key repeats. */
  put(key: string, text: string, source: number) {
    const at = this.keys.get(key);
    if (at === undefined) {
      this.keys.set(key, this.items.length);
      this.items.push({ text, sources: [source] });
      return;
    }
    const item = this.items[at];
    if (!item.sources.includes(source)) item.sources.push(source);
    if (item.text !== text) {
      item.changedFrom = item.text;
      item.text = text;
    }
  }
}

export function simulateStructure(lines: TranscriptLine[]): Proposal {
  const symptoms = new FieldBuilder();
  const history = new FieldBuilder();
  const examination = new FieldBuilder();
  const diagnosis = new FieldBuilder();
  const plan = new FieldBuilder();
  const followUp = new FieldBuilder();
  const rawMedicines: RawMedicine[] = [];
  const tests: { names: string[]; sources: number[] } = { names: [], sources: [] };

  for (const line of lines) {
    if (line.speaker === "side") continue;
    const norm = normalise(line.text);
    if (!norm) continue;

    // Medicines: an order from the doctor, or the patient reporting past use.
    const drugHits = findDrugs(line.text);
    if (drugHits.length) {
      if (isReportedUse(line.text)) {
        for (const h of drugHits) history.put(`taking:${h.entry.name}`, `Reports taking ${h.entry.name}`, line.idx);
      } else {
        rawMedicines.push(...parseMedicines(line.text, line.idx));
      }
    }

    // Follow-up
    if (hasAny(norm, FOLLOWUP_CUES) || /\b(?:din|days?|hafte|weeks?)\s+(?:baad|mein|me|later)\b.*\b(?:aana|aaiye|dikha|milna|milo)/.test(norm)) {
      const d = findDuration(norm);
      followUp.put("followup", d ? `Review after ${d.text}` : "Follow-up advised", line.idx);
    }

    // Investigations
    const lineTests = matchAll(norm, TESTS);
    if (lineTests.length && TEST_CUES.some((c) => norm.includes(c))) {
      for (const t of lineTests) if (!tests.names.includes(t)) tests.names.push(t);
      tests.sources.push(line.idx);
    }

    // Advice
    if (!drugHits.length) {
      for (const a of matchAll(norm, ADVICE)) plan.put(a, a, line.idx);
    }

    // Examination
    for (const f of examFindings(norm)) examination.put(f.split(" ")[0], f, line.idx);

    // Diagnosis: only when the doctor's wording states one.
    const hasDxCue = hasAny(norm, DIAGNOSIS_CUES);
    const dx = matchAll(norm, DIAGNOSES);
    if (hasDxCue && dx.length && line.speaker !== "patient") {
      // Prefer the most specific match ("Viral fever" over "Viral infection").
      diagnosis.put("dx", dx[0], line.idx);
    }

    // History: a known condition, said with a history cue.
    const conditions = matchAll(norm, CONDITIONS);
    if (conditions.length && hasAny(norm, HISTORY_CUES) && !(hasDxCue && dx.length)) {
      const d = findDuration(norm);
      for (const c of conditions) history.put(c, `Known ${c}${d ? ` for ${d.text}` : ""}`, line.idx);
    }
    if (hasAny(norm, ["allergy", "allergic", "एलर्जी"])) {
      history.put("allergy", hasAny(norm, NEGATIONS) ? "No known drug allergy" : capitalise(line.text.trim().replace(/[.।]+$/, "")), line.idx);
    }

    // Symptoms, clause by clause so each one keeps its own negation and duration.
    // A question ("Khansi hai?") is not a finding; only the answer is.
    if (!drugHits.length && !dx.length && !isQuestion(line)) {
      for (const clause of splitClauses(norm)) {
        for (const [phrases, term] of SYMPTOMS) {
          if (!hasAny(clause, phrases)) continue;
          const negated = !INHERENTLY_NEGATIVE.has(term) && hasAny(clause, NEGATIONS);
          const d = findDuration(clause);
          symptoms.put(term, negated ? `No ${term}` : `${capitalise(term)}${d ? ` for ${d.text}` : ""}`, line.idx);
        }
      }
    }
  }

  if (tests.names.length) {
    plan.items.unshift({ text: `Investigations: ${tests.names.join(", ")}`, sources: Array.from(new Set(tests.sources)) });
  }

  // Chief complaint: the first symptom the patient has (not one they deny).
  const chief = symptoms.items.find((s) => !s.text.startsWith("No "));

  return {
    note: {
      ...EMPTY_NOTE,
      chiefComplaint: chief ? [{ ...chief }] : [],
      symptoms: symptoms.items,
      history: history.items,
      examination: examination.items,
      diagnosis: diagnosis.items,
      plan: plan.items,
      followUp: followUp.items,
    },
    rawMedicines,
  };
}
