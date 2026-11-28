# Cura

**A voice-first clinical assistant for doctors and nurses in India.**

Doctors talk to the patient. Cura writes the notes.

---

## The problem

In Indian hospitals and clinics, patient information is scattered across old prescriptions, lab reports, diagnoses and handwritten consultation notes. Before every decision, doctors have to piece together a patient's history, and then document symptoms and treatment plans by hand. Nurses record the same vitals and observations over and over, often on paper first and in a register later.

Documentation and admin work eat an estimated **20–30% of a clinician's working time**. In a government OPD a doctor may see 100+ patients in a session, about two minutes each. Notes get skipped, prescriptions are hard to read, and past reports sit in paper files nobody has time to find.

## What Cura does

- **Live consultation notes.** The doctor speaks with the patient in English, Hindi or Hinglish. Cura transcribes live and fills in an OPD case paper: chief complaint, symptoms, history, examination, diagnosis as stated, plan and follow-up. "Bukhar teen din se hai, body ache, no cough" becomes *"Fever for 3 days, myalgia, no cough."*
- **Every line traceable.** Each line of the note shows which transcript line it came from. A line with no source is left out.
- **Prescription drafts with a safety net.** Only medicines the doctor explicitly dictates are drafted. Cura reads every drug and dose back and saves it only after "Haan". It never silently substitutes a sound-alike drug: *"Did you say Losar or Lasix?"*
- **History by voice.** *"How has BP changed over six months?"* → *"BP rose from 128/82 in May to 142/90 in October. Chart on screen."*, with dates and source reports. Answers are computed from saved records, never generated.
- **Nurse vitals by voice.** *"Record BP 130 over 85, temperature 99, pulse 82"* → read back, confirm, saved.
- **Hands-free control.** Next patient, Repeat that, Undo, Pause, Resume, Approve, Print prescription, Read in Hindi.

## Run it

### With Docker (one command, no keys needed)

```bash
git clone https://github.com/Lakshaykhatri231/Cura.git
cd Cura
docker compose up --build
```

Open **http://localhost:3000** in **Chrome or Edge** and allow microphone access.

The app starts and works **without a `.env` file or any API keys**. Notes are then structured by Cura's built-in simulated model, and the header shows "Simulated model, key not set". To use a real LLM, copy `.env.example` to `.env`, fill in the values and restart.

### Local development

```bash
npm install
npm run dev        # http://localhost:3000
npm run test       # unit tests
npm run build
```

### Environment variables

All optional. Every variable is listed in [`.env.example`](.env.example).

| Variable | What it does | Default |
|---|---|---|
| `LLM_API_KEY` | Key for any OpenAI-compatible chat endpoint | none: simulated model is used |
| `LLM_BASE_URL` | Base URL of that endpoint | `https://openrouter.ai/api/v1` |
| `LLM_MODEL` | Model id on that endpoint | `meta-llama/llama-3.3-70b-instruct:free` |

## Try the main flow (about 2 minutes)

Tap the mic and speak, or type the same words in the box next to it. Typed words take exactly the same path as spoken ones.

1. **"Hey Cura, open Ramesh Sharma"** → *"Two patients named Ramesh Sharma. Age or patient ID?"* → **"54"** → *"Ramesh Sharma, 54, male. Correct?"* → **"Haan"**
2. **"Start consultation"** → *"Consultation started. I'm listening."*
3. Speak the consultation, for example:
   - "Doctor sahab, mujhe bukhar teen din se hai, body ache, no cough"
   - "BP 142 over 90 hai, chest clear"
   - "Ye viral fever lag raha hai"
   - "Patient ko Dolo 650 TDS dena hai paanch din"
   - "Losar 50 once daily continue kijiye"
   - "CBC karwa lijiye, aaram kijiye aur paanch din baad dikhaiye"
4. **"Cura, end consultation"** → *"Notes ready. Two medicines drafted. Review now?"* → **"Haan"**
5. Cura reads back each medicine. **"Haan"** saves it. For Losar it first asks *"Did you say Losar or Lasix?"*
6. **"Change dose to 25 mg"** → read back again → **"Haan"**. **"Undo"** reverses the last edit.
7. **"Approve"** → the record is stamped, locked and logged.
8. **"How has BP changed over six months?"** → spoken answer, chart and source table.
9. Switch to **Nurse**, say **"next patient"**, then **"Record BP 130 over 85, temperature 99, pulse 82"** → **"Haan"**.

During a consultation, commands start with "Cura" so that normal speech is never mistaken for a command.

### Demo mode (for a noisy room or bad Wi-Fi)

