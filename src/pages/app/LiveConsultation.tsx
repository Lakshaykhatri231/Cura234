import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as RKE } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AlertTriangle, ArrowRight, Check, ChevronRight, CirclePause, FileText, Mic, Pause, Play, Plus, Square, Trash2 } from 'lucide-react';
import { AllergyChips, Avatar, EASE, Modal, SimTag, useTitle } from '../../components/ui';
import { useStore } from '../../lib/store';
import { useMic, useSpeech, speechSupported } from '../../lib/audio';
import { DEMO_SCRIPTS, LANG_LABEL, LANG_SPEECH } from '../../lib/demo';
import { allergyConflict, extractFacts, findDrugs } from '../../lib/clinical';
import { consultationHref, fmtDate, latestVitals, sexLabel, vitalsText } from '../../lib/records';
import type { Fact, FactKind, Lang, Patient, Speaker, TranscriptLine } from '../../lib/types';
import NotFound from '../NotFound';

type Mode = 'ready' | 'recording' | 'paused' | 'demo';
const GROUPS: { kind: FactKind; label: string }[] = [
  { kind: 'symptom', label: 'Symptoms' }, { kind: 'vital', label: 'Vitals' }, { kind: 'exam', label: 'Examination' }, { kind: 'assessment', label: 'Assessment (as stated)' },
  { kind: 'medicine', label: 'Medicines' }, { kind: 'test', label: 'Investigations' }, { kind: 'advice', label: 'Advice' }, { kind: 'followup', label: 'Follow-up' },
];
const STEPS = ['Finalising the transcript', 'Separating doctor and patient lines', 'Extracting clinical facts', 'Drafting the eight note sections', 'Checking against the patient’s records'];
const isDeva = (s: string) => /[ऀ-ॿ]/.test(s);
const mmss = (ms: number) => `${String(Math.floor(ms / 60000)).padStart(2, '0')}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

export default function LiveConsultation() {
  const { id } = useParams();
  const store = useStore();
  const c = store.consultations.find((x) => x.id === id);
  const p = c && store.patients.find((x) => x.id === c.patientId);
  useTitle(p ? `Consultation · ${p.name} · Cura` : 'Consultation · Cura');
  if (!c || !p) return <NotFound inApp what="consultation" />;
  if (c.status !== 'live') return <EndedConsultation id={c.id} />;
  return <Live key={c.id} id={c.id} patient={p} />;
}

function Live({ id, patient }: { id: string; patient: Patient }) {
  const c = useStore((s) => s.consultations.find((x) => x.id === id))!;
  const { addLine, updateLine, removeLine, patchConsultation, endConsultation } = useStore();
  const nav = useNavigate();
  const reduce = useReducedMotion();
  const [mode, setMode] = useState<Mode>('ready');
  const [speaker, setSpeaker] = useState<Speaker>('doctor');
  const [elapsed, setElapsed] = useState(() => c.transcript.length ? c.transcript[c.transcript.length - 1].at : 0);
  const [demoInterim, setDemoInterim] = useState<{ speaker: Speaker; text: string } | null>(null);
  const [processing, setProcessing] = useState(-1);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [flashLine, setFlashLine] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const mic = useMic();
  const lang = c.language;
  const startedAt = useRef(0);
  const base = useRef(elapsed);
  const demoTimer = useRef<number[]>([]);
  const fakeLevel = useRef(0);
  const speakerRef = useRef(speaker); speakerRef.current = speaker;
  const elapsedRef = useRef(elapsed); elapsedRef.current = elapsed;

  const pushLine = useCallback((text: string, who: Speaker) => {
    addLine(id, { id: `${id}-T${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, speaker: who, text, at: elapsedRef.current });
  }, [addLine, id]);
  const speech = useSpeech({ lang: LANG_SPEECH[lang], onFinal: (t) => pushLine(t, speakerRef.current) });

  // timer
  useEffect(() => {
    if (mode !== 'recording' && mode !== 'demo') return;
    startedAt.current = performance.now(); base.current = elapsedRef.current;
    const t = setInterval(() => setElapsed(base.current + performance.now() - startedAt.current), 250);
    return () => clearInterval(t);
  }, [mode]);

  // synthetic level for the sample playback (clearly labelled as simulated audio)
  useEffect(() => {
    if (mode !== 'demo') return;
    let raf = 0;
    const tick = (t: number) => {
      const talking = fakeLevel.current;
      const v = talking ? 0.35 + 0.35 * Math.abs(Math.sin(t / 90)) * Math.abs(Math.sin(t / 37 + 1)) : 0.02;
      mic.levels.current.rms += (v - mic.levels.current.rms) * 0.3;
      const bins = mic.levels.current.bins;
      for (let i = 0; i < bins.length; i++) {
        const target = talking ? Math.max(0, Math.sin(t / 120 + i * 0.55) * 0.5 + 0.5) * (1 - i / bins.length * 0.7) * (0.5 + Math.random() * 0.5) : 0.02;
        bins[i] += (target - bins[i]) * 0.3;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); mic.levels.current.rms = 0; mic.levels.current.bins.fill(0); };
  }, [mode, mic.levels]);

  const startRec = useCallback(async () => {
    const ok = await mic.start();
    if (!ok) setNotice('Microphone unavailable or blocked. You can still type lines or play the sample.');
    if (speechSupported()) speech.start();
    else setNotice('This browser has no speech recognition (use Chrome or Edge). The meter works; type lines below.');
    setMode('recording');
  }, [mic, speech]);
  const pauseRec = useCallback(() => { speech.stop(); mic.stop(); setMode('paused'); }, [mic, speech]);
  const stopDemo = useCallback(() => { demoTimer.current.forEach(clearTimeout); demoTimer.current = []; fakeLevel.current = 0; setDemoInterim(null); setMode('paused'); }, []);

  const playDemo = useCallback(() => {
    if (mode === 'recording') pauseRec();
    const script = DEMO_SCRIPTS[lang].lines;
    setMode('demo'); setNotice('');
    let t = 300;
    const timers: number[] = [];
    script.forEach((line) => {
      const words = line.text.split(' ');
      const per = reduce ? 0 : 95;
      timers.push(window.setTimeout(() => { fakeLevel.current = 1; setSpeaker(line.speaker); }, t));
      words.forEach((_, wi) => timers.push(window.setTimeout(() => setDemoInterim({ speaker: line.speaker, text: words.slice(0, wi + 1).join(' ') }), t + wi * per)));
      t += words.length * per + 250;
      timers.push(window.setTimeout(() => { fakeLevel.current = 0; setDemoInterim(null); pushLine(line.text, line.speaker); }, t));
      t += reduce ? 150 : 650;
    });
    timers.push(window.setTimeout(() => { setMode('paused'); setNotice('Sample finished. Review the lines, then end the consultation.'); }, t));
    demoTimer.current = timers;
  }, [lang, mode, pauseRec, pushLine, reduce]);
  useEffect(() => () => demoTimer.current.forEach(clearTimeout), []);

  const toggle = useCallback(() => {
    if (mode === 'recording') pauseRec();
    else if (mode === 'demo') stopDemo();
    else startRec();
  }, [mode, pauseRec, startRec, stopDemo]);

  // Space toggles recording; D / P set the speaker (not while typing)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, select, [contenteditable="true"]') || processing >= 0 || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === 'Space') {
        if (el.closest('button, a') && !el.closest('[data-mic]')) return;
        e.preventDefault(); toggle();
      }
      if (e.key === 'd' || e.key === 'D') setSpeaker('doctor');
      if (e.key === 'p' || e.key === 'P') setSpeaker('patient');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle, processing]);

  const facts = useMemo(() => extractFacts(c.transcript), [c.transcript]);
  const end = () => {
    setConfirmEnd(false);
    if (mode === 'recording') pauseRec();
    if (mode === 'demo') stopDemo();
    setProcessing(0);
    const stepMs = reduce ? 250 : 620;
    STEPS.forEach((_, i) => setTimeout(() => setProcessing(i + 1), stepMs * (i + 1)));
    setTimeout(() => { endConsultation(id); nav(`/app/consultations/${id}/notes`); }, stepMs * (STEPS.length + 1));
  };
  const showLine = (lineId: string) => {
    setFlashLine(lineId);
    document.getElementById(`line-${lineId}`)?.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
    setTimeout(() => setFlashLine(null), 1800);
  };
  const live = mode === 'recording' || mode === 'demo';
  const interim = mode === 'demo' ? demoInterim : speech.interim ? { speaker, text: speech.interim } : null;

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1.5 text-[13px] text-quiet">
        <Link to="/app/patients" className="font-medium hover:text-ink">Patients</Link><ChevronRight className="size-3.5" aria-hidden="true" />
        <Link to={`/app/patients/${patient.id}`} className="font-medium hover:text-ink">{patient.name}</Link><ChevronRight className="size-3.5" aria-hidden="true" /><span className="text-ink-2">Consultation {c.id}</span>
      </nav>

      {/* header */}
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3.5">
          <Avatar name={patient.name} size={46} />
          <div className="min-w-0">
            <h1 className="font-display text-[clamp(1.6rem,1.3rem+1vw,2.15rem)] leading-tight tracking-[-0.015em]">{patient.name}</h1>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-2"><span className="mono">{patient.id}</span><span>{patient.age} · {sexLabel(patient.sex)}</span><AllergyChips allergies={patient.allergies} size="sm" /></div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="radiogroup" aria-label="Consultation language" className="flex rounded-lg bg-band/80 p-1">
            {(['en', 'hi', 'hinglish'] as Lang[]).map((l) => (
              <button key={l} type="button" role="radio" aria-checked={lang === l} disabled={live} onClick={() => patchConsultation(id, { language: l })}
                className={`min-h-8 rounded-md px-3 text-[13px] font-semibold disabled:cursor-not-allowed ${lang === l ? 'bg-sheet text-ink shadow-[0_0_0_1px_var(--color-line)]' : 'text-quiet hover:text-ink'}`}>{LANG_LABEL[l]}</button>
            ))}
          </div>
          <button type="button" onClick={() => setConfirmEnd(true)} className="btn btn-primary"><Square className="size-3.5 fill-current" aria-hidden="true" />End consultation</button>
        </div>
      </header>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(340px,1fr)]">
        {/* left: voice deck + transcript */}
        <div className="min-w-0">
          <section aria-label="Recording" className="relative overflow-hidden rounded-[20px] bg-night px-5 py-6 text-mist dark-band sm:px-7">
            <div className="flex flex-wrap items-center gap-6">
              <MicButton mode={mode} onToggle={toggle} levels={mic.levels} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <StatusPill mode={mode} />
                  <span role="timer" className="mono text-[22px] font-medium tracking-[0.02em] text-mist" aria-label={`Elapsed ${mmss(elapsed)}`}>{mmss(elapsed)}</span>
                  <span className="ml-auto hidden items-center gap-1.5 text-[12.5px] text-mist-2 sm:flex"><span className="kbd border-night-3 bg-night-2 text-mist">Space</span>{live ? 'pause' : 'record'}</span>
                </div>
                <LevelMeter levels={mic.levels} active={live} />
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-[12.5px] text-mist-2">Speaking now</span>
                  <div role="radiogroup" aria-label="Current speaker" className="flex rounded-lg bg-night-2 p-0.5">
                    {(['doctor', 'patient'] as Speaker[]).map((s) => (
                      <button key={s} type="button" role="radio" aria-checked={speaker === s} onClick={() => setSpeaker(s)}
                        className={`flex min-h-8 items-center gap-1.5 rounded-md px-3 text-[13px] font-semibold capitalize ${speaker === s ? 'bg-mist text-night' : 'text-mist-2 hover:text-mist'}`}>{s}<span className="mono text-[10.5px] max-sm:hidden" aria-hidden="true">{s[0].toUpperCase()}</span></button>
                    ))}
                  </div>
                  <button type="button" onClick={mode === 'demo' ? stopDemo : playDemo} className="btn btn-sm ml-auto border border-night-3 text-mist hover:bg-night-2">
                    {mode === 'demo' ? <><CirclePause className="size-4" aria-hidden="true" />Stop sample</> : <><Play className="size-3.5" aria-hidden="true" />Play sample · {LANG_LABEL[lang]}</>}
                  </button>
                </div>
              </div>
            </div>
            <p className="mt-4 border-t border-night-3 pt-3 text-[12.5px] text-mist-2" role="status" aria-live="polite">
              {mode === 'demo' ? 'Sample playback: a scripted fictional consultation with simulated audio levels.' : notice || (speechSupported() ? `Live transcription by your browser’s speech recognition (${LANG_SPEECH[lang]}). Audio is not stored.` : 'Speech recognition is not available in this browser. The microphone level still works; type lines below.')}
              {speech.error && speech.error !== 'unsupported' && ` Speech recognition stopped: ${speech.error}.`}
            </p>
          </section>

          <section aria-labelledby="tr-h" className="mt-6">
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <h2 id="tr-h" className="font-display text-[22px] tracking-[-0.01em]">Transcript</h2>
              <span className="text-[12.5px] text-quiet">Click a line to correct it · click a tag to change the speaker</span>
            </div>
            <Transcript lines={c.transcript} interim={interim} flash={flashLine}
              onEdit={(lid, text) => updateLine(id, lid, { text, edited: true })} onSpeaker={(lid, s) => updateLine(id, lid, { speaker: s })} onRemove={(lid) => removeLine(id, lid)} />
            <AddLine onAdd={(t, s) => pushLine(t, s)} speaker={speaker} />
          </section>
        </div>

        {/* right: facts + context */}
        <div className="min-w-0 space-y-6 xl:sticky xl:top-8 xl:self-start">
          <FactsPanel facts={facts} patient={patient} onShow={showLine} />
          <ContextPanel patient={patient} />
        </div>
      </div>

      <Modal open={confirmEnd} onClose={() => setConfirmEnd(false)} title="End this consultation?" description={c.transcript.length ? `${c.transcript.length} transcript lines will be structured into clinical notes for your review. Nothing is saved to the record until you approve it.` : 'The transcript is empty, so every note section will be marked Missing for you to fill in.'}>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn btn-secondary" onClick={() => setConfirmEnd(false)}>Keep recording</button>
          <button type="button" className="btn btn-primary" onClick={end}>End and draft notes<ArrowRight className="arrow size-4" aria-hidden="true" /></button>
        </div>
      </Modal>
      <ProcessingOverlay step={processing} />
    </div>
  );
}

