// Simulated clinical extraction. Deterministic keyword rules over the transcript, in English,
// Hinglish (Roman Hindi) and Hindi (Devanagari). It only ever reports what a line literally says:
// nothing is inferred, completed or guessed. Anything it cannot find is reported as missing.
import type { Fact, NoteSection, NoteLine, Patient, RxDraft, RxItem, TranscriptLine, Consultation } from './types';

let seq = 0;
const uid = (p: string) => `${p}${Date.now().toString(36)}${(seq++).toString(36)}`;

/* ---------- numbers ---------- */
const NUM_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fourteen: 14,
  ek: 1, do: 2, teen: 3, char: 4, chaar: 4, panch: 5, paanch: 5, chhe: 6, che: 6, saat: 7, aath: 8, nau: 9, das: 10, chaudah: 14,
  'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'छह': 6, 'छः': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10,
};
const NUM = `(\\d+|${Object.keys(NUM_WORDS).join('|')})`;
const toNum = (s: string) => (/^\d+$/.test(s) ? Number(s) : NUM_WORDS[s.toLowerCase()] ?? NaN);

/* ---------- drugs ---------- */
export interface Drug { key: string; brand: string; generic: string; form: string; cls: string[]; strength?: string; aliases: string[] }
export const DRUGS: Drug[] = [
  { key: 'dolo', brand: 'Dolo 650', generic: 'Paracetamol', form: 'Tab.', cls: ['analgesic'], strength: '650 mg', aliases: ['dolo 650', 'dolo', 'डोलो'] },
  { key: 'crocin', brand: 'Crocin', generic: 'Paracetamol', form: 'Tab.', cls: ['analgesic'], aliases: ['crocin', 'क्रोसिन'] },
  { key: 'paracetamol', brand: 'Paracetamol', generic: 'Paracetamol', form: 'Tab.', cls: ['analgesic'], aliases: ['paracetamol', 'पैरासिटामोल'] },
  { key: 'augmentin', brand: 'Augmentin', generic: 'Amoxicillin + Clavulanic acid', form: 'Tab.', cls: ['penicillin', 'antibiotic'], aliases: ['augmentin', 'amoxyclav', 'ऑगमेंटिन'] },
  { key: 'amoxicillin', brand: 'Amoxicillin', generic: 'Amoxicillin', form: 'Cap.', cls: ['penicillin', 'antibiotic'], aliases: ['amoxicillin', 'amoxycillin', 'mox', 'एमोक्सिसिलिन'] },
  { key: 'azithromycin', brand: 'Azithromycin', generic: 'Azithromycin', form: 'Tab.', cls: ['macrolide', 'antibiotic'], aliases: ['azithromycin', 'azithral', 'azee', 'एज़िथ्रोमाइसिन'] },
  { key: 'cefixime', brand: 'Cefixime', generic: 'Cefixime', form: 'Tab.', cls: ['cephalosporin', 'antibiotic'], aliases: ['cefixime', 'taxim-o', 'zifi'] },
  { key: 'cetirizine', brand: 'Cetirizine', generic: 'Cetirizine', form: 'Tab.', cls: ['antihistamine'], aliases: ['cetirizine', 'cetzine', 'okacet', 'सेटिरिज़िन', 'सेट्रीज़ीन'] },
  { key: 'levocetirizine', brand: 'Levocetirizine', generic: 'Levocetirizine', form: 'Tab.', cls: ['antihistamine'], aliases: ['levocetirizine', 'levocet'] },
  { key: 'montelukast', brand: 'Montelukast', generic: 'Montelukast', form: 'Tab.', cls: ['leukotriene'], aliases: ['montelukast', 'montair'] },
  { key: 'pantoprazole', brand: 'Pantoprazole', generic: 'Pantoprazole', form: 'Tab.', cls: ['ppi'], aliases: ['pantoprazole', 'pantop', 'pan 40', 'pan-d', 'pan d', 'पैंटोप्राज़ोल'] },
  { key: 'omeprazole', brand: 'Omeprazole', generic: 'Omeprazole', form: 'Cap.', cls: ['ppi'], aliases: ['omeprazole', 'omez'] },
  { key: 'ibuprofen', brand: 'Ibuprofen', generic: 'Ibuprofen', form: 'Tab.', cls: ['nsaid'], aliases: ['ibuprofen', 'brufen', 'combiflam', 'आइबुप्रोफेन'] },
  { key: 'diclofenac', brand: 'Diclofenac', generic: 'Diclofenac', form: 'Tab.', cls: ['nsaid'], aliases: ['diclofenac', 'voveran'] },
  { key: 'naproxen', brand: 'Naproxen', generic: 'Naproxen', form: 'Tab.', cls: ['nsaid'], aliases: ['naproxen', 'naprosyn'] },
  { key: 'aspirin', brand: 'Aspirin', generic: 'Aspirin', form: 'Tab.', cls: ['nsaid', 'salicylate'], aliases: ['aspirin', 'ecosprin'] },
  { key: 'cotrimoxazole', brand: 'Cotrimoxazole', generic: 'Sulfamethoxazole + Trimethoprim', form: 'Tab.', cls: ['sulfonamide', 'antibiotic'], aliases: ['cotrimoxazole', 'septran', 'bactrim'] },
  { key: 'ondansetron', brand: 'Ondansetron', generic: 'Ondansetron', form: 'Tab.', cls: ['antiemetic'], aliases: ['ondansetron', 'emeset', 'ondem'] },
  { key: 'ors', brand: 'ORS', generic: 'Oral rehydration salts', form: 'Sachet', cls: ['fluid'], aliases: ['ors', 'electral'] },
  { key: 'salbutamol', brand: 'Salbutamol', generic: 'Salbutamol', form: 'Inh.', cls: ['bronchodilator'], aliases: ['salbutamol', 'asthalin'] },
  { key: 'metformin', brand: 'Metformin', generic: 'Metformin', form: 'Tab.', cls: ['biguanide'], aliases: ['metformin', 'glycomet', 'मेटफॉर्मिन'] },
  { key: 'telmisartan', brand: 'Telmisartan', generic: 'Telmisartan', form: 'Tab.', cls: ['arb'], aliases: ['telmisartan', 'telma'] },
  { key: 'amlodipine', brand: 'Amlodipine', generic: 'Amlodipine', form: 'Tab.', cls: ['ccb'], aliases: ['amlodipine', 'amlong'] },
  { key: 'codeine', brand: 'Codeine syrup', generic: 'Codeine', form: 'Syp.', cls: ['opioid'], aliases: ['codeine', 'corex'] },
];
const ALLERGY_CLASS: [RegExp, string][] = [
  [/penicillin|amoxi|augmentin/i, 'penicillin'], [/sulfa|sulpha|sulfonamide|septran|cotrimox/i, 'sulfonamide'],
  [/ibuprofen|diclofenac|nsaid|naproxen|aspirin/i, 'nsaid'], [/codeine|opioid/i, 'opioid'], [/cephalo|cef/i, 'cephalosporin'],
];
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const wordRe = (alias: string) => (/^[a-z]/i.test(alias) ? new RegExp(`(^|[^a-z])${esc(alias)}(?![a-z])`, 'i') : new RegExp(esc(alias)));

