"use client";
// App shell: header (patient, voice state, network, what is awaiting confirmation),
// the page, and the mic dock. Add a screen = a folder under src/app plus one NAV line.
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { AlertTriangle, Check, Clock, CloudOff, Hourglass, Mic, RefreshCw, Volume2 } from "lucide-react";
import { useSession, shownState, isOffline, type Shown } from "@/voice/session";
import { bindNavigator, cancelPending, confirmPending, discardTray, handleUtterance, micTap, refreshMic, reopenTray, setPath, syncNow } from "@/voice/engine";
import { bindNavigatorForDemo } from "@/voice/demoNav";
import { demoNext } from "@/voice/demo";
import { meter } from "@/voice/audio";
import { db, ensureSeeded } from "@/lib/db/dexie";
import { keepBoth, vitalsText } from "@/lib/db/repos";
import { STATE_LABEL } from "@/lib/i18n/replies";
import { fmtDateTime, sexWord } from "@/lib/text";
import { Avatar, Badge, Sheet, btn } from "./ui";
import { Mark, Wordmark } from "./Brand";
import { MicDock } from "./MicDock";
import { RoleEntry } from "./RoleEntry";
import { DevPanel } from "./DevPanel";

const NAV: { href: string; label: string; role?: "doctor" | "nurse" }[] = [
  { href: "/", label: "Today" },
  { href: "/nurse", label: "Ward", role: "nurse" },
  { href: "/audit", label: "Audit log" },
  { href: "/settings", label: "Settings" },
];

const STATE_ICON: Record<Shown, ReactNode> = {
  idle: <Mic size={16} strokeWidth={1.75} />,
  listening: <Mic size={16} strokeWidth={1.75} />,
  consulting: <span className="live-dot size-2.5 rounded-full bg-danger" />,
  paused: <Clock size={16} strokeWidth={1.75} />,
  processing: <RefreshCw size={16} strokeWidth={1.75} className="spin" />,
  speaking: <Volume2 size={16} strokeWidth={1.75} />,
  awaiting: <Hourglass size={16} strokeWidth={1.75} />,
  saved: <Check size={16} strokeWidth={2.25} />,
  error: <AlertTriangle size={16} strokeWidth={1.75} />,
};
const STATE_TONE: Record<Shown, "neutral" | "accent" | "amber" | "danger" | "ok"> = {
  idle: "neutral", listening: "accent", consulting: "accent", paused: "neutral", processing: "accent",
  speaking: "accent", awaiting: "amber", saved: "ok", error: "danger",
};

function ConflictSheet() {
  const user = useSession((s) => s.user);
  const conflicts = useLiveQuery(() => db.syncQueue.where("status").equals("conflict").toArray(), []);
  const item = conflicts?.[0];
  const mine = useLiveQuery(() => (item ? db.vitals.get(item.entityId) : undefined), [item?.entityId]);
  const patient = useLiveQuery(() => (item ? db.patients.get(item.patientId) : undefined), [item?.patientId]);
  const [closed, setClosed] = useState<number | undefined>(undefined);
  if (!item || !mine || !item.server || !user || closed === item.seq) return null;
  return (
    <Sheet title="Sync conflict: vitals" onClose={() => setClosed(item.seq)}>
      <p className="mb-4 text-ink-2">
        {patient?.name}: this device and the server both have a vitals set. Nothing has been overwritten.
      </p>
      <dl className="grid gap-4 sm:grid-cols-2">
        {[
          { title: "On this device", rec: mine },
          { title: "On server (simulated)", rec: item.server },
        ].map(({ title, rec }) => (
          <div key={title} className="panel p-4">
            <dt className="label">{title}</dt>
            <dd className="mono mt-1 text-lg font-semibold">{vitalsText(rec.readings)}</dd>
            <dd className="text-base text-ink-2">
              {rec.by} · {fmtDateTime(rec.at)}
            </dd>
          </div>
        ))}
      </dl>
      <button type="button" className={`${btn.primary} mt-6 w-full`} onClick={() => void keepBoth(item, user, patient)}>
        Keep both as separate entries
      </button>
      <p className="mt-2 text-base text-ink-2">Clinical values are never merged automatically.</p>
    </Sheet>
  );
}

