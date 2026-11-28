// Demo data: 5 patients with 6 months of English and Hindi records.
// Dates are built relative to the day the data is first loaded, so the
// "last six months" always has data. Append new records at the end.

import { EMPTY_NOTE, type Encounter, type LabRecord, type Patient, type VitalRecord } from "@/types";

export const SEED_VERSION = "2026-11-28.1";

export const PATIENTS: (Patient & { nameHi?: string })[] = [
  {
    id: "P-1001", name: "Ramesh Sharma", nameHi: "रमेश शर्मा", age: 54, sex: "M", phone: "98xxxxxx21",
    conditions: ["Hypertension (since 2019)", "Type 2 diabetes (since 2021)"],
    allergies: [],
    currentMedicines: ["Telma 40 mg once daily", "Metformin 500 mg twice daily"],
    alerts: ["BP rising over 6 months"],
    todaySlot: "10:00", todayReason: "Fever, follow-up for BP",
  },
  {
    id: "P-1002", name: "Ramesh Sharma", nameHi: "रमेश शर्मा", age: 31, sex: "M", phone: "97xxxxxx08",
    conditions: ["Bronchial asthma"],
    allergies: ["Dust"],
    currentMedicines: ["Asthalin inhaler as needed"],
    alerts: [],
    todaySlot: "10:15", todayReason: "Cough for 1 week",
  },
  {
    id: "P-1003", name: "Sunita Devi", nameHi: "सुनीता देवी", age: 46, sex: "F", phone: "99xxxxxx54",
    conditions: ["Type 2 diabetes (since 2020)", "Hypothyroidism"],
    allergies: [],
    currentMedicines: ["Metformin 1000 mg twice daily", "Glimepiride 2 mg once daily", "Thyronorm 50 mcg once daily"],
    alerts: ["HbA1c above 8%"],
    todaySlot: "10:30", todayReason: "Sugar review",
  },
  {
    id: "P-1004", name: "Imran Khan", nameHi: "इमरान खान", age: 62, sex: "M", phone: "96xxxxxx77",
    conditions: ["Ischaemic heart disease (MI 2023)", "Hypertension"],
    allergies: ["Penicillin"],
    currentMedicines: ["Ecosprin 75 mg once daily", "Atorvastatin 20 mg at night", "Metoprolol 25 mg twice daily"],
    alerts: ["Penicillin allergy"],
    todaySlot: "10:45", todayReason: "Sore throat",
  },
  {
    id: "P-1005", name: "Kavita Nair", nameHi: "कविता नायर", age: 28, sex: "F", phone: "95xxxxxx30",
    conditions: ["Pregnancy, 24 weeks", "Iron-deficiency anaemia"],
    allergies: [],
    currentMedicines: ["Iron folic acid once daily", "Calcium 500 mg twice daily"],
    alerts: ["Hb below 10 g/dL"],
    todaySlot: "11:00", todayReason: "Antenatal check-up",
  },
];

function monthsAgo(now: Date, months: number, day: number): string {
  const d = new Date(now.getFullYear(), now.getMonth() - months, day, 10, 30);
  return d.toISOString();
}

function label(iso: string, kind: string): string {
  const d = new Date(iso);
  const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getMonth()];
  return `${kind}, ${d.getDate()} ${month} ${d.getFullYear()}`;
}

// Per patient, oldest first: 6 months back to 1 month back.
const VITALS: Record<string, { bp: [number, number]; pulse: number; weight: number; spo2?: number }[]> = {
  "P-1001": [
    { bp: [128, 82], pulse: 76, weight: 78 },
    { bp: [130, 84], pulse: 78, weight: 78.5 },
    { bp: [132, 84], pulse: 76, weight: 79 },
    { bp: [136, 86], pulse: 80, weight: 79 },
    { bp: [138, 88], pulse: 82, weight: 80 },
    { bp: [142, 90], pulse: 84, weight: 80.5 },
  ],
  "P-1002": [
    { bp: [116, 74], pulse: 72, weight: 68, spo2: 98 },
    { bp: [118, 76], pulse: 74, weight: 68, spo2: 97 },
    { bp: [116, 76], pulse: 78, weight: 67.5, spo2: 96 },
    { bp: [118, 78], pulse: 76, weight: 68, spo2: 98 },
    { bp: [120, 78], pulse: 74, weight: 68.5, spo2: 98 },
    { bp: [118, 76], pulse: 80, weight: 68, spo2: 96 },
  ],
  "P-1003": [
    { bp: [124, 80], pulse: 78, weight: 71 },
    { bp: [126, 80], pulse: 76, weight: 70.5 },
    { bp: [124, 78], pulse: 78, weight: 70 },
    { bp: [122, 80], pulse: 76, weight: 69.5 },
    { bp: [124, 78], pulse: 74, weight: 69 },
    { bp: [122, 78], pulse: 76, weight: 68.5 },
  ],
  "P-1004": [
    { bp: [146, 92], pulse: 70, weight: 74 },
    { bp: [142, 90], pulse: 68, weight: 74 },
    { bp: [140, 88], pulse: 66, weight: 73.5 },
    { bp: [136, 86], pulse: 66, weight: 73 },
    { bp: [134, 84], pulse: 64, weight: 73 },
    { bp: [132, 84], pulse: 64, weight: 72.5 },
  ],
  "P-1005": [
    { bp: [108, 68], pulse: 82, weight: 54 },
    { bp: [110, 70], pulse: 84, weight: 55 },
    { bp: [108, 70], pulse: 86, weight: 56.5 },
    { bp: [112, 72], pulse: 86, weight: 58 },
    { bp: [110, 70], pulse: 88, weight: 59.5 },
    { bp: [114, 72], pulse: 88, weight: 61 },
  ],
};

