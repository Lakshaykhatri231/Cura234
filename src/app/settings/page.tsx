"use client";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Trash2 } from "lucide-react";
import type { Lang } from "@/types";
import { useSession } from "@/voice/session";
import { sayText, signOut, handleUtterance } from "@/voice/engine";
import { db } from "@/lib/db/dexie";
import { addDictTerm, removeDictTerm } from "@/lib/db/repos";
import { Toggle, btn } from "@/components/ui";

const LANGS: { key: Lang; label: string }[] = [
  { key: "en", label: "English" },
  { key: "hinglish", label: "Hinglish" },
  { key: "hi", label: "हिन्दी" },
];

export default function Settings() {
  const s = useSession();
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [term, setTerm] = useState("");
  const dict = useLiveQuery(() => (s.user ? db.dictionary.where("userId").equals(s.user.id).toArray() : []), [s.user?.id]);

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const load = () => setVoices(window.speechSynthesis.getVoices().filter((v) => /^(en|hi)/.test(v.lang)));
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", load);
  }, []);

  const pick = "min-h-11 rounded-full border px-4 font-medium transition-colors";
  const on = "border-accent bg-accent text-on-accent";
  const off = "border-line-2 text-ink-2 hover:border-accent-line hover:text-ink";

  return (
    <div className="mx-auto max-w-6xl">
    <p className="label">Preferences on this device</p>
    <h1 className="mt-1.5 mb-6 text-4xl font-semibold tracking-[-0.03em]">Settings</h1>
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <div className="panel p-5 md:p-6">

        <fieldset className="mb-5">
          <legend className="label mb-2">Cura replies in</legend>
          <div className="flex flex-wrap gap-2">
            {LANGS.map((l) => (
              <button key={l.key} type="button" aria-pressed={s.settings.lang === l.key} onClick={() => s.setSettings({ lang: l.key })} className={`${pick} ${s.settings.lang === l.key ? on : off}`}>
                {l.label}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset className="mb-5">
          <legend className="label mb-2">Cura listens in</legend>
          <div className="flex flex-wrap gap-2">
            {(["en-IN", "hi-IN"] as const).map((l) => (
              <button key={l} type="button" aria-pressed={s.settings.sttLang === l} onClick={() => s.setSettings({ sttLang: l })} className={`${pick} ${s.settings.sttLang === l ? on : off}`}>
                {l === "en-IN" ? "English + Hinglish (Roman)" : "हिन्दी (Devanagari)"}
              </button>
            ))}
          </div>
          <p className="mt-1 text-base text-ink-2">English + Hinglish handles mixed sentences best.</p>
        </fieldset>

        <Toggle label="Hands-free wake" hint="Keeps listening for “Hey Cura”. Uses more battery and sends audio to the recogniser." checked={s.settings.wake} onChange={(v) => s.setSettings({ wake: v })} />
        <Toggle label="Whisper mode" hint="Captions only, no spoken replies. For night rounds." checked={s.settings.whisper} onChange={(v) => void handleUtterance({ text: v ? "Whisper mode" : "Whisper mode off", method: "touch" })} />
        <Toggle label="Dark theme" hint="Off switches to the warm paper theme for bright rooms and glare." checked={s.settings.night} onChange={(v) => s.setSettings({ night: v })} />
        <Toggle label="Hindi records in Devanagari" hint="Off shows an English summary instead." checked={s.settings.script === "deva"} onChange={(v) => s.setSettings({ script: v ? "deva" : "roman" })} />
        <Toggle label="Show removed filler words" hint="Adds the raw line under the cleaned transcript." checked={s.settings.showRaw} onChange={(v) => s.setSettings({ showRaw: v })} />
        <Toggle label="Demo mode" hint="Plays scripted speech through the same pipeline as live voice." checked={s.settings.demo} onChange={(v) => s.setSettings({ demo: v })} />

        <div className="mt-5">
          <label htmlFor="voice" className="label mb-1 block">
            Voice for replies
          </label>
          <div className="flex flex-wrap gap-2">
            <select id="voice" value={s.settings.ttsVoice} onChange={(e) => s.setSettings({ ttsVoice: e.target.value })} className="field min-w-0 flex-1">
              <option value="">Automatic (en-IN / hi-IN)</option>
              {voices.map((v) => (
                <option key={v.name} value={v.name}>
                  {v.name} · {v.lang}
                </option>
              ))}
            </select>
            <button type="button" className={btn.secondary} onClick={() => void sayText(s.settings.lang === "hi" ? "नोट्स तैयार। दो दवाइयाँ ड्राफ़्ट की हैं।" : "Notes ready. Two medicines drafted.")}>
              Test voice
            </button>
          </div>
        </div>
      </div>

      <div className="panel p-5 md:p-6">
        <h2 className="mb-1 text-xl font-semibold">Personal dictionary</h2>
        <p className="text-base text-ink-2">Words Cura should trust when you say them. Added only by you, never automatically.</p>
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (s.user && term.trim()) void addDictTerm(s.user, term);
            setTerm("");
          }}
        >
          <label htmlFor="term" className="sr-only">
            New dictionary word
          </label>
          <input id="term" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Pantop" className="field min-w-0 flex-1" />
          <button type="submit" className={btn.secondary}>
            Add word
          </button>
        </form>
        {!dict?.length && <p className="mt-2 text-ink-2">No words yet.</p>}
        <ul className="mt-2 border-t border-line">
          {dict?.map((d) => (
            <li key={d.id} className="flex items-center justify-between border-b border-line pl-1">
              <span className="font-mono font-semibold">{d.term}</span>
              <button type="button" className="flex size-12 items-center justify-center text-ink-2 hover:text-danger" onClick={() => void removeDictTerm(d.id)} aria-label={`Remove ${d.term}`}>
                <Trash2 size={20} strokeWidth={1.75} />
              </button>
            </li>
          ))}
        </ul>

        <h2 className="mt-8 mb-1 text-xl font-semibold">This device</h2>
        <p className="text-base text-ink-2">
          Signed in as {s.user?.name}, {s.user?.unit}.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" className={btn.secondary} onClick={signOut}>
            Switch role
          </button>
          <button type="button" className={btn.secondary} onClick={() => s.set({ devOpen: true })}>
            Open engine room
          </button>
        </div>
        <h2 className="mt-8 mb-2 text-xl font-semibold">Keyboard</h2>
        <ul className="grid grid-cols-2 gap-2 text-base">
          {[["Space", "Talk"], ["Enter", "Confirm"], ["Esc", "Cancel"], ["Ctrl Z", "Undo"], ["/", "Type a command"], ["Ctrl .", "Engine room"]].map(([k, v]) => (
            <li key={k} className="flex items-center gap-2">
              <kbd className="min-w-12 rounded-lg border border-line-2 bg-bg-2 px-2 py-0.5 text-center font-mono text-sm font-semibold">{k}</kbd>
              <span className="text-ink-2">{v}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
    </div>
  );
}
