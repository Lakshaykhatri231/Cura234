// Fictional demo data. Every person, number and clinic here is made up. Dates are generated relative
// to the moment the demo is first opened, so "today" and "last visit" always read sensibly.
import type { Consultation, Doctor, LabResult, Patient, Prescription, VitalReading } from './types';
import { DEMO_SCRIPTS } from './demo';
import { buildNotes, buildRx } from './clinical';

export const DOCTOR: Doctor = {
  name: 'Dr. Kavya Menon',
  short: 'Dr. Menon',
  qualification: 'MBBS, MD (General Medicine)',
  registration: 'Reg. No. DEMO-48213',
  clinic: 'Neem Tree Family Clinic',
  address: '2nd floor, 14 Lavelle Lane, Bengaluru 560001 (fictional)',
  phone: '+91 80 0000 0000',
};

const DAY = 86_400_000;
const ago = (days: number, hour = 10, min = 0) => {
  const d = new Date(Date.now() - days * DAY);
  d.setHours(hour, min, 0, 0);
  if (d.getTime() > Date.now()) d.setTime(Date.now() - 25 * 60_000);
  return d.toISOString();
};

type V = Omit<VitalReading, 'id' | 'date' | 'source'> & { d: number; src?: string };
const vitals = (pid: string, rows: V[]): VitalReading[] =>
  rows.map(({ d, src, ...r }, i) => ({ id: `${pid}-V${i + 1}`, date: ago(d), source: src ?? 'Clinic vitals', ...r }));
type L = [number, string, number, string, string, ('high' | 'low')?];
const labs = (pid: string, rows: L[]): LabResult[] =>
  rows.map(([d, test, value, unit, range, flag], i) => ({ id: `${pid}-L${i + 1}`, date: ago(d, 9), test, value, unit, range, flag, source: 'Lab report (fictional)' }));