Open **http://localhost:3000/?demo** (or press **Ctrl + .** for the Dev panel). Demo mode plays the scripted demo through the **same pipeline** as live speech: grey interim words, then the final line, the same grammar, safety layer and confirmations. Advance with **→** / **PageDown** (a presenter clicker works), let it auto-play, or pick **"When I stop talking"** so the scripted line appears each time you finish saying it. The Dev panel also shows what is real and what is simulated, can **simulate offline** (writes queue on the device, then sync, including one seeded conflict resolved with "Keep both"), and resets the demo data.

Unanswered confirmations never save. After 10 s they show "Awaiting confirmation"; if another question comes along, the unanswered one moves to the **Awaiting confirmation** tray (bottom right). Say **"What's pending?"** to hear it again.

## Safety principles

- Cura **never diagnoses, prescribes or invents**. Notes contain only what was said, and every line carries its source.
- **No medicine, dose or vital is saved without a read-back and confirmation.** Unanswered confirmations stay unsaved; after 10 seconds the screen shows "Awaiting confirmation".
- Sound-alike drugs (Losar/Lasix, metformin/metoprolol) always produce a question. Missing doses, unusual strengths, missing units and recorded allergies are flagged.
- A model's output never reaches a record directly. A fixed safety layer checks it first, and it is the same whether the LLM or the simulated model wrote the draft.
- Side conversations are labelled and kept out of the patient's notes.
- Approved records are read-only without clinician authorisation, and every action is audit-logged.

## Screens

1. **Today's OPD**: today's patients, search, latest BP, alerts
2. **Live consultation**: transcript on the left, case paper filling in on the right
3. **Review and approve**: medicines, doses, safety flags, read-back, approval stamp, print
4. **Patient history**: trend charts with sources, visit timeline
5. **Nurse observations** and **audit log**

## Tech stack

| Layer | Choice |
|---|---|
| App | Next.js (App Router), React 19, TypeScript, Tailwind CSS v4. A website; nothing to install |
| Speech to text | Web Speech API `SpeechRecognition` (`en-IN`, `hi-IN`, continuous, interim results) behind a provider interface |
| Spoken replies | `SpeechSynthesis` |
| Structuring notes | Server route calling any OpenAI-compatible LLM; built-in simulated model when no key is set |
| Safety | Deterministic grounding and drug-safety layer in TypeScript, unit-tested |
| Storage | IndexedDB via Dexie, in the browser |
| Charts | Recharts |
| Demo data | 5 mock patients, 6 months of English + Hindi records |
| Run | Docker Compose, one container, port 3000 |

## Known limits of this prototype

- Speech recognition needs Chrome or Edge and an internet connection, and the audio is processed by the browser vendor's speech service. Other browsers can use the typed box.
- The browser recogniser cannot tell speakers apart. Doctor / Patient labels are a best guess; tap a label to correct it.
- Data lives in this browser only. Accounts, multi-device sync and server storage are planned for the next round.
- Free LLM tiers are rate-limited. If the LLM call fails, Cura falls back to the simulated model and says so.

## Target impact (3-month pilot)

- **+30%** patients seen per OPD hour, with no drop in consultation quality
- **−50%** documentation time per patient
- **≥90%** of consultations ending with a complete structured note
- **≥95%** medical-term accuracy across Hindi, English and Hinglish
- **Zero** medicines or doses saved without explicit clinician confirmation
- **≥70%** of pilot doctors and nurses still using Cura weekly after 8 weeks

Pilot scope: 5 hospitals, ~200 doctors, ~300 nurses, ~20,000 patient visits a month.

## Built for

**Build for Bharat, Round 2** (theme: Healthcare access). This is a working voice-first prototype of one core flow, end to end. The full product is built in later rounds.

## Credits

Cura's design borrows ideas from two MIT-licensed open-source scribes. No code was copied; the ideas were re-implemented in TypeScript.

- [Phlox](https://github.com/bloodworks-io/phlox) (© 2024 Filipe Gonsalves): per-field note templates, checking every note line against numbered transcript lines, live drafting while the consultation runs, the previous-visit panel.
- [OpenScribe](https://github.com/sammargolis/OpenScribe) (© 2026 Sam Margolis): the encounter state machine, the capability check before recording, prompt rules against inferring content, and the "model proposes, policy decides" pattern.

## Team workflow

Three developers are building this in parallel, each with Claude Code. See [CLAUDE.md](CLAUDE.md) for the collaboration rules: always pull before working, small commits pushed immediately, who owns which area, and how merge conflicts get resolved.
