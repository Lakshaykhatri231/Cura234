# Report: Cura

## Brief
`BRIEF.md` (verbatim). Build Cura, a premium voice-first clinical documentation website (`/`) and a working doctor's workspace (`/app`), in brief2motion site mode.

## Stack and style
- **Vite + React 19 + TypeScript + React Router.** **Motion for React** for interface motion and **GSAP ScrollTrigger** for the homepage's pinned four-step scene only. The router proposed GSAP + Lenis from "parallax / smooth scroll / timeline". The product is mostly interactive UI, so Motion leads, and Lenis is left out so scrolling stays the reader's.
- **Editorial minimalism on paper.** Paper and ink for the record, one turmeric "voice thread" for listening, four provenance colours for note sources. Self-hosted Newsreader, Hanken Grotesk, JetBrains Mono and Noto Sans Devanagari. Tokens in `tokens.json` (33/33 contrast pairs pass).

## Done when (from SPEC.md)
| # | Line | Proof |
|---|---|---|
| 1 | Hero line in one `<h1>`; speech-to-note loop runs and pauses | check_site "one `<h1>`" PASS on `/`; hero screenshots at 1440 and 390; Pause button (`aria-pressed`) |
| 2 | All homepage sections | Full-page shots; Records search filters events live |
| 3 | Overview with greeting, date, New consultation, search, 4 stats, continue banner, recents | Journey "Enter Cura opens overview" PASS; check_journeys `enter-workspace` PASS |
| 4 | Directory search and filters; Add patient | Journey: "Fatima" → 1 of 8; Has allergies → 5 of 8; empty form shows errors; new patient CUR-1111 created and opened |
| 5 | Profile, History Assistant chart, table and sources; 5 tabs | Journey: "How has BP changed?" answers with a chart and table; a source chip opens the Vitals tab; an unknown question answers "Not found in … records" |
| 6 | New consultation: choose or add patient, start | Journey PASS (CON-2002 created) |
| 7 | Live consultation: mic, Space, meter, language, speakers, editable lines, sample, facts, end, processing | Journey with a fake microphone: Space starts and pauses; meter reacts (bars to 0.14–0.22); typed line; Hinglish sample plays; penicillin allergy flagged live; line edit changes the plan; processing overlay; Hindi sample verified on a phone |
| 8 | Notes: 8 editable sections, 4 source labels, Generate prescription draft | Screenshot; journey edits a note and generates the draft |
| 9 | Rx: draft, view/edit, missing flags, allergy check, blocked approval, acknowledgement, confirmation | Journey: approval blocked with 4 failing checks → Augmentin removed, Pantoprazole dose added → still blocked until acknowledged → confirm dialog → approved |
| 10 | Final prescription: banner, letterhead, Print, PDF, back to profile; on timeline | Journey: banner PASS; `RX-3002-Ramesh-Sharma.pdf` downloaded (9.4 KB, text PDF); RX-3002 is on the timeline |
| 11 | Sidebar, demo indicator, doctor, reset, back to website, mobile nav, 404 | Shots at 1440 and 390; in-app and site 404 PASS; data persists after reload |
| 12 | Budgets | Table below |

## Checks (final run, `npm run build` then `vite preview`)
| Checker | Result |
|---|---|
| `check_site.mjs` (home + 8 workspace routes: frame time, overflow 1440/390/320, tap targets, reduced motion, JS off, contrast, focus, weight, console) | **PASS 212/212**. Desktop and phone p95 = 16.8 ms. Page weight 0.54 MiB per workspace page. 0 console errors in 28 runs. No third-party requests. |
| `check_plan.mjs` | **PASS 13/13** |
| `check_layout.mjs` (all routes, 320/390/768/1440) | **PASS 195, 0 fail, 21 review**. The reviews are line-length notes on list rows and timeline entries (short by design) and ellipsis-truncated rows. |
| `check_a11y.mjs` (axe-core 4.14.1 + keyboard walk to each primary action) | **PASS 36, 0 fail, 8 review**. axe could not decide contrast on the decorative DRAFT watermark and the translucent mobile nav. |
| `check_meta.mjs` | **PASS 55, 0 fail, 1 review** |
| `check_journeys.mjs` | **PASS 8/8** |
| `build_tokens.mjs` | **PASS 33/33** contrast pairs |
| Own end-to-end journey (Playwright, fake mic) | **22/22 PASS**, 0 console errors |

Fixed during checking: hero headline clipping; the case paper covering the transcript; grid tracks overflowing at 320–390 px; breadcrumb tap targets; dimmed "How it works" steps failing contrast; scrollable regions without keyboard access; `aria-label` on role-less spans. Also: Approve and Start buttons that keyboard users could not reach while blocked (now `aria-disabled` with an explanation), background content left reachable under modals (now `inert`), and a raster share image.

## Decisions
- Fictional doctor Dr. Kavya Menon, Neem Tree Family Clinic, Bengaluru; eight fictional patients with six months of vitals and labs. Seed dates are relative to first open.
- Seeded CON-2001 (Ramesh Sharma) is a prescription awaiting approval: it shows the allergy and missing-field flags straight away. CON-2000 (Sunita Verma) is still recording.
- The same sample visit exists in Hinglish, Hindi (Devanagari) and English. The extraction rules understand all three.
- Approval needs: dose, frequency and duration on every medicine; each allergy conflict removed, or overridden with a written reason; acknowledgement; a confirmation dialog.
- Component libraries (Magic UI number ticker, Animate UI sliding tabs, React Bits line reveal, Aceternity spotlight, 21st.dev command search) are used as references. The components were rebuilt locally on Motion and the project tokens, not installed.
- `routes.json` origin is `http://localhost:4173`. Change it before hosting so canonical and share URLs point at the real domain.

## Not verified
- Real speech recognition was not exercised by the automated runs (headless Chrome has no speech service). The mic level was tested with Chrome's fake audio device. Try live speech in Chrome or Edge.
- No second human design review and no screen-reader pass.
- Print layout was not printed to paper; the print stylesheet isolates the letterhead.

## Credits and licences
All visuals are drawn in code for this project (`ASSETS.json`). Fonts: Newsreader, Hanken Grotesk, JetBrains Mono, Noto Sans Devanagari (SIL OFL 1.1, self-hosted via Fontsource). Libraries: React, React Router, Motion, Zustand, Tailwind CSS, jsPDF (MIT); Lucide (ISC); GSAP 3 (GSAP Standard "no charge" licence, commercial use allowed). Fictional data only: not for clinical use.
