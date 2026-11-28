// Synthetic demo data: 5 patients with six months of records (late May to 28 Nov 2026).
// No real patient data. Append new records at the end and bump SEED_VERSION (CLAUDE.md 4.2).
import type { Encounter, Medication, Patient, Report, User, VitalReading, VitalsRecord } from "@/types";

export const SEED_VERSION = 1;

export const USERS: Record<"doctor" | "nurse", User> = {
  doctor: { id: "U-DR-RAO", name: "Dr. Ananya Rao", role: "doctor", unit: "General Medicine OPD" },
  nurse: { id: "U-N-NAIR", name: "Nurse Priya Nair", role: "nurse", unit: "Ward 3" },
};

export const CLINIC = { name: "Sanjeevani General Hospital", line: "General Medicine OPD · Synthetic demo clinic" };

export const PATIENTS: Patient[] = [
  {
    id: "CUR-1042", name: "Ramesh Sharma", nameHi: "रमेश शर्मा", age: 54, sex: "M", setting: "opd", token: 12,
    reason: "Fever, body ache", langPref: "hinglish",
    conditions: ["Hypertension", "Type 2 diabetes mellitus"], currentMeds: ["Telma 40 OD", "Metformin 500 BD"], allergies: [],
  },
  {
    id: "CUR-2217", name: "Ramesh Sharma", nameHi: "रमेश शर्मा", age: 31, sex: "M", setting: "opd", token: 13,
    reason: "Asthma review", langPref: "en",
    conditions: ["Mild intermittent asthma"], currentMeds: ["Asthalin inhaler SOS"], allergies: ["Dust (as recorded)"],
  },
  {
    id: "CUR-1178", name: "Sunita Devi", nameHi: "सुनीता देवी", age: 67, sex: "F", setting: "opd", token: 14,
    reason: "Thyroid follow-up", langPref: "hi",
    conditions: ["Hypothyroidism", "CKD stage 3a"], currentMeds: ["Thyronorm 50 mcg OD", "Amlong 5 OD"], allergies: [],
  },
  {
    id: "CUR-3305", name: "Mohammed Irfan", nameHi: "मोहम्मद इरफ़ान", age: 45, sex: "M", setting: "ward", ward: "Ward 3", bed: 12,
    reason: "Dengue fever, day 3 of admission", langPref: "hinglish", admittedOn: "2026-11-26",
    conditions: ["Dengue fever (NS1 positive, as recorded)", "Allergic rhinitis"], currentMeds: ["Dolo 650 TDS", "IV fluids"], allergies: [],
    schedule: [
      { drug: "Dolo", dose: "650 mg", time: "08:00" },
      { drug: "Dolo", dose: "650 mg", time: "14:00" },
      { drug: "Dolo", dose: "650 mg", time: "20:00" },
      { drug: "Pantop", dose: "40 mg", time: "07:00" },
    ],
  },
  {
    id: "CUR-2890", name: "Lakshmi Iyer", nameHi: "लक्ष्मी अय्यर", age: 38, sex: "F", setting: "opd", token: 15,
    reason: "Anaemia follow-up", langPref: "ta",
    conditions: ["Iron-deficiency anaemia"], currentMeds: ["Orofer XT OD"], allergies: [],
  },
];

const DR = "Dr. Ananya Rao";

/** "Telma|40 mg|OD|1 month|after food" */
function rx(...specs: string[]): Medication[] {
  return specs.map((s, i) => {
    const [brand, strength, frequency, duration, timing] = s.split("|");
    return { id: `M${i + 1}`, brand, strength: strength || undefined, frequency: frequency || undefined, duration: duration || undefined, timing: timing || undefined, flags: [], source: [] };
  });
}
function v(bp?: string, pulse?: number, weight?: number, extra: VitalReading[] = []): VitalReading[] {
  const out: VitalReading[] = [];
  if (bp) out.push({ kind: "BP", value: bp, unit: "mmHg" });
  if (pulse) out.push({ kind: "Pulse", value: String(pulse), unit: "/min" });
  if (weight) out.push({ kind: "Weight", value: String(weight), unit: "kg" });
  return [...out, ...extra];
}
function enc(
  patientId: string, date: string, vitals: VitalReading[], chiefComplaint: string[], diagnosisAsStated: string[],
  medications: Medication[], reports: string[] = [], noteText_hi: string | null = null,
): Encounter {
  return {
    id: `ENC-${patientId.slice(4)}-${date.slice(5, 7)}${date.slice(8, 10)}`,
    patientId, date, doctor: DR, language: noteText_hi ? "hi" : "en", status: "approved", version: 1,
    vitals, chiefComplaint, diagnosisAsStated, medications, reports, noteText_hi,
    approvedAt: `${date}T11:30:00`, approvedBy: DR,
  };
}

