# Discovery: Cura

Cura is a fictional product built for this brief. All patients, the doctor and the clinic are made up.

## Visitors
- **OPD doctors in India** (general physicians, family doctors): 30 to 60 patients a day, a few minutes each, speaking Hinglish with patients and writing English notes. They reach the homepage from a shared link, decide in a minute whether Cura is serious, then press Enter Cura.
- **The same doctor inside the workspace**, mid-clinic: wants the next patient open, the consultation captured, the note and prescription reviewed and approved with no hunting.
- **Evaluators** (clinic owners, reviewers of this demo): want to see the whole patient-to-prescription flow working and to know what is simulated.

## Tasks
| ID | Visitor | Task | Route | Action |
|----|---------|------|-------|--------|
| T1 | Doctor (outside) | Understand what Cura does and enter the workspace | home | enter |
| T2 | Doctor | See today at a glance and start or continue a consultation | overview | new-consultation |
| T3 | Doctor | Find a patient by name, ID, condition or allergy | patients | add-patient |
| T4 | Doctor | Review a patient's history and ask a history question | patient | start-consultation |
| T5 | Doctor | Pick a patient (or add one) and start a consultation | consult-new | start |
| T6 | Doctor | Record the consultation and see clinical facts extracted | consult-live | end |
| T7 | Doctor | Review and edit the eight note sections | consult-notes | generate-rx |
| T8 | Doctor | Fix flagged medicines, acknowledge and approve the prescription | consult-rx | approve |
| T9 | Doctor | Print or download the approved prescription; see it on the timeline | prescription | print |

## Owner goal
A visitor runs the full flow (patient → consultation → notes → approved prescription) without help. Observed in the demo: an approved prescription appears on the patient's timeline.

## Constraints
- No login, no backend: demo data lives in the browser (localStorage) and can be reset.
- Speech recognition uses the browser's Web Speech API (Chrome/Edge). Clinical extraction, note drafting and processing are **simulated** with rules and are labelled so.
- Never invent clinical details, never auto-complete medicine instructions, never approve without the doctor.
- Self-hosted fonts only; no third-party requests at runtime.

## Assets and claims
- No photographs. Every visual is drawn in code (SVG, CSS) for this project.
- No customer names, logos, ratings or statistics: none were given, so none are shown.

## Open questions
| Question | Assumption taken | Owner |
|----------|------------------|-------|
| Which speech engine in production? | Browser Web Speech API in the demo, behind one module | product |
| Is AI extraction real? | Simulated by keyword rules over the transcript; labelled "Simulated" in the UI | product |
| Prescription legal format? | A conventional Indian Rx letterhead: doctor, registration no., patient, Rx, advice, follow-up, signature line | clinical lead |
| Drug database? | A small built-in list of common Indian brand/generic names for the demo | clinical lead |
