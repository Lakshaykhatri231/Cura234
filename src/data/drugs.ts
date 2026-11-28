// Local drug list, sound-alike pairs and clinical vocabulary. Append-only (CLAUDE.md 4.2).
// The generic name on a prescription always comes from here, never from the model.

export interface Drug {
  brand: string;
  generic: string;
  strengths: number[];
  unit: "mg" | "mcg" | "ml" | "IU";
  /** Lower-case spoken forms and common mis-hearings. */
  aliases: string[];
}

const d = (brand: string, generic: string, strengths: number[], aliases: string[] = [], unit: Drug["unit"] = "mg"): Drug => ({
  brand,
  generic,
  strengths,
  unit,
  aliases: [brand.toLowerCase(), ...aliases],
});

export const DRUGS: Drug[] = [
  d("Dolo", "paracetamol", [500, 650], ["dollo", "dolow"]),
  d("Crocin", "paracetamol", [500, 650], ["crosin", "krocin"]),
  d("Paracetamol", "paracetamol", [500, 650], ["pcm"]),
  d("Pantop", "pantoprazole", [20, 40], ["pentop", "pan top", "pantope"]),
  d("Pan 40", "pantoprazole", [40], ["pan forty"]),
  d("Augmentin", "amoxicillin + clavulanate", [375, 625, 1000], ["augmentine", "argumentin", "ogmentin"]),
  d("Azithral", "azithromycin", [250, 500], ["azithrol", "azitral"]),
  d("Azithromycin", "azithromycin", [250, 500]),
  d("Metformin", "metformin", [500, 850, 1000]),
  d("Glycomet", "metformin", [500, 850, 1000], ["glycomate", "glyco met"]),
  d("Telma", "telmisartan", [20, 40, 80], ["telmah"]),
  d("Losar", "losartan", [25, 50], ["losaar", "lozar"]),
  d("Lasix", "furosemide", [20, 40], ["lasiks", "laziks"]),
  d("Amlong", "amlodipine", [2.5, 5, 10], ["am long"]),
  d("Amlodipine", "amlodipine", [2.5, 5, 10]),
  d("Thyronorm", "levothyroxine", [25, 50, 75, 100], ["thyro norm", "thyronom"], "mcg"),
  d("Ecosprin", "aspirin", [75, 150], ["ecospirin", "eco sprin"]),
  d("Atorva", "atorvastatin", [10, 20, 40], ["atorwa"]),
  d("Montair LC", "montelukast + levocetirizine", [10], ["montair", "monte lc"]),
  d("Cetzine", "cetirizine", [10], ["cetzin", "cetirizine"]),
  d("Allegra", "fexofenadine", [120, 180], ["alegra"]),
  d("Ondem", "ondansetron", [4, 8], ["ondam"]),
  d("Rantac", "ranitidine", [150, 300], ["rantak"]),
  d("Shelcal", "calcium + vitamin D3", [500], ["shellcal", "shelkal"]),
  d("Limcee", "vitamin C", [500], ["limci", "limcy"]),
  d("Zincovit", "multivitamin + zinc", [], ["zinkovit"]),
  d("Orofer XT", "ferrous ascorbate + folic acid", [100], ["orofer", "oro fer"]),
  d("Metoprolol", "metoprolol", [25, 50, 100], ["met xl", "metxl"]),
  d("Hydroxyzine", "hydroxyzine", [10, 25], ["atarax"]),
  d("Hydralazine", "hydralazine", [25, 50]),
  d("Clonidine", "clonidine", [100, 150], [], "mcg"),
  d("Clonazepam", "clonazepam", [0.25, 0.5, 1, 2], ["clonotril"]),
  d("Asthalin", "salbutamol inhaler", [100], ["asthaline"], "mcg"),
  d("Budecort", "budesonide inhaler", [100, 200], ["budecourt"], "mcg"),
  d("Combiflam", "ibuprofen + paracetamol", [], ["combi flam"]),
  d("Cyclopam", "dicyclomine + paracetamol", [], ["cyclo pam"]),
  d("Sporlac", "lactic acid bacillus", [], ["sporelac"]),
  d("ORS", "oral rehydration salts", [], ["o r s"]),
  d("Levocet", "levocetirizine", [5], ["levoset"]),
  d("Omez", "omeprazole", [20, 40], ["omeez"]),
  d("Cefixime", "cefixime", [200, 400], ["taxim o", "taxim"]),
  d("Amoxicillin", "amoxicillin", [250, 500], ["mox", "amoxycillin"]),
  d("Ciplox", "ciprofloxacin", [250, 500], ["cipro"]),
  d("Voveran", "diclofenac", [50, 100], ["voveron"]),
  d("Deriphyllin", "etofylline + theophylline", [150], ["deriphylline"]),
];

/** Look-alike / sound-alike pairs. Cura always asks, and never picks one itself. */
export const LASA_PAIRS: [string, string][] = [
  ["Losar", "Lasix"],
  ["Metformin", "Metoprolol"],
  ["Hydroxyzine", "Hydralazine"],
  ["Clonidine", "Clonazepam"],
];

/** Abbreviations kept exactly as spoken, with the expansion shown on hover. */
export const TERMS: Record<string, string> = {
  CBC: "complete blood count",
  LFT: "liver function test",
  KFT: "kidney function test",
  HbA1c: "glycated haemoglobin",
  ECG: "electrocardiogram",
  TSH: "thyroid stimulating hormone",
  USG: "ultrasonography",
  "X-ray": "radiograph",
  BP: "blood pressure",
  HR: "heart rate",
  SpO2: "oxygen saturation",
  RBS: "random blood sugar",
  FBS: "fasting blood sugar",
  PPBS: "post-prandial blood sugar",
  RR: "respiratory rate",
  eGFR: "estimated glomerular filtration rate",
  NS1: "dengue NS1 antigen",
  OD: "once daily",
  BD: "twice daily",
  TDS: "three times daily",
  QID: "four times daily",
  SOS: "when needed",
  HS: "at bedtime",
  myalgia: "muscle pain",
  coryza: "runny nose",
  pharyngitis: "throat infection",
};

