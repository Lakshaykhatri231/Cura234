# Design: Cura

## The visual idea
**A spoken thread becomes a ruled page.** An Indian OPD still runs on the case paper and the Rx pad. Cura's whole job is to turn a warm, untidy, bilingual conversation into that precise page. So the product has two materials: **paper and ink** (the record: warm off-white, ruled hairlines, deep green-black ink, margin labels) and **one turmeric voice thread** (the conversation: a single ochre line that is the waveform in the hero, the progress rail in "How it works" and the live level meter in the consultation). Wherever the thread touches the paper, words become structured.

## The one memorable thing
The **voice thread**: one continuous ochre line. In the hero it carries Hinglish phrases that detach and settle into the case paper's labelled fields. In the workspace it is the microphone's live level, the only ochre on the screen, so ochre always means "listening".

## Type
- **Newsreader** (variable serif, optical sizes): display and page titles only: the hero, section headings, the doctor's greeting, patient names, the prescription letterhead. The calm, editorial voice of a well-set medical journal.
- **Hanken Grotesk** (variable sans): all interface and body text. Neutral, slightly humanist, crisp at 13 to 15 px.
- **JetBrains Mono**: patient IDs, doses, vitals, times: anything a clinician reads digit by digit (0/O, 1/l).
- **Noto Sans Devanagari**: Hindi text, loaded by unicode-range only when Devanagari appears.
- Scale (tokens.json): caption 13, body 15 (workspace) / 17 (homepage lead), page 28 to 38, section 24 to 36, display 44 to 96. Headings 1.15, display 0.98, body 1.55.

## Grid and spacing
- Homepage: 12 columns at 1440 (gutter 32), 4 on a phone (gutter 16); side margins clamp(18px, 5vw, 72px). Sections alternate between paper and night bands; never two identical layouts in a row.
- Workspace: 232 px sidebar rail + fluid content (max 1240). Two-pane where the task is two-sided (live consultation: transcript | extracted facts + patient context; prescription: Rx sheet | validation rail). Rows, not card grids, for lists of patients, medicines and events.
- Spacing scale 4, 8, 12, 16, 24, 32, 48, 64, 96.

## Colour roles
- Paper canvas `#f6f4ee`, raised sheet `#fbfaf7`, quiet band `#eeebe2`, hairlines `#e2ddd0`.
- Ink `#121d1a`, secondary `#34413c`, quiet `#525e59` (all AA on every paper).
- **Pine `#1d5444`**: the one action colour (primary buttons, focus, selected nav).
- **Turmeric `#b07508`**: voice only (mic, level meter, thread, live dot). Never a button.
- Source states, each with text plus a shape so colour is never alone:
  - From consultation: pine on pine-100, solid dot.
  - From records: slate `#384a78` on slate-100, square.
  - Needs review: turmeric-700 on turmeric-100, half-filled dot.
  - Missing: clay `#a2331f` on clay-100, hollow dashed ring.
- Night `#0c1714`: homepage stage bands (demo, how it works, CTA) with mist text.

## Surfaces and depth
Flat paper with 1 px hairlines; depth only where an object really is lifted: the case-paper demo, modals and the prescription sheet (soft two-layer shadow, no glow). Radius 10 controls, 14 cards, 20 sheets. No glass, no decorative gradients.

## Imagery
No photographs and no stock doctors. Drawn in code: the logo mark (a thread folding into a page corner), ruled-paper textures, waveforms, charts with labelled axes.

## Components (inspiration sources, rebuilt in our tokens)
- Number ticker (Magic UI) → dashboard statistics.
- Sliding tab highlight (Animate UI) → profile tabs, capability selector.
- Split text line reveal (React Bits) → hero headline.
- Spotlight border on hover (Aceternity) → capability preview frame only.
- Command-style search (21st.dev) → overview patient search.
All rebuilt locally with Motion so they share one easing set and respect reduced motion.

## Anti-references
Teal-and-white hospital templates, stethoscope stock photos, purple AI gradients, glowing orbs, four identical stat cards with sparklines, chat bubbles for the transcript.