/* ---------- mic ---------- */
function MicButton({ mode, onToggle, levels }: { mode: Mode; onToggle: () => void; levels: React.RefObject<{ rms: number; bins: Float32Array }> }) {
  const ring1 = useRef<HTMLSpanElement>(null), ring2 = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  const live = mode === 'recording' || mode === 'demo';
  useEffect(() => {
    if (!live || reduce) { [ring1, ring2].forEach((r) => r.current && (r.current.style.transform = 'scale(1)')); return; }
    let raf = 0;
    const tick = () => {
      const l = levels.current?.rms ?? 0;
      if (ring1.current) ring1.current.style.transform = `scale(${1 + l * 0.32})`;
      if (ring2.current) { ring2.current.style.transform = `scale(${1 + l * 0.62})`; ring2.current.style.opacity = String(0.15 + l * 0.5); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [live, levels, reduce]);
  return (
    <div className="relative grid size-[112px] shrink-0 place-items-center">
      <span ref={ring2} aria-hidden="true" className={`absolute inset-0 rounded-full transition-colors ${live ? 'bg-voice-bright/25' : 'bg-transparent'}`} />
      <span ref={ring1} aria-hidden="true" className={`absolute inset-[10px] rounded-full border-2 transition-colors ${live ? 'border-voice-bright/80' : 'border-night-3'}`} />
      <button type="button" data-mic onClick={onToggle} aria-pressed={live} aria-label={live ? 'Pause recording (Space)' : 'Start recording (Space)'}
        className={`relative grid size-[76px] place-items-center rounded-full shadow-[0_10px_30px_-8px_rgb(0_0_0/0.6)] transition-[background-color,transform] duration-150 active:scale-95 ${live ? 'bg-voice-bright text-night' : 'bg-mist text-night hover:bg-white'}`}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={live ? 'p' : 'm'} initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.7, transition: { duration: 0.1 } }} transition={{ duration: 0.18 }}>
            {live ? <Pause className="size-7 fill-current" /> : <Mic className="size-7" strokeWidth={2} />}
          </motion.span>
        </AnimatePresence>
      </button>
    </div>
  );
}

function StatusPill({ mode }: { mode: Mode }) {
  const m = { ready: ['Ready', 'bg-night-3 text-mist-2'], recording: ['Recording', 'bg-voice-bright text-night'], paused: ['Paused', 'bg-night-3 text-mist'], demo: ['Sample playing', 'bg-voice-bright text-night'] }[mode];
  return <span className={`inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-[12px] font-bold uppercase tracking-[0.08em] ${m[1]}`}><span className={`size-2 rounded-full ${mode === 'recording' || mode === 'demo' ? 'bg-night' : 'bg-current'}`} aria-hidden="true" />{m[0]}</span>;
}

/* ---------- level meter: the voice thread, audio-reactive ---------- */
function LevelMeter({ levels, active }: { levels: React.RefObject<{ rms: number; bins: Float32Array }>; active: boolean }) {
  const bars = useRef<(HTMLSpanElement | null)[]>([]);
  const txt = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    let raf = 0, last = 0;
    const tick = (t: number) => {
      const b = levels.current?.bins;
      if (reduce) {
        if (t - last > 500 && txt.current) { last = t; const r = levels.current?.rms ?? 0; txt.current.textContent = !active ? 'Not listening' : r < 0.08 ? 'Input level: quiet' : r < 0.35 ? 'Input level: speaking' : 'Input level: loud'; }
      } else if (b) {
        for (let i = 0; i < bars.current.length; i++) {
          const el = bars.current[i]; if (!el) continue;
          const k = b[Math.abs(i - 20) % 40] ?? 0;
          el.style.transform = `scaleY(${Math.max(0.06, active ? k : 0.06)})`;
        }
      }
      if (active) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [levels, active, reduce]);
  if (reduce) return <span ref={txt} className="mt-4 block text-[13px] text-mist-2">{active ? 'Input level: quiet' : 'Not listening'}</span>;
  return (
    <div className="mt-4 flex h-12 items-center gap-[3px]" role="img" aria-label={active ? 'Live microphone level' : 'Microphone idle'}>
      {Array.from({ length: 40 }, (_, i) => (
        <span key={i} ref={(el) => { bars.current[i] = el; }} className={`h-full flex-1 origin-center rounded-full transition-colors ${active ? 'bg-voice-bright' : 'bg-night-3'}`} style={{ transform: 'scaleY(0.06)' }} />
      ))}
    </div>
  );
}

/* ---------- transcript ---------- */
function Transcript({ lines, interim, flash, onEdit, onSpeaker, onRemove }: { lines: TranscriptLine[]; interim: { speaker: Speaker; text: string } | null; flash: string | null; onEdit: (id: string, t: string) => void; onSpeaker: (id: string, s: Speaker) => void; onRemove: (id: string) => void }) {
  const end = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const count = useRef(lines.length);
  const fresh = lines.length > count.current ? lines[lines.length - 1]?.id : null;
  useEffect(() => { count.current = lines.length; });
  useEffect(() => {
    const el = box.current; if (!el) return;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 160) el.scrollTo({ top: el.scrollHeight, behavior: reduce ? 'auto' : 'smooth' });
  }, [lines.length, interim?.text, reduce]);
  return (
    <div ref={box} className="max-h-[560px] min-h-[220px] overflow-y-auto rounded-[16px] border hair bg-sheet scrollbar-thin" aria-live="off">
      {lines.length === 0 && !interim && (
        <div className="grid min-h-[220px] place-items-center px-6 py-10 text-center">
          <div>
            <p className="font-display text-xl">Nothing recorded yet</p>
            <p className="mx-auto mt-1 max-w-sm text-[13.5px] text-quiet">Press the microphone or Space and talk with your patient as usual. Or play the sample consultation.</p>
          </div>
        </div>
      )}
      <ol className="divide-y divide-line/70">
        {lines.map((l) => <Line key={l.id} line={l} fresh={l.id === fresh} flash={flash === l.id} onEdit={onEdit} onSpeaker={onSpeaker} onRemove={onRemove} />)}
        {interim && (
          <li className="grid grid-cols-[84px_minmax(0,1fr)] gap-3 px-4 py-3">
            <span className={`mt-0.5 h-fit w-fit rounded-md px-2 py-0.5 text-[11.5px] font-bold uppercase tracking-[0.05em] ${interim.speaker === 'doctor' ? 'bg-ink text-sheet' : 'bg-voice-soft text-voice-ink'}`}>{interim.speaker}</span>
            <span className={`text-[16px] leading-relaxed text-quiet ${isDeva(interim.text) ? 'font-[Noto_Sans_Devanagari_Variable]' : ''}`}>{interim.text}<span className="caret text-voice" aria-hidden="true" /></span>
          </li>
        )}
      </ol>
      <div ref={end} />
    </div>
  );
}