function TraySheet() {
  const s = useSession();
  return (
    <Sheet title="Awaiting confirmation" onClose={() => s.set({ trayOpen: false })}>
      <p className="mb-3 text-ink-2">These were read back but not answered. None of them is saved.</p>
      {!s.tray.length && <p>Nothing is waiting.</p>}
      <ul className="space-y-2">
        {s.tray.map((t) => (
          <li key={t.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-line bg-amber-bg p-3">
            <div className="min-w-0 flex-1 basis-48">
              <p className="label !text-amber-ink">Unsaved · {t.kind.replace("_", " ")}</p>
              <p className="mono font-semibold">{t.title}</p>
            </div>
            <button type="button" className={btn.primary} onClick={() => void reopenTray(t.id)}>
              Read back again
            </button>
            <button type="button" className={btn.secondary} onClick={() => void discardTray(t.id)}>
              Discard
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const s = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const taps = useRef<number[]>([]);
  const [now, setNow] = useState(0);
  const patient = useLiveQuery(() => (s.patientId ? db.patients.get(s.patientId) : undefined), [s.patientId]);
  const pendingSync = useLiveQuery(() => db.syncQueue.where("status").equals("pending").count(), []) ?? 0;
  const conflicts = useLiveQuery(() => db.syncQueue.where("status").equals("conflict").count(), []) ?? 0;

  useEffect(() => {
    void Promise.resolve(useSession.persist.rehydrate()).then(() => {
      useSession.setState({ hydrated: true, online: navigator.onLine });
      // http://localhost:3000/?demo turns Demo mode on (handy for a noisy room or bad Wi-Fi).
      if (new URLSearchParams(window.location.search).has("demo")) useSession.getState().setSettings({ demo: true });
    });
    void ensureSeeded();
    meter.onNoisy((noisy) => useSession.setState({ noisy }));
    // Voice-keyed demo: the presenter says the line, the script advances when they stop.
    const offSpeech = meter.onSpeechEnd(() => {
      const st = useSession.getState();
      if (st.settings.demo && st.settings.voiceKeyed && !st.speaking) void demoNext();
    });
    const on = () => {
      useSession.setState({ online: true, toldOffline: false });
      void syncNow();
    };
    const off = () => useSession.setState({ online: false });
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
      clearInterval(t);
      offSpeech();
    };
  }, []);

  useEffect(() => {
    bindNavigator((p) => router.push(p));
    bindNavigatorForDemo.go = (p) => router.push(p);
  }, [router]);
  useEffect(() => setPath(pathname), [pathname]);
  useEffect(() => {
    document.documentElement.dataset.theme = s.settings.night ? "night" : "day";
    document.documentElement.dataset.whisper = s.settings.whisper ? "on" : "off";
  }, [s.settings.night, s.settings.whisper]);
  useEffect(() => {
    if (s.hydrated) refreshMic();
  }, [s.hydrated, s.settings.wake, s.settings.sttLang]);

  // Keyboard on a clinic PC: Space talk, Enter confirm, Esc cancel, Ctrl+Z undo, / type, Ctrl+. dev panel
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
      const st = useSession.getState();
      if (e.key === "." && (e.ctrlKey || e.metaKey)) return st.set({ devOpen: !st.devOpen });
      if (e.key === "Escape") {
        if (st.devOpen || st.trayOpen) return st.set({ devOpen: false, trayOpen: false });
        if (st.pending) return void cancelPending("touch");
      }
      if (typing || !st.user) return;
      if (e.key === "Enter" && st.pending && st.pending.kind !== "lasa" && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        return void confirmPending("touch");
      }
      if (e.key === " " && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        return void micTap();
      }
      if (e.key === "z" && (e.ctrlKey || e.metaKey)) return void handleUtterance({ text: "Undo", method: "touch" });
      if (e.key === "/") {
        e.preventDefault();
        document.getElementById("type-box")?.focus();
      }
      if ((e.key === "ArrowRight" || e.key === "PageDown") && st.settings.demo) void demoNext(); // PageDown = presenter clicker
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function logoTap() {
    const t = Date.now();
    taps.current = [...taps.current.filter((x) => t - x < 2000), t];
    if (taps.current.length >= 5) {
      taps.current = [];
      s.set({ devOpen: true });
    }
  }

  if (!s.hydrated)
    return (
      <div className="flex min-h-dvh items-center justify-center gap-3 text-ink-2">
        <Mark size={34} />
        <span className="label">Loading Cura</span>
      </div>
    );
  if (!s.user) {
    return (
      <>
        <RoleEntry />
        {s.devOpen && <DevPanel />}
      </>
    );
  }

  const state = shownState(s, now);
  const offline = isOffline();

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="relative z-30 px-2 pt-2 md:sticky md:top-0 md:px-4 md:pt-3 print:hidden">
        <div className="glass mx-auto flex min-h-14 max-w-[1500px] flex-wrap items-center gap-x-3 gap-y-1 rounded-[22px] px-3 py-1.5 shadow-[0_18px_50px_-30px_rgba(0,0,0,0.7)] md:pl-4">
          <button type="button" onClick={logoTap} className="flex min-h-11 items-center rounded-full pr-1" aria-label="Cura">
            <Wordmark size={28} />
          </button>
          <span className="hidden rounded-full border border-saffron/35 px-2 py-0.5 font-mono text-[0.65rem] font-semibold tracking-wider text-saffron xl:inline">PROTOTYPE · SYNTHETIC DATA</span>
          <nav aria-label="Main" className="flex items-center gap-0.5 rounded-full border border-line bg-bg-2/50 p-1 text-base">
            {NAV.filter((n) => !n.role || n.role === s.user!.role).map((n) => {
              const active = n.href === "/" ? pathname === "/" : pathname.startsWith(n.href);
              return (
                <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined} className={`flex min-h-11 items-center rounded-full px-3.5 text-[0.95rem] font-medium transition-colors md:min-h-9 ${active ? "bg-surface-3 text-ink shadow-[inset_0_0_0_1px_var(--line-2)]" : "text-ink-2 hover:text-ink"}`}>
                  {n.label}
                </Link>
              );
            })}
          </nav>
          {patient && (
            <Link href={s.user.role === "nurse" ? "/nurse" : `/patients/${patient.id}`} className="hidden min-w-0 items-center gap-2.5 rounded-full border border-line py-1 pr-3.5 pl-1 transition-colors hover:border-accent-line sm:flex">
              <Avatar name={patient.name} size={34} />
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-[0.95rem] font-semibold">{patient.name}</span>
                <span className="mono block text-xs text-ink-3">
                  {patient.age} {sexWord(patient.sex)} · {patient.id}
                  {patient.bed ? ` · Bed ${patient.bed}` : ""}
                </span>
              </span>
            </Link>
          )}
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
            <Badge tone={STATE_TONE[state]} icon={STATE_ICON[state]}>
              {STATE_LABEL[state][s.settings.lang]}
            </Badge>
            {offline && (
              <Badge tone="amber" icon={<CloudOff size={16} strokeWidth={1.75} />}>
                Offline · saving on this device
              </Badge>
            )}
            {pendingSync > 0 && (
              <Badge tone="neutral" icon={<Clock size={16} strokeWidth={1.75} />}>
                {s.syncing ? `Syncing ${pendingSync}…` : `Pending sync · ${pendingSync}`}
              </Badge>
            )}
            {conflicts > 0 && (
              <Badge tone="danger" icon={<AlertTriangle size={16} strokeWidth={1.75} />}>
                {conflicts} conflict
              </Badge>
            )}
            {s.tray.length > 0 && (
              <Badge tone="amber" icon={<Hourglass size={16} strokeWidth={1.75} />} onClick={() => s.set({ trayOpen: true })} label="Open the awaiting confirmation list">
                Awaiting confirmation · {s.tray.length}
              </Badge>
            )}
            <Link href="/settings" className="flex min-h-11 items-center gap-2 rounded-full py-1 pr-1 pl-3 text-right leading-tight transition-colors hover:bg-surface-2" aria-label={`Signed in as ${s.user.name}. Open settings.`}>
              <span className="hidden sm:block">
                <span className="block text-sm font-semibold">{s.user.name}</span>
                <span className="block text-xs text-ink-3">{s.user.unit}</span>
              </span>
              <Avatar name={s.user.name} size={36} />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1500px] flex-1 px-3 pt-6 pb-80 md:px-6 print:p-0">{children}</main>

      <MicDock />
      {s.trayOpen && <TraySheet />}
      <ConflictSheet />
      {s.devOpen && <DevPanel />}
    </div>
  );
}
