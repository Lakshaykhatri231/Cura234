// Per-word confidence and how each word should be drawn. The browser gives at most one
// confidence per result (often 0), so per-word values are SIMULATED from heuristics:
// lexicon match, near-miss to a drug name, sound-alike membership. Pure functions.
import type { Word } from "@/types";
import { DRUGS, TERMS, drugByBrand, editDistance, lasaPartner } from "@/data/drugs";

const ALIASES = DRUGS.flatMap((d) => d.aliases.filter((a) => !a.includes(" ")));
const key = (w: string) => w.toLowerCase().replace(/^[^a-z0-9ऀ-ॿ]+|[^a-z0-9ऀ-ॿ%]+$/gi, "");

export function scoreWords(text: string, resultConf = 0, overrides: Record<string, number> = {}, alts: string[] = [], known: string[] = []): Word[] {
  const base = Math.min(1, Math.max(0.5, resultConf || 0.9));
  const altToks = alts.map((a) => a.split(/\s+/));
  const dict = new Set(known.map((k) => k.toLowerCase()));
  return text.split(/\s+/).filter(Boolean).map((w, i) => {
    const k = key(w);
    let conf = base;
    if (k in overrides) conf = overrides[k];
    else if (dict.has(k)) conf = Math.min(1, base * 1.1);
    else if (ALIASES.includes(k)) conf = lasaPartner(k) ? Math.min(base, 0.6) : Math.min(1, base * 1.1);
    else if (k.length >= 6 && ALIASES.some((a) => a.length >= 6 && editDistance(a, k) === 1)) conf = Math.min(base, 0.7);
    const others = [...new Set(altToks.map((a) => a[i]).filter((a) => a && key(a) !== k))];
    return others.length ? { w, conf, alts: others } : { w, conf };
  });
}

export type TokenKind = "plain" | "drug" | "dose" | "term";

export interface Token {
  text: string;
  kind: TokenKind;
  conf: number;
  title?: string;
  alts?: string[];
  index: number;
}

const TERM_KEYS = new Map(Object.keys(TERMS).map((t) => [t.toLowerCase(), t]));
const DOSE = /^(\d+(\.\d+)?(\/\d+)?%?|mg|mcg|ml|g|iu|units?|tds|bd|qid|sos|od|hs|°f|°c|mmhg)$/i;

/** Classifies each word so the transcript can emphasise drugs, doses and medical terms. */
export function annotate(words: Word[]): Token[] {
  return words.map((word, index) => {
    const k = key(word.w);
    const base = { text: word.w, conf: word.conf, alts: word.alts, index };
    const drug = ALIASES.includes(k) ? drugByBrand(k) : undefined;
    if (drug) return { ...base, kind: "drug" as const, title: drug.generic };
    if (DOSE.test(k) && !(k === "od" || k === "hs" || k === "g") ) return { ...base, kind: "dose" as const };
    if ((k === "od" || k === "hs") && word.w === word.w.toUpperCase()) return { ...base, kind: "dose" as const };
    const term = TERM_KEYS.get(k);
    if (term) return { ...base, kind: "term" as const, title: `${term} · ${TERMS[term]}` };
    return { ...base, kind: "plain" as const };
  });
}
