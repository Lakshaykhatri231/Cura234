# CLAUDE.md

Instructions for every Claude Code session working on this repo. **Read this file fully at the start of every session.**

This is a **hackathon project built by a team of 3 developers, each running their own Claude Code session, all pushing to the same repo at the same time.** Speed matters more than polish, but never at the cost of breaking a teammate's work or losing their commits.

---

## 0. Hackathon context: Build for Bharat, Round 2 (27–30 Nov 2026)

**Deadline: Mon 30 Nov 2026, 11:59 pm IST.** One submission per team, and it can be submitted only once. Theme: **Healthcare access**. Round 2 builds on our Round 1 idea (Cura), and Round 3 / the finale (13 Dec, on campus) continues the same idea, so keep the code extendable.

**The brief:** build a working **voice-first** prototype for India. The main task is done by speaking: something people do today by typing, tapping or filling forms. **One core flow that works end to end. Not a full product.** Judges start the app from our repo, so a broken start means we're out.

### 0.1 Repo requirements (checked by the judges; every Claude must keep these true)
- [ ] The repo is **public**.
- [ ] There is a `docker-compose.yml` at the repo root, and **`docker compose up` starts the whole app with one command** from a fresh clone.
- [ ] The app is exposed on a port in `docker-compose.yml` (we use **`3000:3000`**). Opening `http://localhost:3000` shows **our app's main screen**, not a default server page.
- [ ] It **starts and shows its main screen with no secret keys and no `.env` file.** Any feature that needs a key shows "key not set" (or uses the simulated fallback) instead of crashing.
- [ ] `.env.example` lists **every** environment variable with placeholder values. Never commit real keys.
- [ ] At least ~300 lines of our own code written during the hackathon. A lightly changed starter template fails.
- [ ] Before submitting, test from a **fresh clone**: `git clone` → `docker compose up --build` → open localhost:3000, with no `.env`.

Because judges open `http://localhost:3000`, the mic works there (browsers allow mic access on localhost). Use Chrome/Edge for the Web Speech API.

### 0.2 Other deliverables (not code, but plan the build around them)
1. **YouTube demo video:** public or unlisted, **at most 3 minutes**, showing the product working with live voice interaction. Vimeo and Drive links are rejected. → Build the main flow so it demos cleanly in under 3 minutes.
2. **Pitch deck PDF** (≤30 pages, ≤10 MB; judges read only the text, not the images). It covers:
   - problem and solution: who has the problem and how Cura solves it
   - who it is for: users and how many there could be
   - what it depends on: voice tools, AI models, APIs, plus their cost and availability risks and what happens if they get expensive or stop working
   - launch plan: how we reach first users and grow
3. **Live link (optional, small bonus):** a public URL showing the same prototype as the repo. We host it ourselves.

### 0.3 Scope priorities (build in this order, don't skip ahead)
- **P0, the core flow that must work end to end:** open patient by voice → start consultation → live transcript (English/Hindi/Hinglish) → end consultation → structured note + prescription draft → read-back + "Haan" confirmation → approve and save. Plus Docker, starting with no keys, and a simulated LLM fallback.
- **P1, strong demo extras:** history Q&A by voice ("How has BP changed over six months?") with a trend chart; nurse vitals by voice with read-back; sound-alike drug flag ("Losar or Lasix?"); dashboard with today's patients.
- **P2, only if time allows:** offline/sync badges, audit log screen, side-conversation labelling, whisper mode, print view, personal dictionary, regional languages.

If you're unsure whether to build something, ask: "Does it make the 3-minute demo of the P0 flow better?" If not, skip it.

---

## 1. What we are building

**Cura** is a voice-first clinical assistant for doctors in busy Indian OPDs and nurses in hospital wards. It runs on phones, tablets and clinic PCs. Speaking comes before typing: one large mic button, minimal navigation.

- **Doctors** talk to the patient normally (English, Hindi or Hinglish). Cura transcribes the consultation live and turns it into structured clinical notes and a prescription draft. The doctor reviews and approves it by voice ("Haan"). Doctors can also ask about history by voice, e.g. "How has BP changed over six months?", and get an answer with dates, sources and a chart.
- **Nurses** dictate vitals, symptoms, observations and medication updates ("Record BP 130 over 85, temperature 99, pulse 82"). Cura reads them back and saves them only after confirmation.

**Goal:** give doctors back the 20–30% of their time lost to documentation and searching records, so they keep eye contact with the patient instead of writing.

