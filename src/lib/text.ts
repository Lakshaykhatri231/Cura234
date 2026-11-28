// Small text helpers shared by the voice grammar, the simulated structurer
// and the safety layer. Pure functions only.

const DEVANAGARI_DIGITS = "०१२३४५६७८९";

/** Lowercase, Devanagari digits to ASCII, punctuation to spaces, single spaces. */
export function normalise(input: string): string {
  let s = input.toLowerCase();
  s = s.replace(/[०-९]/g, (d) => String(DEVANAGARI_DIGITS.indexOf(d)));
  // Keep "/" and "." between digits (130/85, 0.5); drop other punctuation.
  s = s.replace(/(\d)\s*\/\s*(\d)/g, "$1/$2");
  s = s.replace(/[“”"'‘’`!?;:()\[\]{}|।]/g, " ");
  s = s.replace(/,/g, " , ");
  s = s.replace(/(?<!\d)\.(?!\d)/g, " ");
  s = s.replace(/\.(?=\s|$)/g, " ");
  return s.replace(/\s+/g, " ").trim();
}

const NUMBER_WORDS: Record<string, number> = {
  // English
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fourteen: 14, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, ninety: 90,
  a: 1, an: 1,
  // Hindi, Roman
  ek: 1, do: 2, teen: 3, tin: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, che: 6, chhah: 6, chheh: 6,
  saat: 7, sat: 7, aath: 8, ath: 8, nau: 9, das: 10, gyarah: 11, barah: 12, pandrah: 15, bees: 20, tees: 30,
  // Hindi, Devanagari
  "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पांच": 5, "पाँच": 5, "छह": 6, "छः": 6, "छे": 6, "सात": 7, "आठ": 8,
  "नौ": 9, "दस": 10, "पंद्रह": 15, "बीस": 20, "तीस": 30,
};

/** "3" → 3, "teen" → 3, "तीन" → 3, otherwise null. */
export function parseNumberToken(token: string): number | null {
  if (/^\d+(\.\d+)?$/.test(token)) return Number(token);
  const n = NUMBER_WORDS[token];
  return n === undefined ? null : n;
}

const UNIT_WORDS: Record<string, string> = {
  din: "day", day: "day", days: "day", dino: "day", dinon: "day", "दिन": "day", "दिनों": "day",
  hafta: "week", hafte: "week", week: "week", weeks: "week", "हफ्ता": "week", "हफ्ते": "week", "सप्ताह": "week",
  mahina: "month", mahine: "month", month: "month", months: "month", "महीना": "month", "महीने": "month",
  saal: "year", year: "year", years: "year", "साल": "year",
  ghanta: "hour", ghante: "hour", hour: "hour", hours: "hour", "घंटे": "hour",
};

export interface Duration {
  count: number;
  unit: string; // day | week | month | year | hour
  text: string; // "3 days"
}

/** Finds the first "<number> <time unit>" in already-normalised text. */
export function findDuration(norm: string): Duration | null {
  const tokens = norm.split(" ");
  for (let i = 0; i < tokens.length - 1; i++) {
    const n = parseNumberToken(tokens[i]);
    const unit = UNIT_WORDS[tokens[i + 1]];
    if (n !== null && unit) {
      return { count: n, unit, text: `${n} ${unit}${n === 1 ? "" : "s"}` };
    }
  }
  return null;
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    prev = cur;
  }
  return prev[n];
}

/** True when `phrase` appears in `norm` on word boundaries. */
export function hasPhrase(norm: string, phrase: string): boolean {
  return (` ${norm} `).includes(` ${phrase} `);
}

export function hasAny(norm: string, phrases: string[]): boolean {
  return phrases.some((p) => hasPhrase(norm, p));
}

export function capitalise(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function monthName(iso: string): string {
  return MONTHS[new Date(iso).getMonth()];
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`;
}

export function formatTime(iso: string | number): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
