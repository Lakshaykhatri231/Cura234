import type { TranscriptLine } from "@/types";

export const SYSTEM_PROMPT = `You convert a doctor-patient consultation transcript from an Indian OPD into a structured
clinical note. The transcript may mix English, Hindi (Devanagari or Roman) and Hinglish.

RULES - follow exactly:
1. Use ONLY information explicitly stated in the transcript lines provided. Do not infer,
   assume, complete or add anything. If something is not said, leave it out.
2. Every item MUST include "source": the ids of the line(s) that state it.
3. Write the note in concise English clinical language. Translate Hindi/Hinglish faithfully
   ("bukhar teen din se hai" -> "Fever", duration "3 days"; "badan dard" -> "Myalgia").
   Keep drug brand names, strengths and abbreviations exactly as spoken (Dolo, 650 mg, TDS).
4. diagnosisAsStated: only if the doctor explicitly states an impression or diagnosis.
   Never derive one from symptoms.
5. medications: only drugs the DOCTOR explicitly dictates as treatment. Never add a drug,
   strength, frequency or duration that was not spoken. Missing parts stay missing (null).
   frequency is one of OD, BD, TDS, QID, SOS, HS when spoken. duration like "5 days".
6. If a later line changes an earlier fact, use the latest value, put the earlier value in
   "was" (symptoms), and mention the change in "unclear" with reason "changed during consultation".
   Exception: a changed medicine keeps its FIRST value and gets "pendingChange".
7. Ignore lines whose channel is "side".
8. Lines from speaker "unclear" may be used only for symptoms the patient might have said.
   Put them in "unclear" if their meaning is uncertain.
9. Negations matter: "no cough" -> symptom "Cough", negated: true.
10. Output valid JSON only, no prose, with exactly these keys:
{"language":"en|hi|mixed",
 "chiefComplaint":[{"text":"","source":["L1"]}],
 "symptoms":[{"name":"","duration":null,"severity":null,"negated":false,"was":null,"source":[]}],
 "history":[{"text":"","source":[]}],
 "examination":[{"text":"","source":[]}],
 "vitals":[{"kind":"BP|Temp|Pulse|SpO2|RR|RBS|Weight","value":"","unit":"","source":[]}],
 "diagnosisAsStated":[{"text":"","source":[]}],
 "investigations":[{"test":"","source":[]}],
 "medications":[{"brand":"","strength":null,"frequency":null,"duration":null,"timing":null,"source":[],"pendingChange":null}],
 "advice":[{"text":"","source":[]}],
 "followUp":{"interval":null,"date":null,"condition":null,"source":[]} or null,
 "unclear":[{"text":"","reason":"","source":[]}]}`;

export function userPrompt(lines: TranscriptLine[], context: string): string {
  const body = lines.map((l) => `${l.id} [${l.speaker}] [${l.channel}] ${l.text}`).join("\n");
  return `Patient context (for spelling only, never as evidence): ${context || "none"}\n\nTranscript:\n${body}`;
}
