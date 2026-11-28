# Cura

**A voice-first clinical assistant for doctors and nurses in India.**

Doctors talk to the patient. Cura writes the notes.

---

## The problem

In Indian hospitals and clinics, patient information is scattered across old prescriptions, lab reports, diagnoses and handwritten consultation notes. Before every decision, doctors have to piece together a patient's history, and then document symptoms and treatment plans by hand. Nurses record the same vitals and observations over and over, often on paper first and in a register later.

Documentation and admin work eat an estimated **20–30% of a clinician's working time**. In a government OPD a doctor may see 100+ patients in a session, about two minutes each. Notes get skipped, prescriptions are hard to read, and past reports sit in paper files nobody has time to find.

## What Cura does

- **Live consultation notes.** The doctor speaks with the patient in English, Hindi or Hinglish. Cura transcribes live and fills in a structured note: chief complaint, symptoms, history, examination, diagnosis as stated, plan and follow-up. "Bukhar teen din se hai, body ache, no cough" becomes *"Fever for 3 days, myalgia, no cough."*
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

The app starts and works **without a `.env` file or any API keys**. Notes are then structured by Cura's built-in simulated model (a deterministic rule parser), and the dashboard shows "LLM key not set". To use a real LLM, copy `.env.example` to `.env`, fill in the values and restart.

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

## Try the main flow (about 3 minutes)

**Fastest way:** sign in as Dr. Ananya Rao (any 4-digit PIN), then press **Play guided demo** on the dashboard. Demo mode plays the script below through the *same* pipeline as live speech; press the **Say: "…"** button (or → / PageDown, so a presenter clicker works) for each line, or **Auto-play**. No microphone is needed. Opening **http://localhost:3000/?demo** also turns Demo mode on.

**Live voice:** tap the mic and speak, or type the same words in the box next to it. Typed words take exactly the same path as spoken ones.

Act 1, doctor:

1. **"Hey Cura, open Ramesh Sharma"** → *"Two patients named Ramesh Sharma. Age or patient ID?"* → **"Fifty-four"** → *"Ramesh Sharma, 54, male. Correct?"* → **"Haan"**
2. **"Start consultation"** → *"Consultation started. I'm listening."*
3. Speak the consultation:
   - "Doctor sahab, bukhar teen din se hai, body ache bhi hai." → *Fever · 3 days, Myalgia*
   - "Nahi, cough nahi hai." → *Cough · absent*
   - "Actually paanch din ho gaye bukhar ko." → the duration changes to 5 days and keeps a "was 3 days" tag
   - "Sister, bed twelve ka platelet report aaya?" → labelled *Side conversation*, kept out of the note
   - "Temperature 101. Throat congested, chest clear." / "Impression: viral fever with acute pharyngitis."
   - "Dolo 650 TDS for three days. Augmentin 625 BD for five days." / "CBC karwa lijiye. Review after five days."
4. **"End consultation"** → *"Notes ready. Two medicines drafted. Review now?"* → **"Haan"**
5. **"Change Augmentin dose to 500 mg"** → *"Augmentin 500 mg, twice daily, five days. Confirm?"* → **"Haan"** → *"Saved."* → **"Undo"** → *"Undone: dose change."*
6. **"Add Losar 50 once daily"** → *"Did you say Losar or Lasix?"* → **"Losar"** → read-back → **"Haan"**
7. **"Approve prescription"** → *"Approve 3 medicines for Ramesh Sharma? Say Haan."* → **"Haan"** → the record locks. **"Read in Hindi"** reads the patient instructions.
8. **"How has BP changed over six months?"** → *"BP rose from 128/82 in May to 142/90 in October. Chart on screen."* **"Any ECG?"** → *"Not found in records."*

Act 2, nurse (Settings → Switch role):

