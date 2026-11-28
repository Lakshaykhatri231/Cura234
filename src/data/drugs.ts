// Drug lexicon for Indian OPD use. Append-only (CLAUDE.md 4.2).
// `strengths` are the tablet/capsule strengths commonly sold; a dose outside
// this list is flagged for confirmation, never corrected.

export interface DrugEntry {
  name: string; // display name
  generic: string;
  /** Other spellings speech recognition produces, lowercase, Roman or Devanagari. */
  aliases: string[];
  strengths: number[];
  unit: string;
  /** Drug class used for allergy checks. */
  drugClass?: string;
}

export const DRUGS: DrugEntry[] = [
  { name: "Dolo", generic: "paracetamol", aliases: ["dolo", "डोलो", "dollo"], strengths: [500, 650], unit: "mg" },
  { name: "Crocin", generic: "paracetamol", aliases: ["crocin", "क्रोसिन", "krosin"], strengths: [500, 650], unit: "mg" },
  { name: "Paracetamol", generic: "paracetamol", aliases: ["paracetamol", "पैरासिटामोल", "pcm"], strengths: [500, 650], unit: "mg" },
  { name: "Augmentin", generic: "amoxicillin + clavulanate", aliases: ["augmentin", "ऑगमेंटिन", "ogmentin", "augmentine"], strengths: [375, 625, 1000], unit: "mg", drugClass: "penicillin" },
  { name: "Amoxicillin", generic: "amoxicillin", aliases: ["amoxicillin", "amoxycillin", "mox", "अमोक्सिसिलिन"], strengths: [250, 500], unit: "mg", drugClass: "penicillin" },
  { name: "Azithromycin", generic: "azithromycin", aliases: ["azithromycin", "azithral", "azee", "एज़िथ्रोमाइसिन"], strengths: [250, 500], unit: "mg" },
  { name: "Pantop", generic: "pantoprazole", aliases: ["pantop", "pan", "pantoprazole", "पैंटॉप", "पैन"], strengths: [20, 40], unit: "mg" },
  { name: "Omez", generic: "omeprazole", aliases: ["omez", "omeprazole", "ओमेज़"], strengths: [20, 40], unit: "mg" },
  { name: "Metformin", generic: "metformin", aliases: ["metformin", "glycomet", "मेटफॉर्मिन", "metformine"], strengths: [500, 850, 1000], unit: "mg" },
  { name: "Metoprolol", generic: "metoprolol", aliases: ["metoprolol", "metolar", "मेटोप्रोलोल"], strengths: [25, 50, 100], unit: "mg" },
  { name: "Losar", generic: "losartan", aliases: ["losar", "losartan", "लोसार", "loser"], strengths: [25, 50], unit: "mg" },
  { name: "Lasix", generic: "furosemide", aliases: ["lasix", "furosemide", "लैसिक्स", "lasiks"], strengths: [20, 40], unit: "mg" },
  { name: "Amlodipine", generic: "amlodipine", aliases: ["amlodipine", "amlong", "amlip", "एम्लोडिपिन"], strengths: [2.5, 5, 10], unit: "mg" },
  { name: "Telma", generic: "telmisartan", aliases: ["telma", "telmisartan", "टेल्मा"], strengths: [20, 40, 80], unit: "mg" },
  { name: "Atorvastatin", generic: "atorvastatin", aliases: ["atorvastatin", "atorva", "एटोरवास्टेटिन"], strengths: [10, 20, 40], unit: "mg" },
  { name: "Ecosprin", generic: "aspirin", aliases: ["ecosprin", "aspirin", "इकोस्प्रिन"], strengths: [75, 150], unit: "mg" },
  { name: "Glimepiride", generic: "glimepiride", aliases: ["glimepiride", "amaryl", "ग्लिमेपिराइड"], strengths: [1, 2, 4], unit: "mg" },
  { name: "Glipizide", generic: "glipizide", aliases: ["glipizide", "glynase"], strengths: [2.5, 5, 10], unit: "mg" },
  { name: "Thyronorm", generic: "levothyroxine", aliases: ["thyronorm", "eltroxin", "levothyroxine", "थायरोनॉर्म"], strengths: [25, 50, 75, 100], unit: "mcg" },
  { name: "Cetirizine", generic: "cetirizine", aliases: ["cetirizine", "cetzine", "okacet", "सेटिरिज़िन"], strengths: [5, 10], unit: "mg" },
  { name: "Levocetirizine", generic: "levocetirizine", aliases: ["levocetirizine", "levocet", "xyzal"], strengths: [5], unit: "mg" },
  { name: "Montair LC", generic: "montelukast + levocetirizine", aliases: ["montair lc", "montair", "montek lc", "मोंटेयर"], strengths: [10], unit: "mg" },
  { name: "Asthalin", generic: "salbutamol", aliases: ["asthalin", "salbutamol", "अस्थालिन"], strengths: [2, 4, 100], unit: "mg" },
  { name: "Combiflam", generic: "ibuprofen + paracetamol", aliases: ["combiflam", "कॉम्बिफ्लेम"], strengths: [400], unit: "mg", drugClass: "nsaid" },
  { name: "Ibuprofen", generic: "ibuprofen", aliases: ["ibuprofen", "brufen", "आइबुप्रोफेन"], strengths: [200, 400, 600], unit: "mg", drugClass: "nsaid" },
  { name: "Ondansetron", generic: "ondansetron", aliases: ["ondansetron", "emeset", "ondem", "ओन्डेम"], strengths: [4, 8], unit: "mg" },
  { name: "ORS", generic: "oral rehydration salts", aliases: ["ors", "ओआरएस", "electral"], strengths: [], unit: "sachet" },
  { name: "Ciprofloxacin", generic: "ciprofloxacin", aliases: ["ciprofloxacin", "ciplox", "cifran", "सिप्रो"], strengths: [250, 500], unit: "mg" },
  { name: "Cefixime", generic: "cefixime", aliases: ["cefixime", "taxim o", "zifi", "सेफिक्सिम"], strengths: [100, 200], unit: "mg" },
  { name: "Doxycycline", generic: "doxycycline", aliases: ["doxycycline", "doxy"], strengths: [100], unit: "mg" },
  { name: "Clonazepam", generic: "clonazepam", aliases: ["clonazepam", "clonotril", "lonazep"], strengths: [0.25, 0.5, 1, 2], unit: "mg" },
  { name: "Clonidine", generic: "clonidine", aliases: ["clonidine", "arkamin"], strengths: [0.1], unit: "mg" },
  { name: "Iron folic acid", generic: "ferrous sulphate + folic acid", aliases: ["iron folic acid", "ifa", "iron tablet", "livogen", "आयरन"], strengths: [100], unit: "mg" },
  { name: "Calcium", generic: "calcium carbonate + vitamin D3", aliases: ["calcium", "shelcal", "कैल्शियम"], strengths: [500], unit: "mg" },
  { name: "Becosules", generic: "vitamin B complex", aliases: ["becosules", "b complex", "बीकोसूल"], strengths: [], unit: "capsule" },
  { name: "Insulin", generic: "insulin", aliases: ["insulin", "इंसुलिन", "mixtard"], strengths: [], unit: "units" },
  { name: "Rantac", generic: "ranitidine", aliases: ["rantac", "ranitidine", "रैनटैक"], strengths: [150, 300], unit: "mg" },
  { name: "Sinarest", generic: "paracetamol + chlorpheniramine + phenylephrine", aliases: ["sinarest", "साइनारेस्ट"], strengths: [], unit: "tablet" },
];

/**
 * Pairs that sound alike when spoken. Whenever either is heard, Cura asks which
 * one was meant and never picks for the clinician. Append-only.
 */
export const SOUND_ALIKE_PAIRS: [string, string][] = [
  ["Losar", "Lasix"],
  ["Metformin", "Metoprolol"],
  ["Clonidine", "Clonazepam"],
  ["Glimepiride", "Glipizide"],
  ["Cetirizine", "Levocetirizine"],
];