### Tech stack (changed on 28 Nov with the team's agreement; do not swap again without the team agreeing)
Cura is a **website** (no PWA install, no mobile or desktop app).
1. **Next.js (App Router) + React 19 + TypeScript strict**, Tailwind CSS v4. One app holds the UI and the server routes, so LLM keys stay on the server. Next.js here is newer than most training data: read the guide in `node_modules/next/dist/docs/` before using an API you are unsure of (see `AGENTS.md`).
2. Web Speech API `SpeechRecognition` (continuous, `interimResults: true`, `en-IN` / `hi-IN`) for live transcription, behind the `SttProvider` interface in `src/voice/stt.ts`; `SpeechSynthesis` for spoken replies
3. Server route `/api/structure` turns transcripts into structured JSON notes, using **only what was said**. It calls any OpenAI-compatible endpoint (`LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`; OpenRouter free models by default). **With no key it uses the simulated model** in `src/lib/llm/simulated.ts`, a deterministic Hinglish rule parser, and it falls back to that if the LLM call fails.
4. Whatever proposes the note, the same **grounding + safety layer** runs after it (`src/lib/llm/structure.ts`, `src/lib/safety/policy.ts`): note lines and medicines with no supporting transcript line are dropped, sound-alikes and dose gaps become questions. Never bypass it.
5. IndexedDB via Dexie for storage (`src/lib/db/`); Zustand for the voice session state; zod for validating LLM output; Recharts for charts; Vitest for unit tests
6. Anything the browser can't do (noise suppression, speaker detection, server sync) is **simulated** or heuristic
7. **Docker Compose** to run it: `docker compose up` serves the built app on port **3000** (required by the hackathon, see section 0.1)

### Screens
1. **Patient dashboard**: today's patients, search, latest vitals, alerts
2. **Live consultation**: big mic, streaming transcript, notes building alongside
3. **Prescription review and approval**: medicines, doses, flags, Approve button
4. **Patient history**: timeline, reports, trend charts
5. **Nurse observations + audit log**

### The voice flow (demo script, build toward this)
1. **Wake:** tap the mic or say "Hey Cura". A chime plays and the mic pulses.
2. **Open patient:** "Hey Cura, open Ramesh Sharma" → "Ramesh Sharma, 54, male. Correct?" If there are duplicates: "Two patients named Ramesh Sharma. Age or patient ID?"
3. **Start consultation:** "Consultation started. I'm listening." Live transcript: interim words in grey, final words in black, auto-scroll, each line labelled Doctor / Patient / Unclear. If a later statement changes an earlier fact ("fever 5 days" after "3 days"), update that draft field, highlight it and log the old value. Medicine changes still need confirmation.
4. **End consultation:** "Notes ready. Two medicines drafted. Review now?" Structure: chief complaint, symptoms, history, examination, diagnosis *as stated*, treatment plan, follow-up. "Bukhar teen din se hai, body ache, no cough" → "Fever for 3 days, myalgia, no cough."
5. **Edit by voice:** "Change dose to 500 mg" → read back "Augmentin 625 mg, twice daily, five days. Confirm?" → "Haan" → "Saved."
6. **History:** "How has BP changed over six months?" → "BP rose from 128/82 in May to 142/90 in October. Chart on screen," with dates and source reports. If the data is missing: "Not found in records."
7. **Nurse:** "Record BP 130 over 85, temperature 99, pulse 82" → "Noted: BP 130/85 mmHg, temperature 99°F, pulse 82 per minute. Confirm?"
8. **Hands-free commands:** Next patient, Repeat that, Confirm/Haan, Cancel/Nahi, Undo, Pause, Resume, Save, Print prescription, Read in Hindi. Each one gets a one-line acknowledgement ("Undone: dose change.").

### UI requirements
- Final transcript text appears within 1.5 s of speech ending.
- Highlight medical terms. Show words below 80% confidence in **amber**. Emphasise drug names and doses.
- Always show the current state: listening, processing, awaiting confirmation, saved, offline, pending sync.
- Cura's spoken and on-screen replies are **short**, in the user's preferred language.
- Every important action has a voice equivalent. Touch is the fallback, not the main path.
- 5 mock patients in local JSON, with 6 months of English and Hindi records. Include two patients named Ramesh Sharma for the duplicate flow.
- Role-based access: doctor vs nurse.