/** Tests a doctor can order by voice. [pattern, canonical name] */
export const TESTS: [RegExp, string][] = [
  [/\bcbc\b|complete blood count/i, "CBC"],
  [/\blft\b|liver function/i, "LFT"],
  [/\bkft\b|\brft\b|kidney function/i, "KFT"],
  [/\bhba1c\b|hb a1c|a1c/i, "HbA1c"],
  [/\becg\b|\bekg\b/i, "ECG"],
  [/\btsh\b|thyroid profile/i, "TSH"],
  [/\busg\b|ultrasound/i, "USG"],
  [/chest x[- ]?ray|\bcxr\b/i, "Chest X-ray"],
  [/\brbs\b/i, "RBS"],
  [/\bfbs\b/i, "FBS"],
  [/\bppbs\b/i, "PPBS"],
  [/lipid profile/i, "Lipid profile"],
  [/urine (routine|r\/?m)/i, "Urine routine"],
  [/platelet count/i, "Platelet count"],
  [/\bns1\b|dengue (test|serology)/i, "Dengue NS1"],
];

/**
 * Hindi / Hinglish symptom words mapped to the English clinical term.
 * Order matters: longer phrases first.
 */
export const SYMPTOMS: [RegExp, string][] = [
  [/seene mein dard|chhati mein dard|chest pain|सीने में दर्द/i, "Chest pain"],
  [/saans phool|sans phool|saans lene mein|breathless(ness)?|shortness of breath|सांस फूल/i, "Breathlessness"],
  [/peshab mein jalan|jalan|burning (micturition|urination)/i, "Burning micturition"],
  [/badan dard|body ?ache|body pain|myalgia|बदन दर्द/i, "Myalgia"],
  [/sar ?dard|sir ?dard|head ?ache|सिर दर्द|सर दर्द/i, "Headache"],
  [/pet ?dard|pet mein dard|abdominal pain|stomach ?(ache|pain)|पेट दर्द/i, "Abdominal pain"],
  [/gala kharab|gale mein dard|sore throat|throat pain|गला खराब/i, "Sore throat"],
  [/bukh?a+r|fever|बुखार/i, "Fever"],
  [/kha+nsi|cough|खांसी|खाँसी/i, "Cough"],
  [/zuk[ah]+m|jukh?am|coryza|runny nose|cold\b|ज़ुकाम|जुकाम/i, "Coryza"],
  [/ulti|vomit(ing)?|उल्टी/i, "Vomiting"],
  [/\bdast\b|loose (stools?|motions?)|diarrh?oea|दस्त/i, "Loose stools"],
  [/chakkar|dizz(y|iness)|giddiness|चक्कर/i, "Dizziness"],
  [/kamzori|weakness|कमज़ोरी|कमजोरी/i, "Weakness"],
  [/bhookh nahi|bhukh nahi|loss of appetite|भूख नहीं/i, "Loss of appetite"],
  [/neend nahi|insomnia|can'?t sleep|नींद नहीं/i, "Insomnia"],
  [/nausea|ji machla|matli/i, "Nausea"],
  [/thakan|fatigue|tired(ness)?/i, "Fatigue"],
  [/khujli|itching|rash/i, "Itching"],
  [/wheez(e|ing)|seeti/i, "Wheeze"],
];

function esc(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export interface DrugHit {
  drug: Drug;
  index: number;
  length: number;
}

/** Every drug named in the text, in spoken order. Exact alias matches only. */
export function findDrugs(text: string): DrugHit[] {
  const hits: DrugHit[] = [];
  for (const drug of DRUGS) {
    for (const alias of drug.aliases) {
      const re = new RegExp(`(^|[^a-z0-9])(${esc(alias)})(?![a-z])`, "gi");
      let m: RegExpExecArray | null;
      while ((m = re.exec(text))) {
        const index = m.index + m[1].length;
        // Keep the longest match at a position ("Pan 40" beats nothing, "Montair LC" beats "Montair").
        const clash = hits.findIndex((h) => index < h.index + h.length && h.index < index + m![2].length);
        if (clash === -1) hits.push({ drug, index, length: m[2].length });
        else if (hits[clash].length < m[2].length) hits[clash] = { drug, index, length: m[2].length };
      }
    }
  }
  return hits.sort((a, b) => a.index - b.index);
}

export function drugByBrand(brand: string): Drug | undefined {
  const b = brand.toLowerCase().trim();
  return DRUGS.find((x) => x.brand.toLowerCase() === b || x.aliases.includes(b));
}

/** The sound-alike partner of a brand, if it has one. */
export function lasaPartner(brand: string): string | undefined {
  const drug = drugByBrand(brand);
  const names = [brand.toLowerCase(), drug?.brand.toLowerCase(), drug?.generic.toLowerCase()];
  for (const [a, b] of LASA_PAIRS) {
    if (names.includes(a.toLowerCase())) return b;
    if (names.includes(b.toLowerCase())) return a;
  }
  return undefined;
}

export function editDistance(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)] as number[]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

/** 0..1 similarity between two words. */
export function similarity(a: string, b: string): number {
  a = a.toLowerCase();
  b = b.toLowerCase();
  if (!a.length && !b.length) return 1;
  return 1 - editDistance(a, b) / Math.max(a.length, b.length);
}
