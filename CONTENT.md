# Content: Cura

The brief gives the hero line, the section list and every workspace label. All other words are DRAFTED from the brief's description. No reviews, customers, logos, ratings or statistics appear anywhere: none were given. All patient, doctor and clinic data is fictional and says so in the interface.

## home
**Kicker.** Voice-first clinical documentation for Indian OPDs [C1]
**Headline.** Less time documenting. More time caring. [C2]
**Subline.** Speak with your patient in English, Hindi or Hinglish. Cura structures the consultation into clinical notes and drafts the prescription. Nothing is saved until you approve it. [C3]
**Primary action.** Enter Cura
**Secondary action.** See how it works
**Small print.** No sign-up. Opens a demo workspace with fictional patients.
**Demo caption.** Sample consultation · fictional patient · simulated extraction

**Capabilities heading.** One workspace, from first word to final prescription.
- Voice consultations: Record the conversation as it happens. Tag who is speaking, switch between English, Hindi and Hinglish, and correct any line as you go. [C4]
- History Assistant: Ask a patient's record a question, typed or spoken. Answers come back as a chart or a table, with every source linked. [C5]
- Structured notes: Eight sections, from chief complaint to follow-up. Every line says where it came from: the consultation, the records, or nowhere yet. [C6]
- Prescription drafts: Medicines drafted from what you said. Missing doses, frequencies and durations are flagged, never filled in, and allergies are checked against the record. [C7]

**How it works heading.** Four steps. You own the last two.
1. Speak: Consult as you always do. Cura transcribes and tags Doctor and Patient.
2. Structure: The transcript becomes eight note sections, each line with its source.
3. Review: Edit anything. Gaps are marked Missing; anything uncertain is marked Needs review.
4. Approve: Only your approval turns the draft into a prescription and adds it to the timeline. [C8]

**Records heading.** Every visit, one timeline.
**Records body.** Consultations, prescriptions, labs and vitals for each patient sit in one searchable record. Search this sample timeline.

**Safety heading.** Cura drafts. You decide.
- Never invents. If something was not said or recorded, the note says Missing. [C9]
- Never completes a prescription for you. A medicine without dose, frequency or duration cannot be approved. [C9]
- Checks allergies. A medicine that conflicts with a recorded allergy is flagged before approval. [C9]
- Nothing is final without you. Every prescription needs your acknowledgement and confirmation. [C9]
- Honesty note: In this demo, live transcription uses your browser's speech recognition. Clinical extraction, note drafting and processing are simulated and labelled as such. [C10]

**About heading.** Built for the way Indian clinics talk.
**About body.** A consultation in India rarely happens in one language. Symptoms arrive in Hindi, questions in English, medicines by brand name, and the queue outside does not wait. Cura is designed around that conversation rather than around a form. This is a demonstration build: the patients, the doctor and the clinic are fictional.

**CTA.** Your next patient is waiting. · Enter Cura · Opens the demo workspace. No login.
**Footer.** Cura · A demonstration product with fictional data. Not for clinical use. © 2026

## workspace (all routes)
Labels from the brief: Overview, Patients, New consultation, Demo data, Reset demo data, Back to website, Start consultation, History Assistant, Timeline, Consultations, Prescriptions, Labs, Vitals, Chief complaint, History of present illness, Past history, Examination, Assessment, Plan, Advice, Follow-up, From consultation, From records, Needs review, Missing, Generate prescription draft, Approve & save prescription, Print, Download PDF, Back to patient profile.
Doctor: Dr. Kavya Menon, MD (General Medicine), Neem Tree Family Clinic, Bengaluru (fictional).

## Claims
| ID | Route | Claim | Source |
|----|-------|-------|--------|
| C1 | home | Cura is voice-first clinical documentation for Indian doctors | brief: "voice-first clinical documentation platform for Indian doctors" |
| C2 | home | Less time documenting. More time caring. | brief: hero line |
| C3 | home | English, Hindi, Hinglish; notes and prescription drafts; doctor approval | brief: product overview, screens 6 to 8 |
| C4 | home | Speaker tagging, language selection, editable transcript | brief: screen 6 |
| C5 | home | History questions typed or spoken, charts, tables, linked sources | brief: screen 4 |
| C6 | home | Eight sections with source labels | brief: screen 7 |
| C7 | home | Missing-field flags, allergy checks | brief: screen 8 |
| C8 | home | Approval generates the prescription and adds it to the timeline | brief: functional requirements |
| C9 | home | Never invents, never auto-completes, never bypasses approval | brief: functional requirements |
| C10 | home | What is simulated in the demo | brief: "Clearly distinguish simulated AI processing" |

## overview
**Greeting.** Good morning / afternoon / evening, Dr. Menon. · Today's date. · **Primary action.** New consultation · **Search.** Search patients by name, ID or condition. · **Statistics.** Consultations today · Drafts awaiting review · Prescriptions approved (7 days) · Patients on record · **Banner.** Continue <patient>'s consultation: <stage>. · **Lists.** Recent patients · Recent consultations.

## patients
**Heading.** Patients · **Search.** Search patients · **Filters.** Sex, condition, has allergies · **Columns.** Patient, ID, age/sex, conditions, allergies, last visit · **Primary action.** Add patient · **Empty.** No patients match "<query>". Clear filters.

## patient
**Header.** Name, ID, age, sex, phone, blood group · Allergies · Current medicines · Latest vitals · **Primary action.** Start consultation · **History Assistant.** Ask about this patient's records (typed or spoken). Answers use only this patient's records. Not found in records. · **Tabs.** Timeline, Consultations, Prescriptions, Labs, Vitals.

## consult-new
**Heading.** New consultation · **Choose.** Existing patient / New patient · **Primary action.** Start consultation.

## consult-live
**Controls.** Start recording / Pause (Space) · Language: English, Hindi, Hinglish · Speaker: Doctor / Patient · Play sample consultation (Hinglish) · **Primary action.** End consultation · **Panels.** Transcript · Extracted clinical information (Simulated) · Patient context · **Processing (Simulated).** Finalising transcript · Separating speakers · Extracting clinical facts · Drafting note sections · Checking against patient records.

## consult-notes
**Sections.** Chief complaint, History of present illness, Past history, Examination, Assessment, Plan, Advice, Follow-up · **Sources.** From consultation, From records, Needs review, Missing · **Primary action.** Generate prescription draft.

## consult-rx
**Status.** Draft · **Modes.** View / Edit · **Flags.** Dose missing, Frequency missing, Duration missing, Allergy conflict · **Acknowledgement.** I have reviewed every medicine, dose and instruction on this prescription. · **Primary action.** Approve & save prescription · **Confirm.** Approve this prescription for <patient>? It will be saved to the patient's record and cannot be edited.

## prescription
**Banner.** Prescription approved and added to <patient>'s timeline. · **Letterhead.** Doctor, clinic, registration · Patient details · Diagnosis · Rx · Tests · Advice · Follow-up · Signature · **Actions.** Print, Download PDF, Back to patient profile.

## not-found
**Heading.** This page is not in the record. · **Body.** The address may be mistyped, or the item was removed when demo data was reset. · **Actions.** Go to overview · Back to website.