### Language handling
- English, Hindi and Hinglish (expandable later to Tamil, Telugu, Bengali, Marathi). Users switch language mid-sentence: "Patient ko Dolo 650 TDS dena hai" must work without forcing one language.
- Keep English medical terms as they are. Offer Hindi in Roman or Devanagari script.
- Know Indian medical vocabulary: CBC, LFT, KFT, HbA1c, ECG; BP, HR, SpO2, OD, BD, TDS; Dolo 650, Pantop, Augmentin, metformin, etc.
- Remove filler words. Keep a personal medical dictionary per user, and update it only with the user's permission.

---

## 2. Safety rules (non-negotiable, applies to every feature)

These are the product's core promise. Never write code that breaks them, even for a quick demo.

1. **Cura never diagnoses, never prescribes, never invents.** Notes contain only what was said. The diagnosis field is "as stated by the doctor".
2. **No medicine, dose or vital is saved without a spoken read-back and explicit confirmation** ("Haan" / "Confirm" / tap).
3. **Unanswered confirmations stay unsaved.** After 10 s of silence, show "Awaiting confirmation". Never auto-confirm.
4. **Never silently substitute sound-alike drugs** (Losar/Lasix, metformin/metoprolol). Ask: "Did you say Losar or Lasix?"
5. **Flag ambiguous doses, decimals, units and frequencies** for confirmation (5 mg vs 50 mg, 0.5 vs 5).
6. **Patient records may help recognition but are never proof of what was said.**
7. **Approved records are read-only** unless the clinician explicitly authorises an edit. Every change goes to the audit log.
8. **Side conversations** (the doctor turns to a nurse or another patient) are labelled "Side conversation" and kept out of this patient's notes.
9. **Never lose clinical data.** Work offline-first. Writes go to IndexedDB and the sync queue. A sync conflict keeps both versions and never overwrites.
10. **Ask to repeat only the uncertain part** ("Please repeat the dose"), not the whole sentence.

---

## 3. Multi-person git workflow (MANDATORY)

Three Claude Code sessions are pushing to `main` at the same time. Follow this exactly.

### 3.1 Start of every session
```bash
git pull --rebase --autostash
npm install            # only if package.json / package-lock.json changed in the pull
```
Then read `git log --oneline -15` to see what teammates did since your last session, and re-read this file if it changed.

### 3.2 Before starting ANY task
1. `git pull --rebase --autostash`
2. Check that nobody else is already working on it (see section 4, "Who owns what"). If the task touches a teammate's area, say so to your user before you start.

### 3.3 While working: small commits, push immediately
- Work directly on `main`. This is rapid prototyping; feature branches add merge overhead we don't need. A risky experiment that might break the app is the exception: use a branch `feat/<name>`, then merge it back fast.
- **Commit every working increment** (roughly every 15–30 min, or after each sub-feature). Small commits make conflicts small.
- **Push right after every commit.** Unpushed work is invisible to teammates and guarantees bigger conflicts later.
- The sync loop to run every time:
  ```bash
  git add <specific files>          # never `git add -A` blindly; check `git status` first
  git commit -m "area: short description"
  git pull --rebase --autostash
  npm run build                     # must pass before pushing (use typecheck/lint too once they exist)
  git push
  ```
- If `git push` is rejected (a teammate pushed first): `git pull --rebase --autostash`, re-run the build, push again. Repeat until it goes through. **Never force-push.**
- Commit message format: `area: what changed`, e.g. `voice: add whisper mode`, `rx: flag sound-alike drugs`, `history: BP trend chart`, `fix: build error after merge`. No AI attribution trailers or footers.

### 3.4 Resolving merge conflicts yourself
Teammates are busy. **Resolve minor conflicts on your own without asking**, then build, then push. Rules:

| Conflict type | What to do |
|---|---|
| Both sides added different lines (imports, routes, list items, exports, CSS classes, mock data entries, deps) | **Keep both.** Union them, remove duplicates. |
| `package.json` dependencies | Union of both sides. If the same package has two versions, take the higher one. |
| `package-lock.json` | Never hand-merge it. Resolve `package.json` first, then take either side of the lockfile (e.g. `git checkout --ours package-lock.json`), run `npm install` to regenerate it, then `git add package-lock.json`. |
| Formatting / whitespace only | Take upstream's version. |
| Docs / task notes | Union both sides. |
| A teammate's file you only touched slightly | Keep their version and re-apply your small change on top. |
| Same function changed differently on both sides | Read both. If the intent is clearly compatible, merge the logic by hand. If you're unsure, **stop and ask your user**, and show both versions. |
| Shared types / DB schema conflict | Merge so that both sides' fields exist. Never delete a field a teammate added. |
| Teammate deleted something you changed (or the other way round) | **Ask your user.** Don't silently resurrect or delete it. |

