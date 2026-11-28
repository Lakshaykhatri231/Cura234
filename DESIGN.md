# Cura: design system

The tokens live in `src/app/globals.css`. This file says how to use them.

## Principles
1. **The mic is the product.** One primary action per screen. Everything else is secondary.
2. **Show understanding, not activity.** No decorative "thinking" loops. Show what was heard,
   what was understood, and what needs a decision.
3. **Uncertainty is visible.** Low confidence, ambiguity and pending confirmation each have a
   distinct treatment that never relies on colour alone.
4. **Read at arm's length.** Large type, high contrast, generous targets (gloves).
5. **Bilingual by construction.** Cura's replies exist in English, Hinglish (Roman) and Hindi
   (Devanagari). Layouts tolerate 30% longer Devanagari strings.

## Colour: "Signal" (28 Nov redesign)
**Light warm paper by default** with a fine dot grid, one deep **teal** accent (hue 192) and
`--saffron` as decoration only (orb rim, brand mark, demo bar), never a state. A graphite **night**
theme (`[data-theme="night"]`) is a setting for dim wards. OKLCH only. No violet.
Compact by design: 15px root, 12.6–33px type scale, 40px buttons (44px on touch), 16px panel radius.
Copy is short: one line under a heading at most; hints live in the dock chips, not in paragraphs.

| Token | Use |
|---|---|
| `--bg`, `--surface`, `--surface-2`, `--surface-3`, `--line`, `--line-2` | page, raised surface, quiet band, rules (lines are translucent) |
| `--paper`, `--paper-ink` | the printed-prescription slip, light in both themes |
| `--ink`, `--ink-2` | final transcript and body text; secondary text (≥4.5:1) |
| `--ink-interim` | interim transcript (grey) |
| `--accent`, `--accent-soft` | the mic, the primary action, focus, selected state |
| `--amber-bg`, `--amber-ink` | low-confidence words; awaiting confirmation |
| `--danger`, `--danger-soft` | safety flags, sound-alike checks, conflicts |
| `--ok`, `--ok-soft` | saved / approved, always with a tick |

Utilities: `.panel` (raised card, 22px radius), `.glass` (header and mic dock only), `.field`
(inputs), `.label` (mono kicker). Shared pieces: `Pipeline`/`PipelineStrip` (the seven stages with
live numbers), `FreqGlyph`/`DurationStrip` (TDS → 1-1-1 slots, days as ticks), `VoiceOrb` (three.js,
one WebGL context, CSS fallback on software rendering), transcript **X-ray** (word tags).

## Typography
- UI and Latin text: **Anek Latin** (variable). Hindi: **Anek Devanagari**. Self-hosted through Fontsource.
- Display accents (landing and greetings only): **Instrument Serif** italic, one phrase at a time.
- Doses, vitals, IDs, times: **IBM Plex Mono** with tabular numerals, so 0/O and 1/l never get confused.
- Fixed rem scale: 14 / 16 / 18 (body) / 20 (transcript) / 24 / 32 / 44.
- Line-height 1.5 body, 1.2 headings. Devanagari gets more line-height and is never letter-spaced.
- Never italics for emphasis in clinical content. Use weight.

## Space and layout
- 4px base; steps 4/8/12/16/24/32/48/64. Vary spacing to group; don't space everything evenly.
- Touch targets at least 48×48px. Mic: 112px tablet, 96px phone, 88px PC.
- No cards inside cards. Group with rules, whitespace and alignment. A container must earn its border.
- Left-aligned text, asymmetric two-pane layouts. No centred paragraphs.
- Lists of patients, medicines and audit entries are rows, not card grids.

## Motion
- Ease-out exponential (`cubic-bezier(0.16, 1, 0.3, 1)`). GSAP for entrances (`useGSAP`, wrapped in
  `matchMedia("(prefers-reduced-motion: no-preference)")`). Buttons and rows lift 1px on hover.
- The mic ring is **driven by the live input level**, not a looping pulse. Silence = a still ring.
- A changed field flashes `--accent-soft` for 600ms once, then keeps a "was 3 days" tag.
- `prefers-reduced-motion`: the level ring becomes a static 5-bar meter and flashes are dropped.

## Transcript treatments (never colour alone)
| Thing | Treatment |
|---|---|
| Interim text | `--ink-interim`, replaced in place |
| Medical term | medium weight + dotted accent underline, expansion on hover |
| Drug name | semibold |
| Dose, strength, frequency, duration | IBM Plex Mono, semibold, tabular numerals |
| Word under the confidence threshold | amber background + wavy underline; tap for alternatives or to type a correction |
| Side conversation | indented band, muted ink, "Side conversation · not in notes" label |
| Speaker | small-caps text label (Doctor / Patient / Nurse / Unclear), tap to change |

## Iconography
One stroke set (Lucide), 1.75px stroke. A state icon is always paired with a text label.

## Bans
Gradient text · violet or purple · glass anywhere but the header and dock · more than one WebGL
orb on screen · decorative sparklines · chat bubbles for the transcript · typing dots ·
scroll-jacking · pure black or white · grey text on coloured backgrounds ·
placeholder-only form labels · every button primary · generic buttons ("Submit", "Continue", "OK").
Buttons name the outcome: "Approve prescription", "Confirm vitals", "Discard change".
Status text never says "AI".
