# Cura

A voice-first clinical documentation website and doctor's workspace for Indian OPDs. A demonstration build: every patient, the doctor and the clinic are fictional, and data stays in your browser.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173 (development)
npm run build      # type-check, build to site/, write per-route pages
npm run preview    # http://localhost:4173 (the built site)
```

Use Chrome or Edge for live speech recognition. The microphone level meter works in any modern browser.

## Routes

| Path | Screen |
|---|---|
| `/` | Homepage |
| `/app` | Overview |
| `/app/patients` | Patient directory, add patient |
| `/app/patients/:id` | Patient profile, History Assistant, records tabs |
| `/app/consultations/new` | New consultation |
| `/app/consultations/:id` | Live consultation |
| `/app/consultations/:id/notes` | Clinical notes review |
| `/app/consultations/:id/prescription` | Prescription review and approval |
| `/app/prescriptions/:id` | Final prescription (print, PDF) |
| anything else | 404 |

## What is real and what is simulated

| Real | Simulated (and labelled in the UI) |
|---|---|
| Microphone level and sound visualisation (Web Audio) | Clinical fact extraction (keyword rules in `src/lib/clinical.ts`) |
| Live transcription (browser Web Speech API, `en-IN` / `hi-IN`) | Note drafting and the "processing" steps |
| Speaker tags, transcript editing, note editing | The sample consultations (scripted, with simulated audio levels) |
| Prescription validation, allergy checks, approval, PDF | |
| History Assistant (answers only from stored records) | |
| Persistence (localStorage, `cura.demo.v1`) and Reset demo data | |

Cura never fills in a missing dose, frequency or duration, never approves without the doctor, and marks anything not said as **Missing**.

## Stack

Vite, React 19, TypeScript, React Router, Tailwind CSS v4, Motion for React (interface motion), GSAP ScrollTrigger (homepage pinned scene), Zustand (persisted store), jsPDF (loaded only for Download PDF), Lucide icons, self-hosted fonts (Newsreader, Hanken Grotesk, JetBrains Mono, Noto Sans Devanagari).

The design and planning files (`DISCOVERY.md`, `CONTENT.md`, `routes.json`, `tokens.json`, `DESIGN.md`, `MOTION.md`, `SPEC.md`, `wireframes/`) and the check results (`REPORT.md`) sit beside the code.