const HTN_DM = ["Hypertension", "Type 2 diabetes mellitus"];
const RAMESH_RX = () => rx("Telma|40 mg|OD|1 month", "Metformin|500 mg|BD|1 month|after food");

export const ENCOUNTERS: Encounter[] = [
  // Ramesh Sharma, 54: BP creeping up over six months
  enc("CUR-1042", "2026-05-14", v("128/82", 76, 82), ["Routine follow-up, no complaints"], HTN_DM, RAMESH_RX(), ["LR-7720"]),
  enc("CUR-1042", "2026-06-18", v("130/84", 78, 82), ["Routine follow-up"], HTN_DM, RAMESH_RX()),
  enc("CUR-1042", "2026-07-16", v("134/86", 76, 82.5), ["नियमित जाँच, कोई शिकायत नहीं"], HTN_DM, RAMESH_RX(), [],
    "मरीज़ नियमित जाँच के लिए आए। कोई नई शिकायत नहीं। दवाइयाँ समय पर ले रहे हैं। नमक कम करने की सलाह दी।"),
  enc("CUR-1042", "2026-08-20", v("136/88", 80, 83), ["Routine follow-up, occasional tiredness"], HTN_DM, RAMESH_RX(), ["LR-8103", "LR-8104"]),
  enc("CUR-1042", "2026-09-17", v("140/88", 78, 83), ["सुबह कभी-कभी सिर भारी लगता है"], ["Hypertension, borderline control", "Type 2 diabetes mellitus"], RAMESH_RX(), [],
    "मरीज़ ने बताया कि सुबह कभी-कभी सिर भारी लगता है। BP 140/88। रोज़ 30 मिनट टहलने और नमक कम करने की सलाह दी। अगली बार HbA1c।"),
  enc("CUR-1042", "2026-10-22", v("142/90", 78, 83.5), ["Routine follow-up; occasional morning headache"], ["Hypertension, not at target", "Type 2 diabetes mellitus"], RAMESH_RX(), ["LR-8812"]),

  // Ramesh Sharma, 31: asthma
  enc("CUR-2217", "2026-06-12", v("118/76", 72, 68), ["Cough and wheeze after dust exposure"], ["Mild intermittent asthma"], rx("Asthalin|100 mcg|SOS|", "Montair LC|10 mg|HS|10 days"), ["LR-7911"]),
  enc("CUR-2217", "2026-08-14", v("116/74", 74, 68), ["Night cough for 4 days"], ["Mild intermittent asthma"], rx("Asthalin|100 mcg|SOS|", "Budecort|200 mcg|BD|1 month"), ["LR-8077"]),
  enc("CUR-2217", "2026-10-09", v("118/78", 70, 69), ["Review, symptom free for 6 weeks"], ["Mild intermittent asthma, controlled"], rx("Asthalin|100 mcg|SOS|")),
  enc("CUR-2217", "2026-11-06", v("120/78", 72, 69), ["Review before winter"], ["Mild intermittent asthma, controlled"], rx("Asthalin|100 mcg|SOS|")),

  // Sunita Devi, 67: notes in Hindi
  enc("CUR-1178", "2026-06-03", v("138/84", 68, 61), ["थकान और ठंड ज़्यादा लगना"], ["Hypothyroidism", "CKD stage 3a"], rx("Thyronorm|50 mcg|OD|1 month|empty stomach", "Amlong|5 mg|OD|1 month"), ["LR-7802", "LR-7803"],
    "मरीज़ को थकान और ठंड ज़्यादा लगती है। TSH 6.8। Thyronorm 50 mcg सुबह खाली पेट जारी। क्रिएटिनिन 1.2।"),
  enc("CUR-1178", "2026-08-05", v("136/82", 70, 61.5), ["थकान में कुछ आराम"], ["Hypothyroidism", "CKD stage 3a"], rx("Thyronorm|50 mcg|OD|1 month|empty stomach", "Amlong|5 mg|OD|1 month"), ["LR-8041", "LR-8042"],
    "थकान में आराम है। TSH 5.1। क्रिएटिनिन 1.3, eGFR 55। दर्द की दवाइयाँ बिना पूछे न लेने की सलाह।"),
  enc("CUR-1178", "2026-10-07", v("134/80", 68, 62), ["नियमित जाँच"], ["Hypothyroidism", "CKD stage 3a"], rx("Thyronorm|50 mcg|OD|1 month|empty stomach", "Amlong|5 mg|OD|1 month"), ["LR-8701", "LR-8702"],
    "नियमित जाँच। TSH 4.2। क्रिएटिनिन 1.4, eGFR 52। पानी पर्याप्त पीने की सलाह। तीन महीने बाद KFT दोबारा।"),
  enc("CUR-1178", "2026-11-04", v("132/80", 70, 62), ["पैरों में हल्की सूजन"], ["Hypothyroidism", "CKD stage 3a"], rx("Thyronorm|50 mcg|OD|1 month|empty stomach", "Amlong|5 mg|OD|1 month"), [],
    "पैरों में हल्की सूजन, शाम को ज़्यादा। नमक कम करने की सलाह। अगली बार KFT के साथ आएँ।"),

  // Mohammed Irfan, 45: earlier OPD visits, admitted 26 Nov
  enc("CUR-3305", "2026-06-09", v("124/80", 76, 74), ["Sneezing and runny nose for 1 week"], ["Allergic rhinitis"], rx("Cetzine|10 mg|HS|7 days")),
  enc("CUR-3305", "2026-08-11", v("122/78", 78, 74), ["Sneezing, blocked nose"], ["Allergic rhinitis"], rx("Montair LC|10 mg|HS|14 days")),
  enc("CUR-3305", "2026-11-26", v("110/70", 104, 73, [{ kind: "Temp", value: "102.4", unit: "°F" }]), ["High fever for 4 days, body ache, vomiting"], ["Dengue fever (NS1 positive)"], rx("Dolo|650 mg|TDS|5 days", "Pantop|40 mg|OD|5 days|before breakfast"), ["LR-9301", "LR-9302"]),

  // Lakshmi Iyer, 38: anaemia improving
  enc("CUR-2890", "2026-06-10", v("108/70", 88, 54), ["Tiredness and breathlessness on stairs"], ["Iron-deficiency anaemia"], rx("Orofer XT|100 mg|OD|2 months|after food"), ["LR-7850"]),
  enc("CUR-2890", "2026-08-12", v("110/70", 84, 54.5), ["Follow-up, less tired"], ["Iron-deficiency anaemia, improving"], rx("Orofer XT|100 mg|OD|2 months|after food"), ["LR-8066"]),
  enc("CUR-2890", "2026-10-14", v("110/72", 80, 55), ["Follow-up, feels well"], ["Iron-deficiency anaemia, improving"], rx("Orofer XT|100 mg|OD|2 months|after food"), ["LR-8760"]),
];