export function seedPatients(): Patient[] {
  return [
    {
      id: 'CUR-1042', name: 'Ramesh Sharma', age: 54, sex: 'M', phone: '+91 98450 •••42', bloodGroup: 'B+', city: 'Jayanagar, Bengaluru', language: 'hinglish',
      conditions: ['Type 2 diabetes mellitus (since 2016)', 'Essential hypertension (since 2019)'],
      allergies: [{ substance: 'Penicillin', reaction: 'urticarial rash, 2014' }],
      medicines: [
        { name: 'Metformin', dose: '500 mg', frequency: 'twice a day', since: '2016' },
        { name: 'Telmisartan', dose: '40 mg', frequency: 'once a day', since: '2019' },
        { name: 'Atorvastatin', dose: '10 mg', frequency: 'at night', since: '2022' },
      ],
      vitals: vitals('CUR-1042', [
        { d: 172, bp: [146, 92], pulse: 84, weight: 81, sugar: 168 },
        { d: 141, bp: [142, 90], pulse: 82, weight: 80.5, sugar: 154 },
        { d: 112, bp: [138, 88], pulse: 80, weight: 80, sugar: 149 },
        { d: 63, bp: [136, 86], pulse: 78, weight: 79.2, sugar: 138, src: 'Consultation CON-1968' },
        { d: 34, bp: [132, 84], pulse: 76, weight: 78.6, sugar: 131 },
        { d: 6, bp: [128, 82], pulse: 78, weight: 78.1, sugar: 126 },
      ]),
      labs: labs('CUR-1042', [
        [170, 'HbA1c', 8.4, '%', '4.0–5.6', 'high'], [170, 'Fasting blood sugar', 162, 'mg/dL', '70–100', 'high'], [170, 'LDL cholesterol', 128, 'mg/dL', '< 100', 'high'],
        [84, 'HbA1c', 7.8, '%', '4.0–5.6', 'high'], [84, 'Serum creatinine', 0.9, 'mg/dL', '0.7–1.3'],
        [21, 'HbA1c', 7.2, '%', '4.0–5.6', 'high'], [21, 'Fasting blood sugar', 128, 'mg/dL', '70–100', 'high'], [21, 'LDL cholesterol', 96, 'mg/dL', '< 100'],
      ]),
      createdAt: ago(400),
    },
    {
      id: 'CUR-1057', name: 'Sunita Verma', age: 47, sex: 'F', phone: '+91 99010 •••57', bloodGroup: 'O+', city: 'Malleshwaram, Bengaluru', language: 'hi',
      conditions: ['Primary hypothyroidism (since 2020)'],
      allergies: [{ substance: 'Sulfonamides', reaction: 'skin rash with fever, 2018' }],
      medicines: [{ name: 'Levothyroxine', dose: '75 mcg', frequency: 'once a day, empty stomach', since: '2020' }],
      vitals: vitals('CUR-1057', [
        { d: 150, bp: [124, 80], pulse: 66, weight: 68.4 }, { d: 95, bp: [122, 78], pulse: 70, weight: 67.6 }, { d: 18, bp: [120, 78], pulse: 72, weight: 66.9 },
      ]),
      labs: labs('CUR-1057', [[150, 'TSH', 6.8, 'mIU/L', '0.4–4.0', 'high'], [95, 'TSH', 4.4, 'mIU/L', '0.4–4.0', 'high'], [18, 'TSH', 3.1, 'mIU/L', '0.4–4.0']]),
      createdAt: ago(300),
    },
    {
      id: 'CUR-1063', name: 'Arjun Nair', age: 29, sex: 'M', phone: '+91 97400 •••63', bloodGroup: 'A+', city: 'Koramangala, Bengaluru', language: 'en',
      conditions: ['Bronchial asthma, mild persistent'],
      allergies: [],
      medicines: [
        { name: 'Budesonide + Formoterol inhaler', dose: '200/6 mcg', frequency: 'two puffs twice a day', since: '2023' },
        { name: 'Salbutamol inhaler', dose: '100 mcg', frequency: 'when needed', since: '2021' },
      ],
      vitals: vitals('CUR-1063', [{ d: 120, bp: [118, 76], pulse: 88, spo2: 96, weight: 72 }, { d: 44, bp: [116, 74], pulse: 82, spo2: 98, weight: 72.4 }]),
      labs: labs('CUR-1063', [[120, 'Absolute eosinophil count', 520, 'cells/µL', '30–350', 'high']]),
      createdAt: ago(250),
    },
    {
      id: 'CUR-1071', name: 'Fatima Khan', age: 36, sex: 'F', phone: '+91 96860 •••71', bloodGroup: 'B−', city: 'Frazer Town, Bengaluru', language: 'hinglish',
      conditions: ['Iron-deficiency anaemia', 'Polycystic ovary syndrome'],
      allergies: [{ substance: 'Ibuprofen', reaction: 'lip and eyelid swelling, 2019' }],
      medicines: [
        { name: 'Ferrous ascorbate', dose: '100 mg', frequency: 'once a day after lunch', since: '5 months' },
        { name: 'Metformin', dose: '500 mg', frequency: 'once a day', since: '2022' },
      ],
      vitals: vitals('CUR-1071', [{ d: 150, bp: [112, 72], pulse: 92, weight: 64 }, { d: 75, bp: [114, 74], pulse: 86, weight: 63.2 }, { d: 12, bp: [116, 74], pulse: 80, weight: 62.5 }]),
      labs: labs('CUR-1071', [[150, 'Haemoglobin', 9.2, 'g/dL', '12–15', 'low'], [150, 'Serum ferritin', 8, 'ng/mL', '15–150', 'low'], [75, 'Haemoglobin', 10.6, 'g/dL', '12–15', 'low'], [12, 'Haemoglobin', 11.4, 'g/dL', '12–15', 'low'], [12, 'Serum ferritin', 21, 'ng/mL', '15–150']]),
      createdAt: ago(220),
    },
    {
      id: 'CUR-1088', name: 'Gurpreet Singh', age: 63, sex: 'M', phone: '+91 98860 •••88', bloodGroup: 'AB+', city: 'Indiranagar, Bengaluru', language: 'hinglish',
      conditions: ['Coronary artery disease, PCI to LAD (2023)', 'Dyslipidaemia'],
      allergies: [{ substance: 'Codeine', reaction: 'severe vomiting, 2017' }],
      medicines: [
        { name: 'Aspirin', dose: '75 mg', frequency: 'once a day', since: '2023' },
        { name: 'Clopidogrel', dose: '75 mg', frequency: 'once a day', since: '2023' },
        { name: 'Rosuvastatin', dose: '20 mg', frequency: 'at night', since: '2023' },
        { name: 'Metoprolol', dose: '25 mg', frequency: 'twice a day', since: '2023' },
      ],
      vitals: vitals('CUR-1088', [{ d: 160, bp: [134, 82], pulse: 64, weight: 77 }, { d: 70, bp: [128, 80], pulse: 62, weight: 76.2 }, { d: 9, bp: [126, 78], pulse: 60, weight: 75.8 }]),
      labs: labs('CUR-1088', [[160, 'LDL cholesterol', 102, 'mg/dL', '< 55', 'high'], [70, 'LDL cholesterol', 74, 'mg/dL', '< 55', 'high'], [9, 'LDL cholesterol', 58, 'mg/dL', '< 55', 'high']]),
      createdAt: ago(380),
    },
    {
      id: 'CUR-1094', name: 'Lakshmi Iyer', age: 71, sex: 'F', phone: '+91 94480 •••94', bloodGroup: 'O−', city: 'Basavanagudi, Bengaluru', language: 'en',
      conditions: ['Osteoarthritis of both knees', 'Essential hypertension'],
      allergies: [{ substance: 'Diclofenac', reaction: 'gastritis with bleeding, 2021' }],
      medicines: [
        { name: 'Amlodipine', dose: '5 mg', frequency: 'once a day', since: '2018' },
        { name: 'Calcium + Vitamin D3', dose: '500 mg + 250 IU', frequency: 'once a day', since: '2022' },
      ],
      vitals: vitals('CUR-1094', [{ d: 130, bp: [148, 88], pulse: 74, weight: 61 }, { d: 50, bp: [140, 84], pulse: 72, weight: 60.6 }, { d: 3, bp: [136, 82], pulse: 72, weight: 60.4 }]),
      labs: labs('CUR-1094', [[50, 'Serum creatinine', 1.1, 'mg/dL', '0.6–1.1'], [50, 'Vitamin D (25-OH)', 18, 'ng/mL', '30–100', 'low']]),
      createdAt: ago(500),
    },
    {
      id: 'CUR-1102', name: 'Mohammed Irfan', age: 41, sex: 'M', phone: '+91 90080 •••02', bloodGroup: 'A−', city: 'Shivajinagar, Bengaluru', language: 'hinglish',
      conditions: ['Gastro-oesophageal reflux disease'],
      allergies: [],
      medicines: [{ name: 'Pantoprazole', dose: '40 mg', frequency: 'once a day before breakfast', since: '2024' }],
      vitals: vitals('CUR-1102', [{ d: 90, bp: [126, 82], pulse: 76, weight: 84 }, { d: 27, bp: [124, 80], pulse: 74, weight: 83.1 }]),
      labs: [],
      createdAt: ago(180),
    },
    {
      id: 'CUR-1110', name: 'Priya Deshmukh', age: 24, sex: 'F', phone: '+91 97390 •••10', bloodGroup: 'B+', city: 'HSR Layout, Bengaluru', language: 'en',
      conditions: ['Migraine without aura'],
      allergies: [],
      medicines: [{ name: 'Propranolol', dose: '20 mg', frequency: 'twice a day', since: '4 months' }],
      vitals: vitals('CUR-1110', [{ d: 118, bp: [110, 70], pulse: 78, weight: 55 }, { d: 40, bp: [108, 70], pulse: 68, weight: 55.4 }]),
      labs: [],
      createdAt: ago(130),
    },
  ];
}