During a rebase: resolve → `git add <file>` → `git rebase --continue`. If a rebase becomes a mess, `git rebase --abort` and try again with `git pull --no-rebase` (a merge commit is fine).

**After every conflict resolution:** run the build. If it fails because of the merge (missing import, renamed symbol, duplicate declaration), fix it. That counts as part of the resolution. Then tell your user in one line what you resolved, e.g. "Merged routes: kept both your History route and Dev B's Review route."

### 3.5 Never do this
- `git push --force` / `--force-with-lease` on `main`
- `git reset --hard` on commits that are already pushed, or `git commit --amend` on pushed commits
- `git rebase -i` on pushed history
- Delete, rename or move a teammate's files or folders without asking
- Reformat or "clean up" files you don't own (it creates conflicts for nothing)
- Mass renames, project-wide find/replace, or auto-fixing lint across the whole repo
- Upgrade major versions of dependencies, run `npm audit fix --force`, or swap libraries
- Commit `node_modules/`, `dist/`, `.env*` files or real API keys
- Leave `main` broken. If you pushed something that breaks the build, fixing it is your top priority.

### 3.6 If a pull breaks the app
1. Run the build and read the error.
2. A trivial break (missing import, typo, type mismatch at the seam between two features): fix it, commit as `fix: ...`, push.
3. A teammate's feature is fundamentally broken: don't rewrite it. Tell your user what's broken and in which file, so they can ping the owner.

---

## 4. Avoiding conflicts in the first place

### 4.1 Who owns what
To keep three sessions from editing the same files, split the work by **area**. Agree on names in the team chat, then write them here in the first commit after the split:

| Area | Owner | Covers |
|---|---|---|
| **A: Voice engine** (`src/voice/`, `src/components/MicDock.tsx`, `src/app/nurse/`, `src/lib/vitals/`) | _TBD_ | Speech recognition wrapper, wake word, chime, SpeechSynthesis replies, command grammar (Hinglish yes/no, undo, pause...), confirmation with 10 s timeout, medical vocabulary + sound-alike list, mic button, live transcript component, nurse screen (vitals parsing + read-back) |
| **B: Consultation + prescription** (`src/app/consult/`, `src/app/review/`, `src/app/api/`, `src/lib/llm/`, `src/lib/safety/`, `src/components/NotePane.tsx`, `TranscriptTape.tsx`) | _TBD_ | Live consultation screen, transcript → LLM → structured note, prescription draft, medicine safety flags, voice edits + read-back, approval flow, print view |
| **C: Data + dashboard + history** (`src/lib/db/`, `src/lib/history/`, `src/data/`, `src/app/page.tsx`, `src/app/patients/`, `src/app/audit/`) | _TBD_ | Dexie schema, mock patient JSON, dashboard, patient history timeline, trend charts, history Q&A by voice, audit log, roles (doctor/nurse), offline + sync queue + badges, PWA setup |

- Work inside your own area's files. If you must change another area's file, keep the change **minimal**, commit it **separately** with a clear message, and push it **immediately**.
- **The project is already scaffolded** (Next.js + Tailwind + folder structure) and the first pass of every screen is built. Pull before writing any code. **Never re-run a scaffolder** (`create-next-app` etc.): `package.json` already exists.
- `src/voice/engine.ts` is the one place where voice, confirmation and saving meet, so all three areas touch it. Add your intent as its own function and one `case` line; do not reorder or reformat the file.

### 4.2 Shared files (merge hotspots)
These get touched by everyone. Handle them with extra care:
- **Shared types** (e.g. `src/types/`): only **add** fields, and make new fields **optional** so nobody else's code breaks. Never rename or remove a field without asking the team.
- **DB schema (Dexie):** never edit an existing `version(n)` block. Add a new `version(n+1)` block, because teammates' browsers already have the old schema.
- **Routes / navigation / app shell:** a screen is a folder under `src/app/` with a `page.tsx`; add one line to `NAV` in `src/components/AppShell.tsx`. Don't reorder or reformat.
- **Mock data (`src/data/seed.ts`):** append new records at the end and bump `SEED_VERSION`. Don't reorder or regenerate the whole file.
- **Vocabulary lists** (medicines, abbreviations, sound-alikes): append-only.
- **`package.json`:** when adding a dependency, put it in its own commit (`deps: add recharts`) and push right away so others pull it early. Mention it to your user so the team knows to run `npm install`.
- **`CLAUDE.md` / `README.md`:** small, focused edits only. Pull right before you edit and push right after.