export function allergyConflict(drug: Pick<Drug, 'cls' | 'generic' | 'brand'>, patient: Patient): { substance: string; reason: string } | undefined {
  for (const a of patient.allergies) {
    const direct = new RegExp(esc(a.substance.split(' ')[0]), 'i').test(`${drug.generic} ${drug.brand}`);
    const cls = ALLERGY_CLASS.find(([re]) => re.test(a.substance))?.[1];
    if (direct || (cls && drug.cls.includes(cls))) {
      return { substance: a.substance, reason: `${drug.brand}${drug.generic !== drug.brand ? ` (${drug.generic})` : ''} ${direct ? 'is' : `belongs to the ${cls} group, which includes`} a recorded allergy: ${a.substance} — ${a.reaction}.` };
    }
  }
  return undefined;
}

/* ---------- medicine parsing (one line of text) ---------- */
const FREQ: [RegExp, string][] = [
  [/\b(tds|tid|thrice daily|three times a day|3 times a day|din (me|mein|main) teen baar|teen baar)\b|दिन में तीन बार|तीन बार/i, 'Three times a day (1-1-1)'],
  [/\b(bd|bid|twice daily|twice a day|two times a day|din (me|mein|main) do baar|do baar|subah[- ]shaam)\b|दिन में दो बार|दो बार|सुबह[- ]शाम/i, 'Twice a day (1-0-1)'],
  [/\b(hs|at night|at bedtime|raat ko|sone se pehle)\b|रात को|सोने से पहले/i, 'Once at night (0-0-1)'],
  [/\b(od|once daily|once a day|din (me|mein|main) ek baar|ek baar|roz ek)\b|दिन में एक बार|एक बार/i, 'Once a day (1-0-0)'],
  [/\b(sos|if needed|when needed|as needed|zaroorat pade toh|zarurat pade to)\b|ज़रूरत पड़े तो|जरूरत पड़े तो/i, 'When needed (SOS)'],
  [/\b(subah|in the morning|every morning)\b|सुबह/i, 'Once in the morning (1-0-0)'],
];
const INSTR: [RegExp, string][] = [
  [/khaali pet|khali pet|empty stomach|before breakfast|nashte se pehle|खाली पेट/i, 'Before breakfast, on an empty stomach'],
  [/khane ke baad|khaane ke baad|after food|after meals|खाने के बाद/i, 'After food'],
  [/khane se pehle|before food|before meals|खाने से पहले/i, 'Before food'],
];
const DUR_RE = new RegExp(`${NUM}\\s*(din|days?|hafte|hafta|weeks?|mahine|months?|दिन|हफ्ते|हफ़्ते|महीने)`, 'i');
const DOSE_RE = /(\d+(?:\.\d+)?)\s*(mg|mcg|ml|g|gm|मिलीग्राम)\b/i;

