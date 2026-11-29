import type { Lang, Speaker } from './types';

export interface DemoLine { speaker: Speaker; text: string }

// Sample consultations for demonstrations. Fictional. The same visit in three languages so each
// language path can be shown. The doctor deliberately leaves some instructions incomplete and names a
// penicillin while the patient has a recorded penicillin allergy, so the safety checks have work to do.
export const DEMO_SCRIPTS: Record<Lang, { title: string; lines: DemoLine[] }> = {
  hinglish: {
    title: 'Hinglish · fever with sore throat',
    lines: [
      { speaker: 'doctor', text: 'Namaste Ramesh ji, bataiye kya takleef hai?' },
      { speaker: 'patient', text: 'Doctor sahab, teen din se bukhar hai, aur poore body mein dard hai.' },
      { speaker: 'doctor', text: 'Bukhar kitna tha? Thermometer se check kiya?' },
      { speaker: 'patient', text: 'Haan, kal raat 101 tha. Gale mein kharash bhi hai.' },
      { speaker: 'doctor', text: 'Khansi hai? Saans lene mein dikkat?' },
      { speaker: 'patient', text: 'Thodi si khansi hai, saans theek hai.' },
      { speaker: 'doctor', text: 'Sugar ki dawai time pe le rahe ho? Metformin?' },
      { speaker: 'patient', text: 'Haan, lekin bukhar mein ghar pe sugar 210 aa raha tha.' },
      { speaker: 'doctor', text: 'Temperature abhi 100.4 hai. Throat thoda red hai, chest clear hai.' },
      { speaker: 'doctor', text: 'Lagta hai viral upper respiratory infection hai.' },
      { speaker: 'doctor', text: 'Dolo 650 dete hain, din mein teen baar, teen din ke liye.' },
      { speaker: 'doctor', text: 'Aur Augmentin 625 twice daily start karte hain.' },
      { speaker: 'doctor', text: 'Cetirizine 10 mg raat ko.' },
      { speaker: 'doctor', text: 'Pantoprazole bhi, subah khaali pet, paanch din.' },
      { speaker: 'doctor', text: 'Garam paani se gargle kijiye, paani zyada piyo, aur aaram karo. Sugar check karte rehna.' },
      { speaker: 'doctor', text: 'CBC aur fasting sugar karwa lena. Teen din baad follow up, agar bukhar na utre toh pehle aana.' },
    ],
  },
  hi: {
    title: 'हिन्दी · बुखार और गले में खराश',
    lines: [
      { speaker: 'doctor', text: 'नमस्ते, बताइए क्या तकलीफ़ है?' },
      { speaker: 'patient', text: 'डॉक्टर साहब, तीन दिन से बुखार है और बदन दर्द है।' },
      { speaker: 'doctor', text: 'खांसी है? सांस लेने में दिक्कत?' },
      { speaker: 'patient', text: 'थोड़ी खांसी है, सांस ठीक है। गले में खराश भी है।' },
      { speaker: 'doctor', text: 'तापमान अभी 100.4 है। गला लाल है, छाती साफ है।' },
      { speaker: 'doctor', text: 'लगता है वायरल बुखार है।' },
      { speaker: 'doctor', text: 'डोलो 650 दिन में तीन बार, तीन दिन के लिए।' },
      { speaker: 'doctor', text: 'सेटिरिज़िन 10 mg रात को।' },
      { speaker: 'doctor', text: 'गुनगुने पानी से गरारे कीजिए, पानी ज़्यादा पीजिए और आराम कीजिए।' },
      { speaker: 'doctor', text: 'सीबीसी करवा लीजिए। तीन दिन बाद दिखाइए।' },
    ],
  },
  en: {
    title: 'English · fever with sore throat',
    lines: [
      { speaker: 'doctor', text: 'Good morning. What brings you in today?' },
      { speaker: 'patient', text: 'I have had fever for three days, with body ache.' },
      { speaker: 'doctor', text: 'Any cough or breathlessness?' },
      { speaker: 'patient', text: 'A mild cough. Breathing is fine. My throat is sore too.' },
      { speaker: 'doctor', text: 'Temperature is 100.4. Throat is congested, chest is clear.' },
      { speaker: 'doctor', text: 'Looks like a viral upper respiratory infection.' },
      { speaker: 'doctor', text: 'Paracetamol 650 mg three times a day for 3 days.' },
      { speaker: 'doctor', text: 'Cetirizine 10 mg at night.' },
      { speaker: 'doctor', text: 'Warm saline gargles, plenty of fluids and adequate rest.' },
      { speaker: 'doctor', text: 'Get a CBC done. Follow up after 3 days, earlier if the fever does not settle.' },
    ],
  },
};

export const LANG_LABEL: Record<Lang, string> = { en: 'English', hi: 'Hindi', hinglish: 'Hinglish' };
export const LANG_SPEECH: Record<Lang, string> = { en: 'en-IN', hi: 'hi-IN', hinglish: 'en-IN' };