### 4.3 Integrate through interfaces
Build against agreed contracts (shared types, the voice hook API, DB tables) rather than reaching into another area's internals. If you need something from another area that doesn't exist yet, **write a small stub with the agreed signature** and a `TODO(owner)` comment, so you're not blocked and the owner can fill it in.

---

## 5. Coding conventions
- TypeScript strict, functional React components with hooks, Tailwind utility classes (no separate CSS files unless needed).
- Path alias `@/` → `src/`.
- One screen per route folder in `src/app/` (`page.tsx`, with `"use client"` because every screen uses the mic and IndexedDB). Server routes in `src/app/api/`. Reusable UI goes in `src/components/`, voice code in `src/voice/`, data/LLM/safety in `src/lib/`, demo data and the drug list in `src/data/`, types in `src/types/`.
- Keep parsing and safety logic as **pure functions** (no React, no browser APIs) so they can be unit-tested; add a case to `src/lib/cura.test.ts` when you change one.
- Design tokens (colours, fonts) live in `src/app/globals.css`. Colour carries meaning: indigo accent = the mic and the primary action, green = confirmed and saved, amber = low confidence or awaiting an answer, red = safety flag. Don't use them decoratively, and always pair them with an icon or text. Read `DESIGN.md` (look and feel) and `PRODUCT.md` (who it is for) before changing UI.
- UI copy: short, plain, bilingual where it matters. Cura's spoken replies stay under ~12 words.
- Mobile-first layout. It has to work on a phone held in one hand and on a clinic PC.
- Accessibility: buttons have labels, live regions for transcript and replies, visible focus, large touch targets (the mic is at least 64 px).
- Every write of clinical data goes through `src/lib/db/repos.ts`, which requires a `Confirmation` where the safety rules need one, writes to IndexedDB and adds an audit-log entry. Don't call `db.<table>.put` for clinical data from a screen.
- No secrets in code. The LLM key goes in `.env` (gitignored) and is read **only on the server** (`src/lib/llm/client.ts`); never use a `NEXT_PUBLIC_` variable for a key. Commit only `.env.example`. With no key, the app should fall back to a simulated LLM so the demo still runs offline, and show a small "key not set" note where relevant. **Missing env vars must never crash startup** (a judging requirement).
- When you add a new environment variable, add it to `.env.example` **and** `docker-compose.yml` in the same commit.
- Speech recognition works only in Chrome/Edge, on `localhost` or HTTPS. Typed input (the box in the mic dock) goes through the same `handleUtterance()` pipeline as speech; keep it that way, for demos, testing and other browsers.
- During a consultation, commands must start with "Cura" ("Cura, end consultation"); everything else is transcript. Outside a consultation the prefix is optional.

## 6. Definition of done (per feature)
1. The voice path works, and the touch fallback works.
2. The safety rules in section 2 hold.
3. The build passes, and there are no console errors on the main flow.
4. It still starts with `docker compose up --build` and no `.env` (check this at least whenever Docker files, dependencies or env vars change).
5. Pulled, rebased and pushed, so `main` is green.
6. Tell your user in one line what's done and what's left.

## 7. Commands
```bash
npm install
npm run dev                  # http://localhost:3000 (use Chrome/Edge for the mic)
npm run test                 # unit tests for the grammar, safety layer and parsers
npm run typecheck
npm run build                # must pass before every push
docker compose up --build    # how the judges run it: http://localhost:3000, no .env needed
```

## 8. Final submission checklist (30 Nov, before 11:59 pm IST)
- [ ] Fresh clone in an empty folder → `docker compose up --build` → localhost:3000 shows Cura, with no `.env`
- [ ] The P0 voice flow works end to end in Chrome
- [ ] `.env.example` is complete, and no real keys are anywhere in the git history
- [ ] README explains how to run it and what the demo flow is
- [ ] Repo is public
- [ ] YouTube video (≤3 min, public or unlisted) and pitch deck PDF are ready; optional live link works
- [ ] One person submits for the whole team. Submit is final, so check everything first.
