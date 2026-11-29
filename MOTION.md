# Motion: Cura

Eases from tokens: **out** `cubic-bezier(.16,1,.3,1)` (arrivals), **settle** `(.33,1,.68,1)` (small entrances), **in** `(.32,0,.67,0)` (exits), **move** `(.45,0,.55,1)` (repositioning). Springs only for things that re-target (tab highlight, layout reflow): stiffness 420, damping 38, no visible overshoot. Motion for React everywhere in the app under `<MotionConfig reducedMotion="user">`; GSAP + ScrollTrigger only for the homepage pinned scene and parallax, inside `gsap.matchMedia('(prefers-reduced-motion: no-preference)')`.

| Movement | Intent | Trigger | States (start, end) | Interruption | Reduced-motion form | Pattern page |
|---|---|---|---|---|---|---|
| Hero headline line rise | Land the promise first | load +120 ms, 900 ms, 90 ms stagger | lines 105% below a mask → in place | finishes | set at once | hero-load-sequence, text-line-reveal |
| Hero speech-to-note loop | The product in 12 s: Hinglish words become note fields | load +700 ms; loops; Pause/Play button | transcript lines type word by word; tagged phrases lift into the case paper fields | Pause holds the current state; pauses off screen | finished transcript and filled note | shared-element-morph, word-by-word-read |
| Hero parallax | Depth between paper and thread | scroll, scrubbed, ±40 px | ruled paper drifts slower than content | scroll-owned | none | parallax-depth |
| Section reveals | Cue each section once | 20% in view, once; 500-700 ms, direction varies | 16-24 px offset, 0 opacity → rest | none | visible, no travel | reveal |
| Capability selector | Which capability the preview shows | click / arrow keys | highlight springs to tab; preview crossfade + 8 px rise, 300 in / 160 out | re-targets | instant swap | layout-reorder |
| How it works pinned scene (≥1024 px) | The 4-step sequence on one changing page | scroll, pinned ~300% viewport, scrubbed | waveform → lines file into sections → flags → approved stamp | scroll-owned; rail shows step | four static steps | pinned-scene-scrub, step-scrollytelling |
| Timeline search | Which events match | typing | non-matching rows collapse (layout), term highlighted | re-targets per keystroke | instant | layout-reorder |
| Route change (workspace) | Confirm a new place without delay | navigation | page fades in 240 ms with 6 px rise | next navigation cancels | opacity only | page-transition |
| Stat numbers | Draw the eye to today's counts once | mount, 900 ms | 0 → value | none | final value | number-counter |
| Tabs (profile) | Which panel is open | click / arrows | underline springs; panel crossfade 220/140 ms | re-targets | instant | layout-reorder |
| Modal | Where it is, that it is on top | open/close | backdrop 200 ms; sheet .97 + 8 px → 1, 280 ms; exit 160 ms ease-in | Esc closes | opacity only | none |
| Mic button | Listening, and how loud | per frame while recording | ring scale 1 → 1 + level×0.35 from real RMS; silence = still | stops on pause | static ring + "Recording" | none |
| Level meter (thread) | The mic hears you | per frame while recording | bars scaleY from analyser data | stops on pause / hidden tab | static | none |
| Transcript lines | Progressive appearance | new result | words fade-rise 6 px, 35 ms stagger | instant if many | at once | word-by-word-read |
| Extracted facts | Facts appear as spoken | rule match on a new line | chip slides in 10 px, 320 ms | none | at once | none |
| Processing progress | The (simulated) steps, honestly | End consultation | 5 steps tick over ~3 s; bar fills | none | ticks, no travel | none |
| Validation rail | Checks running and result | Rx mount and every edit | pending → pass tick / fail ring, 60 ms stagger | re-runs on edit | result only | none |
| Safety flag | Attention, once | flag appears | clay bar grows 300 ms; no shake, no loop | none | appears | none |
| Draft → approved | Unmistakable change of state | Confirm approval | DRAFT watermark fades; APPROVED stamp 1.12 → 1, 420 ms; sheet edge turns pine | none | stamp appears | none |
| Success banner | Confirm the save | mount | slides down 12 px; tick draws (measured stroke) 500 ms | dismissible | appears drawn | svg-line-draw |
| Buttons and rows | Feedback to input | hover / press | bg 140 ms; press scale .98, 100 ms; arrow nudges 3 px | instant | colour only | none |
