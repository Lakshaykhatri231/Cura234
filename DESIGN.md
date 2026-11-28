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

## Colour: restrained
Tinted neutrals plus one accent (at most ~10% of any screen). OKLCH only. No pure black or white.
Neutrals carry a little chroma toward the brand hue (272, a deep ink indigo). The accent is used
solid, never as a gradient.

| Token | Use |
|---|---|
| `--bg`, `--surface`, `--surface-2`, `--line` | page, raised surface, quiet band, rules |
| `--ink`, `--ink-2` | final transcript and body text; secondary text (≥4.5:1) |
| `--ink-interim` | interim transcript (grey) |
| `--accent`, `--accent-soft` | the mic, the primary action, focus, selected state |
| `--amber-bg`, `--amber-ink` | low-confidence words; awaiting confirmation |
| `--danger`, `--danger-soft` | safety flags, sound-alike checks, conflicts |
| `--ok`, `--ok-soft` | saved / approved, always with a tick |

Dark theme = "Night ward" (`[data-theme="night"]`, voice: "Night mode"). Surfaces lighten as
they rise, body weight drops one step, accent chroma is reduced.

## Typography
- UI and Latin text: **Anek Latin** (variable). Hindi: **Anek Devanagari**. Self-hosted through Fontsource.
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
- Ease-out exponential (`cubic-bezier(0.16, 1, 0.3, 1)`), 120–240ms. No bounce, no hover lift.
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
Gradient text · purple-to-blue gradients · glassmorphism · glowing orbs or sparkles ·
side-stripe accent borders · nested cards · icon+heading+text card grids · hero-metric blocks ·
decorative sparklines · chat bubbles for the transcript · typing dots or pulsing "thinking"
indicators · bounce or elastic easing · pure black or white · grey text on coloured backgrounds ·
placeholder-only form labels · every button primary · generic buttons ("Submit", "Continue", "OK").
Buttons name the outcome: "Approve prescription", "Confirm vitals", "Discard change".
Status text never says "AI".
