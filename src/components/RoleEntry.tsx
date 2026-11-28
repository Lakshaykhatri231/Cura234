"use client";
// Role entry. Hardcoded sign-in for the prototype: pick a role, any 4-digit PIN works.
import { useState } from "react";
import { Delete, Stethoscope, ClipboardList } from "lucide-react";
import { useSession } from "@/voice/session";
import { login } from "@/voice/engine";
import { USERS } from "@/data/seed";
import type { Lang } from "@/types";
import { btn } from "./ui";

const LANGS: { key: Lang; label: string }[] = [
  { key: "en", label: "English" },
  { key: "hinglish", label: "Hinglish" },
  { key: "hi", label: "हिन्दी" },
];
const SOON = ["தமிழ்", "తెలుగు", "বাংলা", "मराठी"];

export function RoleEntry() {
  const s = useSession();
  const [role, setRole] = useState<"doctor" | "nurse" | null>(null);
  const [pin, setPin] = useState("");

  function press(d: string) {
    const next = (pin + d).slice(0, 4);
    setPin(next);
    if (next.length === 4 && role) setTimeout(() => void login(role), 150);
  }

  return (
    <main className="mx-auto grid min-h-dvh max-w-5xl content-center gap-10 p-6 md:grid-cols-[1.2fr_1fr]">
      <section>
        <p className="text-4xl font-bold tracking-tight text-accent">Cura</p>
        <h1 className="mt-2 max-w-md text-3xl font-semibold">Talk to the patient. Cura writes the note.</h1>
        <p className="mt-3 max-w-md text-ink-2">Every word sourced. Every medicine confirmed. Nothing saved without you.</p>

        <h2 className="label mt-10 mb-2">Who is using this device?</h2>
        <div className="divide-y divide-line border-y border-line">
          {(["doctor", "nurse"] as const).map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={role === r}
              onClick={() => {
                setRole(r);
                setPin("");
              }}
              className={`flex min-h-20 w-full items-center gap-4 px-3 text-left ${role === r ? "bg-accent-soft" : "hover:bg-surface-2"}`}
            >
              {r === "doctor" ? <Stethoscope size={24} strokeWidth={1.75} className="text-accent" /> : <ClipboardList size={24} strokeWidth={1.75} className="text-accent" />}
              <span>
                <span className="block text-xl font-semibold">{USERS[r].name}</span>
                <span className="block text-ink-2">{USERS[r].unit}</span>
              </span>
              <span className="ml-auto text-base font-semibold text-accent">{role === r ? "Selected" : ""}</span>
            </button>
          ))}
        </div>

        <fieldset className="mt-8">
          <legend className="label mb-2">Reply language</legend>
          <div className="flex flex-wrap gap-2">
            {LANGS.map((l) => (
              <button key={l.key} type="button" aria-pressed={s.settings.lang === l.key} onClick={() => s.setSettings({ lang: l.key })} className={`${btn.secondary} ${s.settings.lang === l.key ? "!border-accent bg-accent-soft !text-accent" : ""}`}>
                {l.label}
              </button>
            ))}
            {SOON.map((l) => (
              <button key={l} type="button" disabled className={`${btn.secondary} flex-col !gap-0 leading-tight`}>
                <span>{l}</span>
                <span className="text-sm">Coming soon</span>
              </button>
            ))}
          </div>
        </fieldset>
        <p className="mt-8 text-base text-ink-2">Prototype · synthetic patients only. Use Chrome or Edge for live voice.</p>
      </section>

      <section aria-label="PIN" className={role ? "" : "opacity-40"}>
        <h2 className="label mb-2">{role ? `PIN for ${USERS[role].name}` : "Choose a role first"}</h2>
        <p className="mono mb-4 flex h-12 items-center gap-3 text-3xl" aria-live="polite" aria-label={`${pin.length} of 4 digits entered`}>
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={`size-4 rounded-full border-2 border-ink ${i < pin.length ? "bg-ink" : ""}`} />
          ))}
        </p>
        <div className="grid max-w-xs grid-cols-3 gap-2">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
            <button key={d} type="button" disabled={!role} onClick={() => press(d)} className={`${btn.secondary} mono min-h-16 text-2xl`}>
              {d}
            </button>
          ))}
          <span />
          <button type="button" disabled={!role} onClick={() => press("0")} className={`${btn.secondary} mono min-h-16 text-2xl`}>
            0
          </button>
          <button type="button" disabled={!role} onClick={() => setPin(pin.slice(0, -1))} className={`${btn.secondary} min-h-16`} aria-label="Delete last digit">
            <Delete size={22} strokeWidth={1.75} />
          </button>
        </div>
        <p className="mt-3 text-base text-ink-2">Mock PIN: any four digits sign you in.</p>
      </section>
    </main>
  );
}