function durationOf(text: string): string {
  const m = text.match(DUR_RE);
  if (!m) return '';
  const n = toNum(m[1]);
  if (!n) return '';
  const u = m[2].toLowerCase();
  const unit = /hafte|hafta|week|हफ्ते|हफ़्ते/.test(u) ? 'week' : /mahine|month|महीने/.test(u) ? 'month' : 'day';
  return `${n} ${unit}${n > 1 ? 's' : ''}`;
}

export function findDrugs(text: string): { drug: Drug; index: number }[] {
  const out: { drug: Drug; index: number }[] = [];
  for (const drug of DRUGS) {
    for (const a of drug.aliases) {
      const m = text.match(wordRe(a));
      if (m && m.index !== undefined) {
        const index = m.index + (m[1]?.length ?? 0);
        if (!out.some((o) => Math.abs(o.index - index) < 3 || (o.drug.generic === drug.generic && Math.abs(o.index - index) < 12))) out.push({ drug, index });
        break;
      }
    }
  }
  return out.sort((a, b) => a.index - b.index);
}

export function parseMedicines(text: string, patient?: Patient): RxItem[] {
  const found = findDrugs(text);
  return found.map(({ drug, index }, i) => {
    const seg = text.slice(index, found[i + 1]?.index ?? text.length);
    const after = seg.replace(new RegExp(drug.aliases.map(esc).join('|'), 'i'), '');
    const doseM = after.match(DOSE_RE);
    const bareStrength = after.match(/^\s*(\d{2,4})(?!\s*(din|day|days|baar|times|दिन))\b/i);
    const dose = doseM ? `${doseM[1]} ${doseM[2].toLowerCase().replace('gm', 'g').replace('मिलीग्राम', 'mg')}` : bareStrength ? `${bareStrength[1]} mg` : drug.strength ?? '';
    const frequency = FREQ.find(([re]) => re.test(seg))?.[1] ?? '';
    const duration = durationOf(after.replace(/^[\s,]*\d{2,4}(\.\d+)?\s*(mg|mcg|ml|g)?/i, ' '));
    const instructions = INSTR.filter(([re]) => re.test(seg)).map(([, s]) => s).join('; ');
    return {
      id: uid('rx'), form: drug.form, name: drug.brand, generic: drug.generic !== drug.brand ? drug.generic : undefined,
      dose, frequency, duration, instructions,
      allergy: patient ? allergyConflict(drug, patient) : undefined,
    };
  });
}

