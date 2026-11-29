import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, CornerDownLeft, Mic, MicOff, Sparkles } from 'lucide-react';
import type { Patient } from '../lib/types';
import { useStore } from '../lib/store';
import { ask, SUGGESTIONS, type Answer, type SourceRef } from '../lib/history';
import { listenOnce, speechSupported } from '../lib/audio';
import { EASE, LineChart } from './ui';

export function HistoryAssistant({ patient, onSource }: { patient: Patient; onSource: (s: SourceRef) => void }) {
  const { consultations, prescriptions } = useStore();
  const [q, setQ] = useState('');
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [listening, setListening] = useState(false);
  const [voiceMsg, setVoiceMsg] = useState('');

  const run = (question: string) => {
    const text = question.trim();
    if (!text) return;
    setAnswers((a) => [ask(text, patient, consultations, prescriptions), ...a].slice(0, 4));
    setQ('');
  };
  const submit = (e: FormEvent) => { e.preventDefault(); run(q); };
  const voice = async () => {
    if (!speechSupported()) { setVoiceMsg('Voice questions need Chrome or Edge. Type the question instead.'); return; }
    setListening(true); setVoiceMsg('Listening… ask in English or Hindi');
    try {
      const heard = await listenOnce('en-IN');
      setVoiceMsg(heard ? `Heard: “${heard}”` : 'Nothing was heard. Try again or type.');
      if (heard) run(heard);
    } catch (e) {
      setVoiceMsg((e as Error).message === 'not-allowed' ? 'Microphone permission was blocked.' : 'Voice input stopped. Type the question instead.');
    } finally { setListening(false); }
  };

  return (
    <section aria-labelledby="ha-title" className="rounded-[16px] border hair bg-sheet">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b hair px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-lg bg-pine-soft text-pine"><Sparkles className="size-4" aria-hidden="true" /></span>
          <div>
            <h2 id="ha-title" className="text-[15px] font-semibold">History Assistant</h2>
            <p className="text-[12.5px] text-quiet">Answers only from {patient.name.split(' ')[0]}’s recorded vitals, labs, medicines, allergies and visits.</p>
          </div>
        </div>
      </div>
      <div className="p-5">
        <form onSubmit={submit} className="flex gap-2">
          <label htmlFor="ha-q" className="sr-only">Ask about this patient’s records</label>
          <div className="relative flex-1">
            <input id="ha-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask a question, e.g. How has BP changed since June?" className="field h-11 pr-10" autoComplete="off" />
            <CornerDownLeft className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-quiet" aria-hidden="true" />
          </div>
          <button type="button" onClick={voice} aria-pressed={listening} aria-label={listening ? 'Listening' : 'Ask by voice'}
            className={`btn size-11 shrink-0 p-0 ${listening ? 'bg-voice text-sheet' : 'btn-secondary'}`}>
            {listening ? <MicOff className="size-[18px]" /> : <Mic className="size-[18px]" />}
          </button>
          <button type="submit" className="btn btn-primary h-11 max-sm:hidden">Ask</button>
        </form>
        <p className="mt-2 min-h-[18px] text-[12.5px] text-quiet" role="status" aria-live="polite">{voiceMsg}</p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {SUGGESTIONS.map((s) => (
            <button key={s} type="button" onClick={() => run(s)} className="rounded-full border hair bg-canvas px-3 py-1.5 text-[12.5px] font-medium text-ink-2 transition-colors hover:border-line-strong hover:text-ink">{s}</button>
          ))}
        </div>

        <div className="mt-4 space-y-4" aria-live="polite">
          <AnimatePresence initial={false}>
            {answers.map((a, i) => (
              <motion.article key={`${a.question}-${answers.length - i}`} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.36, ease: EASE } }} exit={{ opacity: 0 }}
                className={`rounded-[14px] border p-4 ${i === 0 ? 'border-line-strong bg-canvas/60' : 'hair opacity-75'}`}>
                <div className="kicker mb-1.5">You asked</div>
                <p className="font-semibold">{a.question}</p>
                <p className={`mt-2 text-[14.5px] leading-relaxed ${a.found ? 'text-ink' : 'text-clay'}`}>{a.text}</p>
                {i === 0 && a.chart && <div className="mt-4"><LineChart series={a.chart.series} label={`${a.chart.series.map((s) => s.label).join(' and ')} over time`} /></div>}
                {i === 0 && a.table && (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full min-w-[420px] text-[13px]">
                      <thead><tr className="border-b hair text-left text-[11.5px] uppercase tracking-[0.05em] text-quiet">{a.table.head.map((h) => <th key={h} className="py-2 pr-3 font-semibold">{h}</th>)}<th className="py-2 font-semibold">Source</th></tr></thead>
                      <tbody>
                        {a.table.rows.map((r, ri) => (
                          <tr key={ri} className="border-b hair last:border-b-0">
                            {r.cells.map((c, ci) => <td key={ci} className={`py-2 pr-3 ${ci === 1 ? 'mono font-medium' : ''}`}>{c}</td>)}
                            <td className="py-2"><SourceButton s={r.source} onSource={onSource} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {a.sources.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t hair pt-3">
                    <span className="mr-1 text-[12px] font-semibold text-quiet">Sources</span>
                    {a.sources.slice(0, 6).map((s) => <SourceButton key={s.id} s={s} onSource={onSource} />)}
                    {a.sources.length > 6 && <span className="text-[12px] text-quiet">+{a.sources.length - 6} more</span>}
                  </div>
                )}
              </motion.article>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}

function SourceButton({ s, onSource }: { s: SourceRef; onSource: (s: SourceRef) => void }) {
  return (
    <button type="button" onClick={() => onSource(s)} className="inline-flex items-center gap-1 rounded-md bg-slate-soft px-2 py-1 text-[12px] font-semibold text-slate transition-colors hover:bg-slate hover:text-sheet">
      <span className="size-1.5 rounded-[1px] bg-current" aria-hidden="true" />{s.label}<ArrowUpRight className="size-3" aria-hidden="true" />
    </button>
  );
}