function Line({ line, fresh, flash, onEdit, onSpeaker, onRemove }: { line: TranscriptLine; fresh: boolean; flash: boolean; onEdit: (id: string, t: string) => void; onSpeaker: (id: string, s: Speaker) => void; onRemove: (id: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(line.text);
  const reduce = useReducedMotion();
  const save = () => { const t = draft.trim(); if (t && t !== line.text) onEdit(line.id, t); setEditing(false); };
  const key = (e: RKE<HTMLTextAreaElement>) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); save(); } if (e.key === 'Escape') { setDraft(line.text); setEditing(false); } };
  const words = line.text.split(' ');
  return (
    <li id={`line-${line.id}`} className={`group grid grid-cols-[84px_minmax(0,1fr)_auto] gap-3 px-4 py-3 transition-colors duration-500 ${flash ? 'bg-voice-soft' : ''}`}>
      <div className="flex flex-col gap-1">
        <button type="button" onClick={() => onSpeaker(line.id, line.speaker === 'doctor' ? 'patient' : 'doctor')} aria-label={`Speaker: ${line.speaker}. Change speaker`}
          className={`h-fit w-fit rounded-md px-2 py-0.5 text-[11.5px] font-bold uppercase tracking-[0.05em] transition-colors ${line.speaker === 'doctor' ? 'bg-ink text-sheet hover:bg-ink-2' : 'bg-voice-soft text-voice-ink hover:bg-voice-bright/50'}`}>{line.speaker}</button>
        <span className="mono text-[11px] text-quiet">{mmss(line.at)}</span>
      </div>
      {editing ? (
        <div>
          <label htmlFor={`ed-${line.id}`} className="sr-only">Edit line</label>
          <textarea id={`ed-${line.id}`} autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={key} rows={2} className="field resize-y text-[15.5px] leading-relaxed" />
          <div className="mt-1.5 flex items-center gap-2"><button type="button" className="btn btn-sm btn-primary" onClick={save}>Save</button><button type="button" className="btn btn-sm btn-quiet" onClick={() => { setDraft(line.text); setEditing(false); }}>Cancel</button><span className="text-[12px] text-quiet">Enter to save · Esc to cancel</span></div>
        </div>
      ) : (
        <button type="button" onClick={() => { setDraft(line.text); setEditing(true); }} className={`rounded-md text-left text-[16px] leading-relaxed text-ink hover:bg-band/60 ${isDeva(line.text) ? 'font-[Noto_Sans_Devanagari_Variable]' : ''}`} aria-label={`Edit line: ${line.text}`}>
          {fresh && !reduce ? words.map((w, i) => (
            <motion.span key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.035, duration: 0.3, ease: EASE }} className="inline-block whitespace-pre">{w}{i < words.length - 1 ? ' ' : ''}</motion.span>
          )) : <Highlighted text={line.text} />}
          {line.edited && <span className="ml-2 align-middle text-[11px] font-semibold uppercase tracking-[0.05em] text-slate">Edited</span>}
        </button>
      )}
      <button type="button" onClick={() => onRemove(line.id)} className="btn btn-quiet size-8 p-0 text-quiet opacity-60 hover:text-clay hover:opacity-100 focus-visible:opacity-100 group-hover:opacity-100" aria-label="Delete line"><Trash2 className="size-4" /></button>
    </li>
  );
}