// [patient, test, unit, values oldest first as [monthsAgo, value]]
const LABS: [string, string, string, [number, number][]][] = [
  ["P-1001", "HbA1c", "%", [[6, 6.8], [3, 7.0]]],
  ["P-1001", "FBS", "mg/dL", [[6, 118], [4, 124], [2, 130], [1, 134]]],
  ["P-1001", "Creatinine", "mg/dL", [[6, 0.9], [1, 1.0]]],
  ["P-1003", "HbA1c", "%", [[6, 9.1], [3, 8.6], [1, 8.2]]],
  ["P-1003", "FBS", "mg/dL", [[6, 186], [5, 178], [4, 170], [3, 162], [2, 158], [1, 150]]],
  ["P-1003", "TSH", "mIU/L", [[6, 6.4], [3, 4.8], [1, 3.9]]],
  ["P-1004", "Creatinine", "mg/dL", [[5, 1.1], [2, 1.2]]],
  ["P-1005", "Hb", "g/dL", [[5, 8.9], [3, 9.4], [1, 9.8]]],
];

function pastEncounter(
  id: string,
  patientId: string,
  date: string,
  lines: string[],
  note: Partial<Encounter["note"]>,
  medicines: [string, number | undefined, string, string, string][],
  summary: string,
): Encounter {
  return {
    id,
    patientId,
    date,
    status: "approved",
    doctor: "Dr. Anjali Mehta",
    transcript: lines.map((text, idx) => ({ idx, text, speaker: idx % 2 === 0 ? "patient" : "doctor", confidence: 0.95, at: new Date(date).getTime() + idx * 8000 })),
    note: { ...EMPTY_NOTE, ...note },
    medicines: medicines.map(([name, dose, unit, frequency, duration], i) => ({
      id: `${id}-m${i}`, nameAsSpoken: name.toLowerCase(), name, dose, unit, frequency, duration, sources: [lines.length - 1], flags: [], status: "confirmed",
    })),
    summary,
    model: "simulated",
    approvedAt: date,
  };
}