export function medicineText(m: RxItem) {
  const parts = [`${m.form} ${m.name}${m.generic ? ` (${m.generic})` : ''}`, m.dose || 'dose not stated', m.frequency || 'frequency not stated', m.duration ? `for ${m.duration}` : 'duration not stated'];
  if (m.instructions) parts.push(m.instructions.toLowerCase());
  return parts.join(', ');
}

export function missingFields(m: RxItem): ('dose' | 'frequency' | 'duration')[] {
  const out: ('dose' | 'frequency' | 'duration')[] = [];
  if (!m.dose.trim()) out.push('dose');
  if (!m.frequency.trim()) out.push('frequency');
  if (!m.duration.trim()) out.push('duration');
  return out;
}

/* ---------- fact extraction ---------- */
const SYMPTOMS: [RegExp, string][] = [
  [/bukhar|bukhaar|fever|बुखार|ताप/i, 'Fever'],
  [/body ?(mein )?(dard|ache|pain)|badan dard|bodyache|myalgia|बदन दर्द|शरीर में दर्द/i, 'Body ache'],
  [/khansi|khaansi|cough|खांसी|खाँसी/i, 'Cough'],
  [/gale (mein|me) (kharash|dard)|sore throat|throat (is )?(sore|pain)|गले में खराश|गले में दर्द/i, 'Sore throat'],
  [/sir ?dard|sar ?dard|headache|सिर ?दर्द|सर दर्द/i, 'Headache'],
  [/ulti|vomit|उल्टी/i, 'Vomiting'],
  [/dast|loose motion|diarrh|दस्त/i, 'Loose stools'],
  [/saans (lene )?(mein|me) (dikkat|taklif|takleef)|breathless|shortness of breath|सांस लेने में (दिक्कत|तकलीफ)|सांस फूल/i, 'Breathlessness'],
  [/(seene|chhati) (mein|me) dard|chest pain|सीने में दर्द/i, 'Chest pain'],
  [/kamzori|weakness|fatigue|कमज़ोरी|कमजोरी/i, 'Weakness'],
  [/chakkar|dizz|चक्कर/i, 'Dizziness'],
  [/naak (beh|bah)|runny nose|zukaam|jukam|जुकाम|नाक बह/i, 'Runny nose'],
  [/pet (mein|me) dard|abdominal pain|stomach pain|पेट में दर्द/i, 'Abdominal pain'],
  [/jalan|burning|acidity|जलन|एसिडिटी/i, 'Acidity / burning'],
  [/ghutno|knee pain|घुटनों/i, 'Knee pain'],
];
const NEG_AFTER = /^[^.?!,]{0,24}?\b(nahi|nahin|nahi hai|nahin hai|no|not|theek hai|thik hai)\b|^[^.?!,]{0,24}?(नहीं|ठीक है)/i;
const NEG_BEFORE = /(\bno|\bdenies|\bwithout|\bkoi)\s+[a-z ]{0,10}$|(कोई)\s*$/i;
const SEVERITY = /thod(a|i|ee)|mild|halk(a|i)|थोड़ी|थोड़ा|हल्की/i;