function Highlighted({ text }: { text: string }) {
  const drugs = findDrugs(text);
  if (!drugs.length) return <>{text}</>;
  const out: React.ReactNode[] = [];
  let i = 0;
  drugs.forEach((d, k) => {
    const alias = d.drug.aliases.find((a) => text.slice(d.index).toLowerCase().startsWith(a.toLowerCase())) ?? d.drug.aliases[0];
    out.push(text.slice(i, d.index));
    out.push(<strong key={k} className="font-semibold underline decoration-pine/50 decoration-dotted underline-offset-4">{text.slice(d.index, d.index + alias.length)}</strong>);
    i = d.index + alias.length;
  });
  out.push(text.slice(i));
  return <>{out}</>;
}

function AddLine({ onAdd, speaker }: { onAdd: (t: string, s: Speaker) => void; speaker: Speaker }) {
  const [t, setT] = useState('');
  const [s, setS] = useState<Speaker>(speaker);
  useEffect(() => setS(speaker), [speaker]);
  return (
    <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (t.trim()) { onAdd(t.trim(), s); setT(''); } }}>
      <label htmlFor="add-sp" className="sr-only">Speaker for typed line</label>
      <select id="add-sp" value={s} onChange={(e) => setS(e.target.value as Speaker)} className="field w-[116px] shrink-0"><option value="doctor">Doctor</option><option value="patient">Patient</option></select>
      <label htmlFor="add-t" className="sr-only">Type a transcript line</label>
      <input id="add-t" value={t} onChange={(e) => setT(e.target.value)} placeholder="Type a line, e.g. “BP 130/84, pulse 80”" className="field" autoComplete="off" />
      <button type="submit" className="btn btn-secondary shrink-0" aria-label="Add line"><Plus className="size-4" aria-hidden="true" /><span className="max-sm:hidden">Add</span></button>
    </form>
  );
}

