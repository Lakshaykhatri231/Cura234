# Cura

**A voice-first clinical assistant for doctors and nurses in India.**

Doctors talk to the patient. Cura writes the notes.

---

## The problem

In Indian hospitals and clinics, patient information is scattered across old prescriptions, lab reports, diagnoses and handwritten consultation notes. Before every decision, doctors have to piece together a patient's history, and then document symptoms and treatment plans by hand. Nurses record the same vitals and observations over and over, often on paper first and in a register later.

Documentation and admin work eat an estimated **20–30% of a clinician's working time**. In a government OPD a doctor may see 100+ patients in a session, about two minutes each. Notes get skipped, prescriptions are hard to read, and past reports sit in paper files nobody has time to find.

## What Cura does

- **Live consultation notes.** The doctor speaks with the patient in English, Hindi or Hinglish. Cura transcribes live and builds structured notes: chief complaint, symptoms, history, examination, diagnosis as stated, plan and follow-up. "Bukhar teen din se hai, body ache, no cough" becomes *"Fever for 3 days, myalgia, no cough."*
- **Prescription drafts with a safety net.** Only medicines the doctor explicitly dictates are drafted. Cura reads every drug and dose back and saves it only after "Haan". It never silently substitutes a sound-alike drug: *"Did you say Losar or Lasix?"*
- **History by voice.** *"How has BP changed over six months?"* → *"BP rose from 128/82 in May to 142/90 in October. Chart on screen."*, with dates and source reports.
- **Nurse vitals by voice.** *"Record BP 130 over 85, temperature 99, pulse 82"* → read back, confirm, saved.
- **Hands-free control.** Next patient, Repeat that, Undo, Pause, Resume, Save, Print prescription, Read in Hindi.
- **Works offline.** Today's patients are cached on the device, edits queue locally and sync automatically with conflict checks. Clinical data is never lost.

## Why voice first

Doctors and nurses already spend their day talking to patients and moving between tasks. Typing and tapping through screens breaks that. Cura is built around one large mic button and spoken replies. It is not a keyboard app with voice bolted on. The biggest change happens in the room: the doctor keeps eye contact instead of looking down at a pad.

## Safety principles

- Cura **never diagnoses, prescribes or invents**. Notes contain only what was said.
- **No medicine, dose or vital is saved without a spoken read-back and confirmation.** Unanswered confirmations stay unsaved.
- Sound-alike drugs (Losar/Lasix, metformin/metoprolol) and ambiguous doses, units or decimals are always flagged.
- Side conversations are kept out of the patient's notes.
- Approved records are read-only without clinician authorisation, and every action is audit-logged.

## Screens

1. **Patient dashboard**: today's patients, search, latest vitals, alerts
2. **Live consultation**: big mic, streaming transcript, notes building alongside
3. **Prescription review**: medicines, doses, safety flags, Approve
4. **Patient history**: timeline, reports, trend charts
5. **Nurse observations and audit log**

## Tech stack

| Layer | Choice |
|---|---|
| App | React + TypeScript + Vite, Tailwind CSS, installable PWA |
| Speech to text | Web Speech API `SpeechRecognition` (`en-IN`, `hi-IN`, continuous, interim results) |
| Spoken replies | `SpeechSynthesis` |
| Structuring notes | LLM API: transcript → structured JSON, using only what was said |
| Storage / offline | IndexedDB via Dexie, local sync queue |
| Charts | Recharts |
| Demo data | 5 mock patients, 6 months of English + Hindi records (local JSON) |

Features the browser can't do natively (noise suppression, speaker detection, server sync) are simulated for the prototype.

## Getting started

> The project hasn't been scaffolded yet. These are the intended commands.

### Run with Docker (one command, no keys needed)

```bash
git clone https://github.com/Lakshaykhatri231/Cura.git
cd Cura
docker compose up --build
```

Open **http://localhost:3000** in **Chrome or Edge** and allow microphone access.

The app starts and works **without a `.env` file or any API keys**. Note structuring then uses a built-in simulated model, and features that need a key show "key not set". To use a real LLM, copy `.env.example` to `.env`, fill in the values and restart.

### Local development

```bash
npm install
npm run dev      # http://localhost:5173
```

Speech recognition needs Chrome or Edge, on `localhost` or HTTPS.

### Environment variables

Every variable is listed with a placeholder in [`.env.example`](.env.example). None are required to start the app.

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

## Team workflow

Three developers are building this in parallel, each with Claude Code. See [CLAUDE.md](CLAUDE.md) for the collaboration rules: always pull before working, small commits pushed immediately, who owns which area, and how merge conflicts get resolved.