function rep(id: string, patientId: string, date: string, type: string, values: [string, number, string][], summary?: string): Report {
  return { id, patientId, date, type, values: values.map(([name, value, unit]) => ({ name, value, unit })), summary };
}

export const REPORTS: Report[] = [
  rep("LR-7720", "CUR-1042", "2026-05-14", "HbA1c", [["HbA1c", 7.1, "%"]]),
  rep("LR-8103", "CUR-1042", "2026-08-20", "HbA1c", [["HbA1c", 7.4, "%"]]),
  rep("LR-8104", "CUR-1042", "2026-08-20", "Lipid profile", [["LDL", 128, "mg/dL"], ["HDL", 41, "mg/dL"], ["Triglycerides", 176, "mg/dL"]]),
  rep("LR-8812", "CUR-1042", "2026-10-22", "HbA1c", [["HbA1c", 7.8, "%"]]),

  rep("LR-7911", "CUR-2217", "2026-06-12", "CBC", [["Hb", 14.2, "g/dL"], ["Eosinophils", 7, "%"]]),
  rep("LR-8077", "CUR-2217", "2026-08-14", "Chest X-ray", [], "No focal lesion reported."),

  rep("LR-7802", "CUR-1178", "2026-06-03", "KFT", [["Creatinine", 1.2, "mg/dL"], ["eGFR", 58, "mL/min"]]),
  rep("LR-7803", "CUR-1178", "2026-06-03", "TSH", [["TSH", 6.8, "mIU/L"]]),
  rep("LR-8041", "CUR-1178", "2026-08-05", "KFT", [["Creatinine", 1.3, "mg/dL"], ["eGFR", 55, "mL/min"]]),
  rep("LR-8042", "CUR-1178", "2026-08-05", "TSH", [["TSH", 5.1, "mIU/L"]]),
  rep("LR-8701", "CUR-1178", "2026-10-07", "KFT", [["Creatinine", 1.4, "mg/dL"], ["eGFR", 52, "mL/min"]]),
  rep("LR-8702", "CUR-1178", "2026-10-07", "TSH", [["TSH", 4.2, "mIU/L"]]),

  rep("LR-9301", "CUR-3305", "2026-11-26T09:30:00", "Dengue NS1", [], "NS1 antigen: positive."),
  rep("LR-9302", "CUR-3305", "2026-11-26T09:30:00", "CBC", [["Platelets", 85000, "/µL"], ["Hb", 14.8, "g/dL"]]),
  rep("LR-9340", "CUR-3305", "2026-11-27T07:00:00", "CBC", [["Platelets", 62000, "/µL"], ["Hb", 15.1, "g/dL"]]),
  rep("LR-9358", "CUR-3305", "2026-11-27T18:00:00", "CBC", [["Platelets", 48000, "/µL"], ["Hb", 15.0, "g/dL"]]),
  rep("LR-9377", "CUR-3305", "2026-11-28T07:00:00", "CBC", [["Platelets", 75000, "/µL"], ["Hb", 14.6, "g/dL"]]),
  rep("LR-9391", "CUR-3305", "2026-11-28T15:00:00", "CBC", [["Platelets", 120000, "/µL"], ["Hb", 14.4, "g/dL"]]),

  rep("LR-7850", "CUR-2890", "2026-06-10", "CBC", [["Hb", 9.1, "g/dL"], ["MCV", 71, "fL"]]),
  rep("LR-8066", "CUR-2890", "2026-08-12", "CBC", [["Hb", 10.2, "g/dL"], ["MCV", 75, "fL"]]),
  rep("LR-8760", "CUR-2890", "2026-10-14", "CBC", [["Hb", 11.4, "g/dL"], ["MCV", 79, "fL"]]),
];

