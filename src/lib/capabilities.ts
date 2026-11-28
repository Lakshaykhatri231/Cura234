// What is real, what is simulated and what is hardcoded in this prototype.
// Shown in the Dev panel so nobody has to guess.

export type CapStatus = "Real" | "Real with fallback" | "Simulated" | "Partly simulated" | "Hardcoded";

export const CAPABILITIES: { name: string; status: CapStatus; how: string }[] = [
  { name: "Live speech-to-text (en-IN, hi-IN)", status: "Real", how: "Web Speech API in Chrome/Edge. Chrome sends audio to a server, so it needs internet." },
  { name: "Spoken replies", status: "Real", how: "speechSynthesis with an en-IN or hi-IN voice. Every reply is also a caption." },
  { name: "Wake chime and ticks", status: "Real", how: "Web Audio sine tones, no audio files." },
  { name: "Mic level ring and voice activity", status: "Real", how: "getUserMedia + AnalyserNode RMS." },
  { name: "Notes structuring", status: "Real with fallback", how: "LLM through /api/structure when a key is set. Otherwise, or after a 6 s timeout, a deterministic rule parser." },
  { name: "Grounding validator + medicine safety", status: "Real", how: "Code that runs after any model: items with no supporting transcript line are dropped." },
  { name: "Command grammar", status: "Real", how: "Deterministic rules. No LLM in the command path." },
  { name: "Fact-change detection in a consultation", status: "Real", how: "Rule-based: durations and vitals. Medicine changes always wait for confirmation." },
  { name: "Hindi / Hinglish to English clinical terms", status: "Real", how: "Lexicon pass, plus the LLM when a key is set." },
  { name: "\"Hey Cura\" wake word", status: "Simulated", how: "Matched in the recogniser's transcript. A real product needs an on-device wake-word model." },
  { name: "Speaker labels", status: "Simulated", how: "Scripted in Demo mode, turn heuristics in Live mode, tap a label to correct it." },
  { name: "Per-word confidence", status: "Simulated", how: "The browser gives one number per result at most. Per-word values come from lexicon heuristics." },
  { name: "Noise suppression", status: "Partly simulated", how: "Applied to the meter stream. The recogniser uses the browser's own capture." },
  { name: "Side-conversation detection", status: "Partly simulated", how: "Voice command or button, plus a hint from words like Sister / bed N." },
  { name: "Offline queue and sync conflicts", status: "Partly simulated", how: "Real IndexedDB queue. The server is simulated, with one seeded conflict." },
  { name: "Whisper mode", status: "Real", how: "Captions only, haptic tick, lower voice-activity threshold, dimmer screen." },
  { name: "Print prescription", status: "Real", how: "window.print() with an A5 print stylesheet." },
  { name: "Tamil, Telugu, Bengali, Marathi", status: "Hardcoded", how: "Shown as Coming soon." },
  { name: "Sign-in", status: "Hardcoded", how: "Role picker and a mock 4-digit PIN. Any PIN works." },
];
