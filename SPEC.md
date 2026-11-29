# Spec: Cura

## Stack and style
- **Stack: Vite + React 19 + TypeScript + React Router; Motion for React for interface motion; GSAP ScrollTrigger for the homepage pinned scene and parallax.** The router proposed GSAP + Lenis from "parallax", "smooth scroll", "timeline". The brief is mostly a React product UI (forms, lists, tabs, modals, live audio), so Motion for React leads and GSAP is used only where scroll is the clock. No Lenis: scroll stays the reader's. Built to `site/` as a single-page app, with a per-route `index.html` copy so each route loads directly.
- **Style: editorial minimalism on paper** (minimalism page plus editorial type). Brand tokens from `tokens.json` replace the style's greys: paper, ink, pine, one turmeric voice accent.

## Design plan
DESIGN.md. Palette pairs checked by build_tokens (33/33 PASS). The memorable element: the turmeric voice thread.

## Motion plan
MOTION.md. On load: hero line rise, speech-to-note loop. On scroll: reveals, parallax, pinned 4-step scene. On input: tabs, modals, filters, mic, meter, transcript, validation, approval.

## Copy
CONTENT.md. Everything outside the brief's own words is DRAFTED. No invented proof.

## Decisions
- Fictional doctor **Dr. Kavya Menon**, fictional **Neem Tree Family Clinic, Bengaluru**, registration "DEMO-48213". Eight fictional patients.
- Demo data persists in localStorage (`cura.demo.v1`); Reset demo data restores the seed.
- Speech: Web Speech API (`en-IN` for English and Hinglish, `hi-IN` for Hindi) when the browser has it; the mic always drives the meter, and lines can be typed. Extraction, note drafting and processing are simulated rules, labelled "Simulated" in the UI.
- Approval requires: every medicine has dose, frequency and duration; every allergy conflict removed or overridden with a written reason; the acknowledgement ticked; a confirmation dialog.
- Download PDF uses jsPDF, loaded only when pressed. Print uses a print stylesheet.
- Magic UI, Animate UI, React Bits, Aceternity and 21st.dev are used as references: the components are rebuilt here with Motion and the project tokens, so they share easing and reduced-motion handling and add no dependencies.

## Done when
1. `/` shows the hero line in one `<h1>`; the speech-to-note loop runs and pauses (shots home-1440, home-390).
2. Capabilities, How it works (4 steps), Records (search filters events), Safety, About, CTA, footer present (full-page shots).
3. Enter Cura opens `/app` with greeting, date, New consultation, search, 4 stats, continue banner, recent patients and consultations.
4. `/app/patients`: search "Fatima", condition and allergy filters narrow the list; Add patient creates a patient with a new ID.
5. Patient profile: info, allergies, medicines, vitals, Start consultation; History Assistant answers "BP trend" with chart, table and clickable sources; five tabs switch.
6. New consultation: choose or add a patient; Start consultation opens the live page.
7. Live consultation: mic + space bar toggles recording, meter moves with real input, language selector, speaker tags, editable lines, sample Hinglish demo plays and facts appear; End consultation shows processing then notes.
8. Notes: eight editable sections with the four source labels; Generate prescription draft.
9. Prescription: draft status, view/edit, missing-field and allergy flags, approval blocked until resolved; acknowledgement + confirmation; Approve creates `/app/prescriptions/:id`.
10. Final prescription: success banner, letterhead, details, Print, Download PDF (a file downloads), Back to patient profile; the prescription is on the patient's timeline.
11. Sidebar, demo indicator, doctor name, reset, back to website, mobile nav, 404 page (shots at 390).
12. check_site: no sideways scroll at 1440/390/320, tap targets ≥ 24 px, reduced motion, no-JS reads, AA contrast, 0 console errors, ≤ 1.5 MiB per page.