const EXAM: [RegExp, string][] = [
  [/throat (is )?(thoda |thodi |slightly )?(red|congested)|gala (laal|lal)|गला (लाल|सूजा)|congested throat|pharynx (red|congested)/i, 'Throat congested'],
  [/chest (is )?clear|chest saaf|छाती साफ|lungs clear|clear chest/i, 'Chest clear on auscultation'],
  [/tonsil(s)? (enlarged|badhe|swollen)/i, 'Tonsils enlarged'],
  [/pet (naram|soft)|abdomen (is )?soft|पेट नरम/i, 'Abdomen soft, non-tender'],
  [/wheez|सीटी/i, 'Wheeze heard'],
  [/crepitations|creps/i, 'Crepitations heard'],
  [/pallor|peela|पीलापन/i, 'Pallor present'],
];
const TESTS: [RegExp, string][] = [
  [/\bcbc\b|complete blood count|सीबीसी/i, 'CBC'],
  [/fasting (blood )?sugar|\bfbs\b|फास्टिंग शुगर/i, 'Fasting blood sugar'],
  [/hba1c|a1c/i, 'HbA1c'],
  [/\blft\b|liver function/i, 'LFT'],
  [/\bkft\b|\brft\b|kidney function|renal function/i, 'KFT'],
  [/\btsh\b|thyroid (test|profile)/i, 'TSH'],
  [/urine (routine|test|r\/m)|पेशाब (की )?जांच/i, 'Urine routine'],
  [/chest x-?ray|एक्स-?रे/i, 'Chest X-ray'],
  [/\becg\b|ईसीजी/i, 'ECG'],
  [/lipid profile/i, 'Lipid profile'],
  [/dengue|ns1|डेंगू/i, 'Dengue NS1'],
  [/malaria|मलेरिया/i, 'Malaria antigen'],
];
const ADVICE: [RegExp, string][] = [
  [/gargle|garare|गरारे/i, 'Warm saline gargles'],
  [/paani zyada|pani zyada|zyada paani|plenty of (fluids|water)|fluids|पानी ज़्यादा|पानी ज्यादा|खूब पानी/i, 'Plenty of oral fluids'],
  [/rest kar|aaram|take rest|adequate rest|आराम/i, 'Adequate rest'],
  [/sugar (check|monitor)|monitor (your |blood )?sugar|शुगर (चेक|जांच)/i, 'Monitor blood sugar at home'],
  [/steam|bhaap|भाप/i, 'Steam inhalation'],
  [/(tel|oily|tala hua).{0,12}(avoid|band|mat|kam)|avoid oily|तला हुआ/i, 'Avoid oily food'],
  [/thanda (paani|pani|khana).{0,10}(avoid|mat|nahi)|avoid cold|ठंडा/i, 'Avoid cold drinks and food'],
];