export function buildSeed(now: Date = new Date()): {
  patients: Patient[];
  vitals: VitalRecord[];
  labs: LabRecord[];
  encounters: Encounter[];
} {
  const vitals: VitalRecord[] = [];
  for (const [patientId, rows] of Object.entries(VITALS)) {
    rows.forEach((r, i) => {
      const date = monthsAgo(now, rows.length - i, 12);
      vitals.push({
        id: `${patientId}-v${i}`, patientId, date,
        systolic: r.bp[0], diastolic: r.bp[1], pulse: r.pulse, weightKg: r.weight, spo2: r.spo2,
        recordedBy: "Sr. Mary Thomas", source: label(date, "OPD visit"),
      });
    });
  }

  const labs: LabRecord[] = [];
  for (const [patientId, test, unit, values] of LABS) {
    values.forEach(([ago, value], i) => {
      const date = monthsAgo(now, ago, 10);
      labs.push({ id: `${patientId}-${test}-${i}`, patientId, date, test, value, unit, source: label(date, "Lab report") });
    });
  }

  const encounters: Encounter[] = [
    pastEncounter(
      "E-seed-1", "P-1001", monthsAgo(now, 3, 12),
      ["Doctor sahab, sir mein dard rehta hai subah subah, do hafte se.", "BP 136 over 86 hai. Telma 40 continue kijiye, namak kam kijiye. Ek mahine baad dikhaiye."],
      {
        chiefComplaint: [{ text: "Headache for 2 weeks", sources: [0] }],
        symptoms: [{ text: "Headache for 2 weeks", sources: [0] }],
        examination: [{ text: "BP 136/86 mmHg", sources: [1] }],
        plan: [{ text: "Low-salt diet", sources: [1] }],
        followUp: [{ text: "Review after 1 month", sources: [1] }],
      },
      [["Telma", 40, "mg", "once daily", "30 days"]],
      "Morning headache for 2 weeks; BP 136/86. Telma 40 continued, low-salt diet.",
    ),
    pastEncounter(
      "E-seed-2", "P-1001", monthsAgo(now, 1, 12),
      ["Sugar ki dawa le raha hoon, thodi kamzori rehti hai.", "BP 142 over 90. Sugar fasting 134. Metformin 500 BD continue. HbA1c karwaiye. Ek mahine baad aaiye."],
      {
        chiefComplaint: [{ text: "Weakness", sources: [0] }],
        symptoms: [{ text: "Weakness", sources: [0] }],
        examination: [{ text: "BP 142/90 mmHg", sources: [1] }],
        plan: [{ text: "Investigations: HbA1c", sources: [1] }],
        followUp: [{ text: "Review after 1 month", sources: [1] }],
      },
      [["Metformin", 500, "mg", "twice daily", "30 days"]],
      "Weakness; BP 142/90, fasting sugar 134. Metformin continued, HbA1c advised.",
    ),
    pastEncounter(
      "E-seed-3", "P-1002", monthsAgo(now, 2, 12),
      ["Raat ko khansi aur saans phoolna, teen din se.", "Chest mein wheeze hai. Asthalin inhaler do puff SOS, Montair LC raat ko ek hafta."],
      {
        chiefComplaint: [{ text: "Cough for 3 days", sources: [0] }],
        symptoms: [{ text: "Cough for 3 days", sources: [0] }, { text: "Breathlessness", sources: [0] }],
        examination: [{ text: "Wheeze present", sources: [1] }],
      },
      [["Montair LC", 10, "mg", "at night", "1 week"]],
      "Night cough and breathlessness for 3 days; wheeze. Montair LC for 1 week.",
    ),
    pastEncounter(
      "E-seed-4", "P-1003", monthsAgo(now, 1, 12),
      ["Sugar pehle se thodi kam hui hai, par thakan rehti hai.", "HbA1c 8.2 hai, pehle 8.6 tha. Glimepiride 2 mg continue, roz walk kijiye. Teen mahine baad HbA1c dobara."],
      {
        chiefComplaint: [{ text: "Fatigue", sources: [0] }],
        symptoms: [{ text: "Fatigue", sources: [0] }],
        plan: [{ text: "Daily walk", sources: [1] }, { text: "Investigations: HbA1c", sources: [1] }],
        followUp: [{ text: "Review after 3 months", sources: [1] }],
      },
      [["Glimepiride", 2, "mg", "once daily", "90 days"]],
      "Fatigue; HbA1c 8.2% (was 8.6%). Glimepiride continued, daily walk advised.",
    ),
    pastEncounter(
      "E-seed-5", "P-1004", monthsAgo(now, 2, 12),
      ["Seene mein dard nahi hai, bas thoda saans phoolta hai seedhi chadhne par.", "BP 136 over 86, pulse 66. Metoprolol 25 BD continue. ECG karwaiye."],
      {
        symptoms: [{ text: "No chest pain", sources: [0] }, { text: "Breathlessness", sources: [0] }],
        chiefComplaint: [{ text: "Breathlessness", sources: [0] }],
        examination: [{ text: "BP 136/86 mmHg", sources: [1] }, { text: "Pulse 66/min", sources: [1] }],
        plan: [{ text: "Investigations: ECG", sources: [1] }],
      },
      [["Metoprolol", 25, "mg", "twice daily", "30 days"]],
      "Exertional breathlessness, no chest pain; BP 136/86. Metoprolol continued, ECG advised.",
    ),
    pastEncounter(
      "E-seed-6", "P-1005", monthsAgo(now, 1, 12),
      ["Kamzori aur chakkar aata hai kabhi kabhi.", "Hb 9.8 hai. Iron folic acid roz ek, khane ke baad. Ek mahine baad dikhaiye."],
      {
        chiefComplaint: [{ text: "Weakness", sources: [0] }],
        symptoms: [{ text: "Weakness", sources: [0] }, { text: "Dizziness", sources: [0] }],
        followUp: [{ text: "Review after 1 month", sources: [1] }],
      },
      [["Iron folic acid", 100, "mg", "once daily", "30 days"]],
      "Weakness and dizziness at 20 weeks; Hb 9.8. Iron folic acid continued.",
    ),
  ];

  return { patients: PATIENTS, vitals, labs, encounters };
}