/**
 * 6-hourly nurse vitals for the ward patient, placed relative to "now" so the
 * "vitals due" timer on the ward list is meaningful whenever the demo is run.
 */
export function wardVitals(now = Date.now()): VitalsRecord[] {
  const sets: [number, string, number, string, number][] = [
    // hours ago, BP, pulse, temp, SpO2
    [53.5, "108/68", 106, "102.6", 96],
    [47.5, "110/70", 104, "102.0", 96],
    [41.5, "106/68", 102, "101.4", 97],
    [35.5, "108/70", 98, "101.0", 97],
    [29.5, "110/72", 96, "100.6", 97],
    [23.5, "112/72", 92, "100.2", 98],
    [17.5, "114/74", 90, "99.8", 98],
    [11.5, "116/76", 88, "99.4", 98],
    [5.75, "118/76", 86, "99.2", 98],
  ];
  return sets.map(([h, bp, pulse, temp, spo2], i) => ({
    id: `VIT-3305-S${i + 1}`,
    patientId: "CUR-3305",
    at: new Date(now - h * 3600_000).toISOString(),
    by: i % 2 ? "Nurse Kavita Joshi" : "Nurse Priya Nair",
    role: "nurse",
    readings: [
      { kind: "BP", value: bp, unit: "mmHg" },
      { kind: "Temp", value: temp, unit: "°F" },
      { kind: "Pulse", value: String(pulse), unit: "/min" },
      { kind: "SpO2", value: String(spo2), unit: "%" },
    ],
    status: "confirmed",
    method: "voice",
    version: 1,
    origin: "server",
  }));
}

export const VITALS_INTERVAL_HOURS = 6;