function factsFromLine(line: TranscriptLine): Fact[] {
  const t = line.text;
  const out: Fact[] = [];
  const add = (f: Omit<Fact, 'id' | 'lineId'>) => out.push({ ...f, id: `${line.id}:${out.length}`, lineId: line.id });

  // symptoms with optional duration ("teen din se", "for 3 days", "तीन दिन से")
  const dur = t.match(new RegExp(`${NUM}\\s*(din|days?|दिन|hafte|weeks?|हफ्ते)\\s*(se|से|ago|now)?`, 'i'));
  const sinceDur = dur && (/se|से|ago|now|since|for/i.test(dur[0] + t.slice(Math.max(0, (dur.index ?? 0) - 6), dur.index)) ? durationOf(dur[0]) : '');
  let first = true;
  for (const [re, label] of SYMPTOMS) {
    const m = t.match(re);
    if (!m || m.index === undefined) continue;
    if (label === 'Fever' && /thermometer|temperature/i.test(t) && line.speaker === 'doctor' && !/\?/.test(t)) continue;
    if (line.speaker === 'doctor' && (/\?/.test(t) || !/complain|c\/o|patient (has|ko|reports)|history of|शिकायत/i.test(t))) continue; // a doctor's question or plan is not a finding
    const after = t.slice(m.index + m[0].length);
    const before = t.slice(0, m.index);
    const negative = NEG_AFTER.test(after) || NEG_BEFORE.test(before);
    const sev = SEVERITY.test(before.slice(-12)) ? 'mild' : '';
    add({ kind: 'symptom', label, detail: negative ? 'denied' : [first && sinceDur ? sinceDur : '', sev].filter(Boolean).join(', ') || undefined, negative });
    if (!negative) first = false;
  }

  if (line.speaker === 'patient' && /saans (theek|thik|normal)|breathing (is )?(fine|normal|ok)|सांस ठीक/i.test(t) && !out.some((f) => f.label === 'Breathlessness')) add({ kind: 'symptom', label: 'Breathlessness', detail: 'denied', negative: true });

  // vitals
  const bp = t.match(/(?:bp|blood pressure|बीपी)\D{0,12}(\d{2,3})\s*(?:\/|over|by|बटा)\s*(\d{2,3})/i);
  if (bp) add({ kind: 'vital', label: 'Blood pressure', detail: `${bp[1]}/${bp[2]} mmHg${line.speaker === 'patient' ? ' (reported)' : ''}` });
  const temp = t.match(/(?:temperature|temp|bukhar|fever|thermometer|बुखार|तापमान)\D{0,30}?(\d{2,3}(?:\.\d)?)(?!\s*(din|days|दिन))/i) ?? t.match(/\b(9[7-9](?:\.\d)?|10[0-6](?:\.\d)?)\b(?=\s*(tha|thi|hai|degree|°|f\b|था|है))/i);
  if (temp && Number(temp[1]) >= 95 && Number(temp[1]) <= 107) add({ kind: 'vital', label: 'Temperature', detail: `${temp[1]} °F${line.speaker === 'patient' ? ' (reported)' : ''}` });
  const pulse = t.match(/(?:pulse|heart rate|नब्ज़|नाड़ी)\D{0,8}(\d{2,3})/i);
  if (pulse) add({ kind: 'vital', label: 'Pulse', detail: `${pulse[1]} /min` });
  const spo2 = t.match(/(?:spo2|sp o2|oxygen|saturation|ऑक्सीजन)\D{0,8}(\d{2,3})/i);
  if (spo2) add({ kind: 'vital', label: 'SpO₂', detail: `${spo2[1]}%` });
  const sugar = t.match(/(?:sugar|glucose|शुगर)\D{0,24}?(\d{2,3})(?!\s*(din|days|दिन|mg\s*tab))/i);
  if (sugar && !/fasting sugar karwa|fasting blood sugar test/i.test(t) && Number(sugar[1]) >= 50) add({ kind: 'vital', label: 'Blood sugar', detail: `${sugar[1]} mg/dL${line.speaker === 'patient' ? ' (reported, home)' : ''}` });

  if (line.speaker === 'doctor' && !/\?\s*$/.test(t)) {
    for (const [re, label] of EXAM) if (re.test(t)) add({ kind: 'exam', label });
    const dx = t.match(/(?:lagta hai|looks like|seems like|diagnosis is|impression is|most likely|likely)\s+(?:ki\s+)?(?:ye\s+|it'?s\s+|a\s+|an\s+)?(.+?)(?:\s+(?:hai|है|ho sakta hai))?[.!]?$/i) ?? t.match(/लगता है\s+(?:कि\s+)?(.+?)\s*(?:है|हो सकता है)?[।.]?$/);
    if (dx && dx[1].length > 3 && dx[1].length < 80 && !/\?/.test(t)) add({ kind: 'assessment', label: dx[1].replace(/\s+hai$/i, '').trim() });
    for (const med of parseMedicines(t)) add({ kind: 'medicine', label: med.name, detail: [med.dose, med.frequency.replace(/ \(.+\)/, ''), med.duration].filter(Boolean).join(' · ') || undefined });
    for (const [re, label] of TESTS) if (re.test(t)) add({ kind: 'test', label });
    for (const [re, label] of ADVICE) if (re.test(t)) add({ kind: 'advice', label });
    const fu = t.match(new RegExp(`${NUM}\\s*(din|days?|hafte|weeks?|दिन|हफ्ते)\\s*(baad|later|बाद)|follow[- ]?up (after|in)\\s*${NUM}\\s*(days?|weeks?)|review (after|in)\\s*${NUM}\\s*(days?|weeks?)`, 'i'));
    if (fu) {
      const d = durationOf(fu[0]);
      const earlier = /pehle aana|pehle aa jana|earlier if|पहले आ/i.test(t) ? '; earlier if symptoms persist or worsen' : '';
      add({ kind: 'followup', label: `Review after ${d}${earlier}` });
    }
  }
  return out;
}

export function extractFacts(lines: TranscriptLine[]): Fact[] {
  return lines.flatMap(factsFromLine);
}

/* ---------- notes ---------- */
const nl = (text: string, source: NoteLine['source'], hint?: string): NoteLine => ({ id: uid('n'), text, source, hint });

export const SECTION_TITLES: Record<NoteSection['key'], string> = {
  cc: 'Chief complaint', hpi: 'History of present illness', past: 'Past history', exam: 'Examination',
  assessment: 'Assessment', plan: 'Plan', advice: 'Advice', followup: 'Follow-up',
};

export function buildNotes(c: Consultation, p: Patient): NoteSection[] {
  const facts = extractFacts(c.transcript);
  const sym = facts.filter((f) => f.kind === 'symptom');
  const pos = dedupe(sym.filter((f) => !f.negative));
  const neg = dedupe(sym.filter((f) => f.negative));
  const vit = facts.filter((f) => f.kind === 'vital');

  const cc: NoteLine[] = pos.length
    ? [nl(pos.slice(0, 3).map((f, i) => (i === 0 ? f.label : f.label.toLowerCase()) + (f.detail && /day|week/.test(f.detail) ? ` for ${f.detail.replace(/, mild/, '')}` : '')).join(', ') + '.', 'consultation')]
    : [nl('No presenting complaint was stated in the consultation.', 'missing', 'Add the chief complaint')];

  const hpi: NoteLine[] = [];
  for (const f of pos) hpi.push(nl(`${f.label}${f.detail ? ` (${f.detail})` : ''}.`, 'consultation'));
  for (const f of vit.filter((v) => /reported/.test(v.detail ?? ''))) hpi.push(nl(`${f.label} ${f.detail}.`, 'consultation'));
  if (neg.length) hpi.push(nl(`Denies ${neg.map((f) => f.label.toLowerCase()).join(', ')}.`, 'consultation'));
  if (!hpi.length) hpi.push(nl('No history of the present illness was captured.', 'missing', 'Add onset, duration and course'));

  const past: NoteLine[] = [];
  if (p.conditions.length) past.push(nl(`Known: ${p.conditions.join('; ')}.`, 'records'));
  if (p.medicines.length) past.push(nl(`Current medicines: ${p.medicines.map((m) => `${m.name} ${m.dose} ${m.frequency}`).join('; ')}.`, 'records'));
  past.push(p.allergies.length ? nl(`Allergies: ${p.allergies.map((a) => `${a.substance} (${a.reaction})`).join('; ')}.`, 'records') : nl('No known drug allergies on record.', 'records'));
  if (!p.conditions.length && !p.medicines.length) past.unshift(nl('No past medical history on record.', 'missing', 'Ask about past illnesses'));

  const exam: NoteLine[] = [];
  for (const f of vit.filter((v) => !/reported/.test(v.detail ?? ''))) exam.push(nl(`${f.label}: ${f.detail}.`, 'consultation'));
  for (const f of dedupe(facts.filter((x) => x.kind === 'exam'))) exam.push(nl(`${f.label}.`, 'consultation'));
  if (!vit.some((v) => v.label === 'Blood pressure' && !/reported/.test(v.detail ?? ''))) exam.push(nl('Blood pressure: not recorded in this consultation.', 'missing', 'Record BP if measured'));
  if (exam.length === 1 && exam[0].source === 'missing') exam.unshift(nl('No examination findings were stated.', 'missing', 'Add examination findings'));

  const dx = facts.filter((f) => f.kind === 'assessment');
  const assessment: NoteLine[] = dx.length
    ? dx.map((f) => nl(`${cap(f.label)} (as stated by the doctor).`, 'review', 'Confirm the working diagnosis'))
    : [nl('No assessment was stated in the consultation.', 'missing', 'State the working diagnosis')];

  const plan: NoteLine[] = [];
  for (const line of c.transcript.filter((l) => l.speaker === 'doctor' && !/\?\s*$/.test(l.text))) {
    for (const m of parseMedicines(line.text, p)) {
      const miss = missingFields(m);
      const flags = [...(miss.length ? [`${miss.join(', ')} not stated`] : []), ...(m.allergy ? [`conflicts with recorded ${m.allergy.substance} allergy`] : [])];
      plan.push(nl(medicineText(m) + '.', flags.length ? 'review' : 'consultation', flags.length ? cap(flags.join('; ')) : undefined));
    }
  }
  const tests = dedupe(facts.filter((f) => f.kind === 'test')).map((f) => f.label);
  if (tests.length) plan.push(nl(`Investigations: ${tests.join(', ')}.`, 'consultation'));
  if (!plan.length) plan.push(nl('No treatment plan was stated.', 'missing', 'Add medicines or investigations'));

  const adv = dedupe(facts.filter((f) => f.kind === 'advice'));
  const advice = adv.length ? adv.map((f) => nl(`${f.label}.`, 'consultation')) : [nl('No advice was stated.', 'missing', 'Add advice for the patient')];
  const fu = facts.filter((f) => f.kind === 'followup');
  const followup = fu.length ? [nl(`${fu[fu.length - 1].label}.`, 'consultation')] : [nl('No follow-up was stated.', 'missing', 'Set a follow-up')];

  const S = (key: NoteSection['key'], lines: NoteLine[]): NoteSection => ({ key, title: SECTION_TITLES[key], lines });
  return [S('cc', cc), S('hpi', hpi), S('past', past), S('exam', exam), S('assessment', assessment), S('plan', plan), S('advice', advice), S('followup', followup)];
}

/* ---------- prescription draft from the reviewed notes ---------- */
export function buildRx(notes: NoteSection[], p: Patient): RxDraft {
  const get = (k: NoteSection['key']) => notes.find((s) => s.key === k)?.lines.filter((l) => l.source !== 'missing') ?? [];
  const items: RxItem[] = [];
  const tests: string[] = [];
  for (const l of get('plan')) {
    const inv = l.text.match(/^investigations?:\s*(.+?)\.?$/i);
    if (inv) { tests.push(...inv[1].split(/,\s*/).map((s) => s.trim()).filter(Boolean)); continue; }
    // Read back the doctor's own wording only. "not stated" stays empty: never filled in.
    const clean = l.text.replace(/\([^)]*\)/g, ' ').replace(/(dose|frequency|duration) not stated/gi, '');
    items.push(...parseMedicines(clean, p));
  }
  const diagnosis = get('assessment').map((l) => l.text.replace(/\s*\(as stated by the doctor\)\.?/i, '').replace(/\.$/, '')).join('; ');
  return {
    diagnosis,
    items,
    tests,
    advice: get('advice').map((l) => l.text.replace(/\.$/, '')),
    followUp: get('followup').map((l) => l.text.replace(/\.$/, '')).join(' '),
    createdAt: new Date().toISOString(),
  };
}

/* ---------- validation ---------- */
export interface Check { id: string; label: string; ok: boolean; detail?: string; blocking: boolean }
export function validateRx(rx: RxDraft, acknowledged: boolean): Check[] {
  const checks: Check[] = [];
  checks.push({ id: 'items', label: 'At least one medicine or investigation', ok: rx.items.length + rx.tests.length > 0, blocking: true });
  for (const m of rx.items) {
    const miss = missingFields(m);
    checks.push({ id: `f-${m.id}`, label: `${m.name}: dose, frequency and duration`, ok: miss.length === 0, detail: miss.length ? `${cap(miss.join(', '))} missing` : undefined, blocking: true });
    if (m.allergy) checks.push({ id: `a-${m.id}`, label: `${m.name}: allergy check`, ok: !!m.override?.trim(), detail: m.override?.trim() ? 'Overridden with a documented reason' : `Conflicts with ${m.allergy.substance} allergy`, blocking: true });
    else checks.push({ id: `a-${m.id}`, label: `${m.name}: allergy check`, ok: true, blocking: true });
  }
  checks.push({ id: 'dx', label: 'Diagnosis recorded', ok: !!rx.diagnosis.trim(), detail: rx.diagnosis.trim() ? undefined : 'Add the diagnosis', blocking: true });
  checks.push({ id: 'ack', label: 'Doctor acknowledgement', ok: acknowledged, detail: acknowledged ? undefined : 'Tick the acknowledgement', blocking: true });
  return checks;
}

function dedupe(f: Fact[]) {
  const seen = new Set<string>();
  return f.filter((x) => (seen.has(x.label) ? false : (seen.add(x.label), true)));
}
function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