9. **"Hey Cura, open bed twelve"** → **"Haan"**
10. **"Record BP 130 over 85, temperature 99, pulse 82"** → read-back. Stay silent for 10 seconds: nothing is saved and the item moves to **Awaiting confirmation**. **"What's pending?"** → **"Haan"** → *"Saved."*
11. **"Approve prescription"** → *"Only a doctor can approve prescriptions."*
12. Dev panel (Ctrl+. or five taps on the logo) → **Simulate offline** → **"Record SpO2 96"** → **"Haan"** → *"You're offline. Saving on this device."* Go back online: the simulated server reports a conflict, **Keep both as separate entries**, then open the **Audit log**.

During a consultation, commands start with "Cura" ("Cura, pause") so that normal speech is never mistaken for a command. "End consultation" also works on its own.

Keyboard on a PC: Space talk · Enter confirm · Esc cancel · Ctrl+Z undo · / type · Ctrl+. dev panel.

## Safety principles

- Cura **never diagnoses, prescribes or invents**. Notes contain only what was said, and every field shows the transcript lines it came from. The diagnosis is "as stated" or "Not stated".
- **A model's output never reaches a record directly.** A grounding validator drops any item that does not cite a real line of this consultation, or that the cited line does not support, and lists it under "Unclear". It is the same code whether the LLM or the simulated model wrote the draft, and it has an adversarial unit test.
- **No medicine, dose or vital is saved without a read-back and confirmation.** After 10 seconds of silence the item stays unsaved and moves to "Awaiting confirmation". Cura never confirms on a timeout.
- Sound-alike drugs (Losar/Lasix, metformin/metoprolol) always produce a question, whatever the patient's history says. Decimal doses, mcg vs mg, a missing unit and a missing frequency block approval until confirmed.
- A medicine dictated twice with different doses keeps the first value and waits for the doctor to decide.
- Side conversations are labelled and kept out of the patient's notes.
- Only doctors can approve, by voice or by touch. Approved records are locked; a change creates version 2. Every action goes to the audit log with voice/touch and old → new values.

## Screens

1. **Today's patients**: OPD queue for the doctor, ward list with "vitals due" timers for the nurse
2. **Live consultation**: transcript on the left (speaker labels, low-confidence words in amber), draft note building on the right
3. **Review and approve**: the prescription, what still needs a decision, read-back, approval lock, print (A5)
4. **Patient history**: spoken answer with sources, trend charts, timeline with Hindi notes
5. **Nurse observations**, **audit log**, **settings** and a **dev panel** that lists what is real and what is simulated

Design: see [DESIGN.md](DESIGN.md) and [PRODUCT.md](PRODUCT.md).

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

## Honesty notes: what is real and what is simulated

The dev panel (Ctrl+.) shows the full table. In short:

- **Real:** live speech-to-text and spoken replies (browser APIs), the command grammar, number/unit/Hinglish normalisation, the grounding validator and medicine safety layer, read-back confirmation with the 10 s rule, IndexedDB storage, undo, audit log, printing.
- **Real with a fallback:** note structuring uses an LLM when a key is set; otherwise, or if the call fails or takes over 6 s, the deterministic rule parser.
- **Simulated:** the "Hey Cura" wake word (matched in the transcript), speaker labels (scripted in Demo mode, a heuristic in live mode: tap a label to fix it), per-word confidence (the browser gives one number per result at most), the sync server and its one seeded conflict, sign-in (any PIN).
- Speech recognition uses the browser's Web Speech API (Google's recogniser in Chrome), needs Chrome or Edge and internet, and sends audio to that service. Production would use an on-device or self-hosted Indic ASR with medical vocabulary.
- All patients are synthetic. Data lives in this browser only. Production needs ABDM/ABHA integration, DPDP Act 2023 compliance, consent capture for recording, and clinical validation.
- Cura documents. It does not make clinical decisions.
- Not built yet: storing audio while offline, Tamil/Telugu/Bengali/Marathi (shown as "Coming soon"), menus in Hindi (Cura's replies are in English, Hinglish and Hindi; menus are English).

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