/* ---------- extracted facts ---------- */
function FactsPanel({ facts, patient, onShow }: { facts: Fact[]; patient: Patient; onShow: (lineId: string) => void }) {
  const seen = new Set<string>();
  const uniq = facts.filter((f) => { const k = `${f.kind}:${f.label}:${f.detail ?? ''}`; if (seen.has(k) || (f.kind === 'symptom' && !f.detail && facts.some((g) => g.kind === 'symptom' && g.label === f.label && g.detail && g !== f))) return false; seen.add(k); return true; });
  return (
    <section aria-labelledby="fx-h" className="rounded-[16px] border hair bg-sheet">
      <div className="flex items-center justify-between gap-3 border-b hair px-5 py-4">
        <div>
          <h2 id="fx-h" className="text-[15px] font-semibold">Clinical information</h2>
          <p className="text-[12.5px] text-quiet">Picked out of the transcript as it grows. Click one to see its line.</p>
        </div>
        <SimTag>Simulated extraction</SimTag>
      </div>
      <div className="space-y-4 px-5 py-4">
        {uniq.length === 0 && <p className="py-4 text-[13.5px] text-quiet">Symptoms, vitals, examination findings, medicines, tests, advice and follow-up will appear here as they are said.</p>}
        {GROUPS.map((g) => {
          const items = uniq.filter((f) => f.kind === g.kind);
          if (!items.length) return null;
          return (
            <div key={g.kind}>
              <h3 className="mb-1.5 flex items-center gap-2 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-quiet">{g.label}<span className="mono text-[10.5px]">{items.length}</span></h3>
              <ul className="flex flex-wrap gap-1.5">
                <AnimatePresence initial={false}>
                  {items.map((f) => {
                    const med = f.kind === 'medicine' ? findDrugs(f.label)[0]?.drug : undefined;
                    const conflict = med && allergyConflict(med, patient);
                    const incomplete = f.kind === 'medicine' && (f.detail ?? '').split(' · ').length < 3;
                    return (
                      <motion.li key={f.id} layout initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0, transition: { duration: 0.32, ease: EASE } }} exit={{ opacity: 0 }}>
                        <button type="button" onClick={() => onShow(f.lineId)} className={`flex max-w-full flex-col items-start rounded-lg border px-2.5 py-1.5 text-left transition-colors hover:border-line-strong ${conflict ? 'border-clay/40 bg-clay-soft/60' : f.negative ? 'border-dashed border-line-strong bg-canvas' : 'hair bg-canvas'}`}>
                          <span className={`text-[13.5px] font-semibold ${f.negative ? 'text-quiet' : ''}`}>{f.negative ? `No ${f.label.toLowerCase()}` : f.label}</span>
                          {f.detail && !f.negative && <span className="mono text-[11.5px] text-ink-2">{f.detail}</span>}
                          {conflict && <span className="mt-0.5 flex items-center gap-1 text-[11.5px] font-semibold text-clay"><AlertTriangle className="size-3" aria-hidden="true" />Allergy: {conflict.substance}</span>}
                          {incomplete && !conflict && <span className="mt-0.5 text-[11.5px] font-semibold text-voice-ink">Instructions incomplete</span>}
                        </button>
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function ContextPanel({ patient }: { patient: Patient }) {
  const consultations = useStore((s) => s.consultations);
  const last = consultations.filter((c) => c.patientId === patient.id && c.status === 'approved').sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
  const lv = latestVitals(patient);
  return (
    <section aria-labelledby="ctx-h" className="rounded-[16px] border hair bg-sheet px-5 py-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 id="ctx-h" className="text-[15px] font-semibold">Patient context</h2>
        <Link to={`/app/patients/${patient.id}`} className="tap text-[13px] font-semibold text-pine hover:underline underline-offset-2">Full record</Link>
      </div>
      <dl className="space-y-3 text-[13.5px]">
        <div><dt className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-quiet">Allergies</dt><dd className="mt-1"><AllergyChips allergies={patient.allergies} size="sm" /></dd></div>
        <div><dt className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-quiet">Conditions</dt><dd className="mt-0.5">{patient.conditions.join('; ') || 'None recorded'}</dd></div>
        <div><dt className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-quiet">Current medicines</dt><dd className="mt-0.5">{patient.medicines.map((m) => `${m.name} ${m.dose} ${m.frequency}`).join('; ') || 'None recorded'}</dd></div>
        {lv && <div><dt className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-quiet">Last vitals · {fmtDate(lv.date)}</dt><dd className="mono mt-0.5 text-[12.5px]">{vitalsText(lv)}</dd></div>}
        {last && <div><dt className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-quiet">Last visit · {fmtDate(last.startedAt)}</dt><dd className="mt-0.5">{last.reason}. {last.summary}</dd></div>}
      </dl>
    </section>
  );
}

/* ---------- processing ---------- */
function ProcessingOverlay({ step }: { step: number }) {
  return (
    <AnimatePresence>
      {step >= 0 && (
        <motion.div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div role="dialog" aria-modal="true" aria-labelledby="proc-h" initial={{ opacity: 0, y: 12, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.3, ease: EASE } }}
            className="w-full max-w-[460px] rounded-[20px] bg-sheet p-6 shadow-lift">
            <div className="mb-1 flex items-center justify-between"><h2 id="proc-h" className="font-display text-[24px]">Drafting notes</h2><SimTag /></div>
            <p className="mb-5 text-[13px] text-quiet">Rule-based processing in this demo. Nothing is invented: what was not said is marked Missing.</p>
            <div className="mb-5 h-1 overflow-hidden rounded-full bg-band">
              <motion.div className="h-full origin-left rounded-full bg-pine" initial={{ scaleX: 0 }} animate={{ scaleX: Math.min(1, step / STEPS.length) }} transition={{ duration: 0.5, ease: 'linear' }} />
            </div>
            <ol className="space-y-2.5" aria-live="polite">
              {STEPS.map((s, i) => {
                const done = step > i, cur = step === i;
                return (
                  <li key={s} className={`flex items-center gap-3 text-[14px] ${done ? 'text-ink' : cur ? 'text-ink' : 'text-quiet'}`}>
                    <span className={`grid size-5 place-items-center rounded-full border ${done ? 'border-pine bg-pine text-sheet' : cur ? 'border-pine' : 'border-line-strong'}`}>
                      {done ? <Check className="size-3" strokeWidth={3} aria-hidden="true" /> : cur ? <span className="size-1.5 rounded-full bg-pine" /> : null}
                    </span>
                    {s}{done && <span className="sr-only"> done</span>}
                  </li>
                );
              })}
            </ol>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------- ended state ---------- */
function EndedConsultation({ id }: { id: string }) {
  const c = useStore((s) => s.consultations.find((x) => x.id === id))!;
  const p = useStore((s) => s.patients.find((x) => x.id === c.patientId))!;
  return (
    <div className="mx-auto max-w-[860px]">
      <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-1.5 text-[13px] text-quiet">
        <Link to={`/app/patients/${p.id}`} className="font-medium hover:text-ink">{p.name}</Link><ChevronRight className="size-3.5" aria-hidden="true" /><span className="text-ink-2">Consultation {c.id}</span>
      </nav>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="kicker mb-2">{fmtDate(c.startedAt)} · {LANG_LABEL[c.language]}</div>
          <h1 className="font-display text-[clamp(1.85rem,1.5rem+1vw,2.5rem)] leading-tight tracking-[-0.015em]">{c.reason ?? 'Consultation'}</h1>
          <p className="mt-1 text-ink-2">{p.name} · recording ended. The transcript is read-only.</p>
        </div>
        <Link to={consultationHref(c)} className="btn btn-primary"><FileText className="size-4" aria-hidden="true" />{c.status === 'notes' ? 'Review notes' : c.status === 'rx' ? 'Review prescription' : 'Open prescription'}<ArrowRight className="arrow size-4" aria-hidden="true" /></Link>
      </div>
      {c.transcript.length ? (
        <ol className="divide-y divide-line/70 rounded-[16px] border hair bg-sheet">
          {c.transcript.map((l) => (
            <li key={l.id} className="grid grid-cols-[84px_minmax(0,1fr)] gap-3 px-4 py-3">
              <span className={`h-fit w-fit rounded-md px-2 py-0.5 text-[11.5px] font-bold uppercase tracking-[0.05em] ${l.speaker === 'doctor' ? 'bg-ink text-sheet' : 'bg-voice-soft text-voice-ink'}`}>{l.speaker}</span>
              <span className="text-[15.5px] leading-relaxed"><Highlighted text={l.text} /></span>
            </li>
          ))}
        </ol>
      ) : <p className="rounded-[16px] border hair bg-sheet px-5 py-8 text-quiet">{c.summary ?? 'No transcript was stored for this visit.'}</p>}
    </div>
  );
}