export function seedRecords(patients: Patient[]): { consultations: Consultation[]; prescriptions: Prescription[] } {
  const P = (id: string) => patients.find((p) => p.id === id)!;
  const past = (id: string, pid: string, d: number, reason: string, summary: string, rxId?: string): Consultation => ({
    id, patientId: pid, status: 'approved', language: P(pid).language, startedAt: ago(d, 11), endedAt: ago(d, 11, 9), reason, summary, transcript: [], prescriptionId: rxId,
  });
  const consultations: Consultation[] = [
    past('CON-1931', 'CUR-1042', 141, 'Diabetes review', 'HbA1c 8.4%. Metformin continued; diet counselling. Recheck HbA1c in 3 months.'),
    past('CON-1968', 'CUR-1042', 63, 'Blood pressure review', 'BP 136/86 on telmisartan 40 mg. Home BP log advised; atorvastatin continued.', 'RX-3001'),
    past('CON-1944', 'CUR-1057', 95, 'Thyroid follow-up', 'TSH 4.4. Levothyroxine increased from 50 to 75 mcg.', 'RX-2987'),
    past('CON-1975', 'CUR-1071', 12, 'Anaemia follow-up', 'Hb 11.4 g/dL, improving. Iron continued for 3 months.'),
    past('CON-1982', 'CUR-1088', 9, 'Cardiac review', 'Asymptomatic. LDL 58 mg/dL. All medicines continued.'),
    past('CON-1990', 'CUR-1094', 3, 'Knee pain', 'Bilateral knee pain, worse on stairs. Physiotherapy advised; paracetamol when needed.'),
  ];
  const prescriptions: Prescription[] = [
    {
      id: 'RX-3001', consultationId: 'CON-1968', patientId: 'CUR-1042', approvedAt: ago(63, 11, 12), diagnosis: 'Essential hypertension; type 2 diabetes mellitus',
      items: [
        { id: 'a1', form: 'Tab.', name: 'Telmisartan', dose: '40 mg', frequency: 'Once a day (1-0-0)', duration: '3 months', instructions: '' },
        { id: 'a2', form: 'Tab.', name: 'Metformin', dose: '500 mg', frequency: 'Twice a day (1-0-1)', duration: '3 months', instructions: 'After food' },
        { id: 'a3', form: 'Tab.', name: 'Atorvastatin', dose: '10 mg', frequency: 'Once at night (0-0-1)', duration: '3 months', instructions: '' },
      ],
      tests: ['HbA1c', 'Fasting blood sugar', 'Lipid profile'], advice: ['Home BP log twice a week', 'Salt under 5 g a day', '30 minutes of brisk walking daily'],
      followUp: 'Review after 2 months with reports', acknowledgement: 'Reviewed and approved by the doctor',
    },
    {
      id: 'RX-2987', consultationId: 'CON-1944', patientId: 'CUR-1057', approvedAt: ago(95, 11, 30), diagnosis: 'Primary hypothyroidism',
      items: [{ id: 'b1', form: 'Tab.', name: 'Levothyroxine', dose: '75 mcg', frequency: 'Once in the morning (1-0-0)', duration: '3 months', instructions: 'Before breakfast, on an empty stomach' }],
      tests: ['TSH'], advice: ['Take the tablet 30 minutes before tea or breakfast'], followUp: 'Review after 3 months with TSH', acknowledgement: 'Reviewed and approved by the doctor',
    },
  ];

  // Today's unfinished visit: the sample Hinglish consultation, notes reviewed, prescription draft awaiting approval.
  const today: Consultation = {
    id: 'CON-2001', patientId: 'CUR-1042', status: 'rx', language: 'hinglish', startedAt: ago(0, 9, 40), endedAt: ago(0, 9, 47), reason: 'Fever and sore throat', demo: true,
    transcript: DEMO_SCRIPTS.hinglish.lines.map((l, i) => ({ id: `CON-2001-T${i + 1}`, speaker: l.speaker, text: l.text, at: i * 9000 })),
  };
  today.notes = buildNotes(today, P('CUR-1042'));
  today.rx = buildRx(today.notes, P('CUR-1042'));
  consultations.push(today);
  // A visit that is still recording (nothing said yet), so the live screen has something to continue.
  consultations.push({ id: 'CON-2000', patientId: 'CUR-1057', status: 'live', language: 'hi', startedAt: ago(0, 9, 52), reason: 'Consultation', transcript: [] });
  return { consultations, prescriptions };
}
