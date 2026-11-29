import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Check, ChevronRight, FileText, PenLine, Plus, Trash2 } from 'lucide-react';
import { AllergyChips, EASE, Modal, SimTag, SourceTag, useTitle } from '../../components/ui';
import { useStore } from '../../lib/store';
import { fmtDate, fmtTime, sexLabel } from '../../lib/records';
import type { NoteKey, NoteLine, Source } from '../../lib/types';
import NotFound from '../NotFound';

export default function NotesReview() {
  const { id } = useParams();
  const store = useStore();
  const c = store.consultations.find((x) => x.id === id);
  const p = c && store.patients.find((x) => x.id === c.patientId);
  useTitle(p ? `Clinical notes · ${p.name} · Cura` : 'Clinical notes · Cura');
  const nav = useNavigate();
  const [confirm, setConfirm] = useState(false);
  const [focusLine, setFocusLine] = useState<string | null>(null);
  if (!c || !p) return <NotFound inApp what="consultation" />;
  if (!c.notes) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center">
        <h1 className="font-display text-3xl">Notes are not ready yet</h1>
        <p className="mt-2 text-ink-2">This consultation is still recording. End it to draft the clinical notes.</p>
        <Link to={`/app/consultations/${c.id}`} className="btn btn-primary mt-6">Back to the consultation<ArrowRight className="arrow size-4" aria-hidden="true" /></Link>
      </div>
    );
  }
  const locked = c.status === 'approved';
  const all = c.notes.flatMap((s) => s.lines.map((l) => ({ ...l, section: s.title, key: s.key })));
  const count = (src: Source) => all.filter((l) => l.source === src && !l.edited).length;
  const pending = all.filter((l) => (l.source === 'review' || l.source === 'missing') && !l.edited);

  const generate = () => {
    store.generateRx(c.id);
    nav(`/app/consultations/${c.id}/prescription`);
  };

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1.5 text-[13px] text-quiet">
        <Link to={`/app/patients/${p.id}`} className="font-medium hover:text-ink">{p.name}</Link><ChevronRight className="size-3.5" aria-hidden="true" />
        <Link to={`/app/consultations/${c.id}`} className="font-medium hover:text-ink">Consultation {c.id}</Link><ChevronRight className="size-3.5" aria-hidden="true" /><span className="text-ink-2">Notes</span>
      </nav>
      <Stepper current={2} />

      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="kicker mb-2">{fmtDate(c.startedAt)} · {fmtTime(c.startedAt)} · {locked ? 'Approved, read-only' : 'Draft · awaiting your review'}</div>
          <h1 className="font-display text-[clamp(1.85rem,1.5rem+1vw,2.5rem)] leading-[1.08] tracking-[-0.015em]">Clinical notes</h1>
          <p className="mt-1.5 text-[14.5px] text-ink-2">{p.name} · <span className="mono">{p.id}</span> · {p.age} · {sexLabel(p.sex)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to={`/app/consultations/${c.id}`} className="btn btn-secondary"><FileText className="size-4" aria-hidden="true" />Transcript</Link>
          {!locked && <button type="button" onClick={() => (c.rx ? setConfirm(true) : generate())} className="btn btn-primary">Generate prescription draft<ArrowRight className="arrow size-4" aria-hidden="true" /></button>}
        </div>
      </header>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        {/* the case paper */}
        <article aria-label="Note sections" className="overflow-hidden rounded-[18px] border hair bg-sheet shadow-sheet">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b hair bg-canvas/70 px-6 py-3.5">
            <div className="flex flex-wrap items-center gap-2"><SourceTag source="consultation" /><SourceTag source="records" /><SourceTag source="review" /><SourceTag source="missing" /></div>
            <SimTag>Simulated drafting</SimTag>
          </div>
          {c.notes.map((s, si) => (
            <section key={s.key} aria-labelledby={`sec-${s.key}`} className="grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-2 border-b hair px-4 py-5 last:border-b-0 sm:px-6 md:grid-cols-[180px_minmax(0,1fr)]">
              <div className="flex items-start justify-between gap-3 md:block">
                <h2 id={`sec-${s.key}`} className="min-w-0 font-display text-[19px] leading-tight tracking-[-0.005em]"><span className="mono mr-2 text-[11px] text-quiet">{String(si + 1).padStart(2, '0')}</span>{s.title}</h2>
                {!locked && <button type="button" onClick={() => { store.addNoteLine(c.id, s.key); }} className="btn btn-sm btn-quiet mt-0 shrink-0 text-[12.5px] md:-ml-2 md:mt-2"><Plus className="size-3.5" aria-hidden="true" />Add line</button>}
              </div>
              <ul className="space-y-1.5">
                <AnimatePresence initial={false}>
                  {s.lines.map((l) => (
                    <NoteRow key={l.id} line={l} locked={locked} autoFocus={focusLine === l.id || (l.text === '' && l.edited === true)}
                      onSave={(t) => store.updateNoteLine(c.id, s.key as NoteKey, l.id, t)}
                      onConfirm={() => store.patchNoteLine(c.id, s.key as NoteKey, l.id, { edited: true, source: 'consultation', hint: undefined })}
                      onRemove={() => store.removeNoteLine(c.id, s.key as NoteKey, l.id)} />
                  ))}
                </AnimatePresence>
              </ul>
            </section>
          ))}
        </article>

        {/* review rail */}
        <aside aria-label="Review checklist" className="xl:sticky xl:top-8 xl:self-start">
          <div className="rounded-[16px] border hair bg-sheet p-5">
            <h2 className="text-[15px] font-semibold">Before the prescription</h2>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-center">
              {(['consultation', 'records', 'review', 'missing'] as Source[]).map((src) => (
                <div key={src} className="rounded-lg bg-canvas px-2 py-2.5">
                  <dd className="font-display text-[26px] leading-none">{count(src)}</dd>
                  <dt className="mt-1 text-[11.5px] font-semibold text-quiet">{src === 'consultation' ? 'From consultation' : src === 'records' ? 'From records' : src === 'review' ? 'Needs review' : 'Missing'}</dt>
                </div>
              ))}
            </dl>
            {pending.length > 0 ? (
              <>
                <p className="mt-4 text-[13px] text-ink-2">Look at these before generating. Missing items stay missing: Cura never fills them in.</p>
                <ul className="mt-2 space-y-1">
                  {pending.map((l) => (
                    <li key={l.id}>
                      <button type="button" onClick={() => { setFocusLine(l.id); document.getElementById(`nl-${l.id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }}
                        className="flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] hover:bg-band/70">
                        <span className={`mt-1.5 size-2 shrink-0 rounded-full ${l.source === 'missing' ? 'border-[1.5px] border-dashed border-clay' : 'bg-voice'}`} aria-hidden="true" />
                        <span><span className="font-semibold">{l.section}</span><span className="block text-quiet">{l.hint ?? (l.source === 'missing' ? 'Missing' : 'Needs review')}</span></span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            ) : <p className="mt-4 flex items-center gap-2 text-[13px] font-semibold text-pine"><Check className="size-4" aria-hidden="true" />Every line reviewed.</p>}
            <div className="mt-4 border-t hair pt-4">
              <div className="mb-1 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-quiet">Allergies on record</div>
              <AllergyChips allergies={p.allergies} size="sm" />
            </div>
            {!locked && <button type="button" onClick={() => (c.rx ? setConfirm(true) : generate())} className="btn btn-primary mt-5 w-full">Generate prescription draft<ArrowRight className="arrow size-4" aria-hidden="true" /></button>}
            {c.rx && !locked && <Link to={`/app/consultations/${c.id}/prescription`} className="btn btn-quiet mt-1 w-full">Open current draft</Link>}
          </div>
        </aside>
      </div>

      <Modal open={confirm} onClose={() => setConfirm(false)} title="Replace the prescription draft?" description="A draft already exists. Generating again rebuilds it from these notes, and edits made on the prescription page are lost.">
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Link to={`/app/consultations/${c.id}/prescription`} className="btn btn-secondary">Keep the current draft</Link>
          <button type="button" className="btn btn-primary" onClick={generate}>Rebuild the draft</button>
        </div>
      </Modal>
    </div>
  );
}

function NoteRow({ line, locked, autoFocus, onSave, onConfirm, onRemove }: { line: NoteLine; locked: boolean; autoFocus: boolean; onSave: (t: string) => void; onConfirm: () => void; onRemove: () => void }) {
  const [editing, setEditing] = useState(autoFocus && !locked);
  const [draft, setDraft] = useState(line.source === 'missing' && !line.edited ? '' : line.text);
  const ta = useRef<HTMLTextAreaElement>(null);
  const reduce = useReducedMotion();
  useEffect(() => { if (autoFocus && !locked) setEditing(true); }, [autoFocus, locked]);
  useEffect(() => { if (editing && ta.current) { ta.current.focus(); ta.current.style.height = 'auto'; ta.current.style.height = `${ta.current.scrollHeight}px`; } }, [editing]);
  const save = () => { const t = draft.trim(); if (t) onSave(t); else if (line.text === '') onRemove(); setEditing(false); };
  const missing = line.source === 'missing' && !line.edited;
  return (
    <motion.li id={`nl-${line.id}`} layout={!reduce} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.24, ease: EASE } }} exit={{ opacity: 0, transition: { duration: 0.12 } }}
      className={`group relative rounded-[10px] ${missing ? 'border border-dashed border-clay/40 bg-clay-soft/30' : line.source === 'review' && !line.edited ? 'bg-voice-soft/40' : ''}`}>
      {editing ? (
        <div className="p-2">
          <label htmlFor={`ta-${line.id}`} className="sr-only">Edit note line</label>
          <textarea id={`ta-${line.id}`} ref={ta} value={draft} rows={1} placeholder={line.hint ?? 'Write this line'}
            onChange={(e) => { setDraft(e.target.value); e.target.style.height = 'auto'; e.target.style.height = `${e.target.scrollHeight}px`; }}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); save(); } if (e.key === 'Escape') { setDraft(line.text); setEditing(false); } }}
            className="field resize-none text-[15px] leading-relaxed" />
          <div className="mt-1.5 flex flex-wrap items-center gap-2"><button type="button" className="btn btn-sm btn-primary" onClick={save}>Save line</button><button type="button" className="btn btn-sm btn-quiet" onClick={() => { setDraft(line.text); setEditing(false); }}>Cancel</button><span className="text-[12px] text-quiet">Enter saves · Shift+Enter new line</span></div>
        </div>
      ) : (
        <div className="flex items-start gap-3 px-2.5 py-2">
          <div className="min-w-0 flex-1">
            {locked ? <p className={`text-[15px] leading-relaxed ${missing ? 'text-clay' : ''}`}>{line.text}</p> : (
              <button type="button" onClick={() => setEditing(true)} className={`w-full rounded text-left text-[15px] leading-relaxed ${missing ? 'italic text-clay' : 'text-ink'} hover:underline hover:decoration-line-strong hover:underline-offset-4`}>
                {line.text || <span className="text-quiet">Empty line</span>}
              </button>
            )}
            {line.hint && !line.edited && <p className="mt-0.5 text-[12.5px] font-medium text-ink-2">{line.hint}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {line.edited ? <span className="inline-flex items-center gap-1 rounded-full border border-ink/20 px-2 py-[3px] text-[11.5px] font-semibold text-ink-2"><PenLine className="size-3" aria-hidden="true" />Doctor edit</span> : <SourceTag source={line.source} />}
            {!locked && line.source === 'review' && !line.edited && <button type="button" onClick={onConfirm} className="btn btn-sm btn-secondary h-7 min-h-7 px-2 text-[12px]" aria-label={`Mark reviewed: ${line.text}`}><Check className="size-3.5" aria-hidden="true" />Reviewed</button>}
            {!locked && <button type="button" onClick={onRemove} className="btn btn-quiet size-7 min-h-7 p-0 text-quiet opacity-50 hover:text-clay hover:opacity-100 focus-visible:opacity-100 group-hover:opacity-100" aria-label="Delete line"><Trash2 className="size-3.5" /></button>}
          </div>
        </div>
      )}
    </motion.li>
  );
}

export function Stepper({ current }: { current: 0 | 1 | 2 | 3 }) {
  const steps = ['Speak', 'Structure', 'Review', 'Approve'];
  return (
    <ol aria-label="Progress" className="mb-6 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px]">
      {steps.map((s, i) => (
        <li key={s} className="flex items-center gap-2" aria-current={i === current ? 'step' : undefined}>
          <span className={`grid size-5 place-items-center rounded-full text-[10.5px] font-bold ${i < current ? 'bg-pine text-sheet' : i === current ? 'bg-ink text-sheet' : 'bg-band text-quiet'}`}>{i < current ? <Check className="size-3" strokeWidth={3} aria-hidden="true" /> : i + 1}</span>
          <span className={`font-semibold ${i === current ? 'text-ink' : 'text-quiet'}`}>{s}</span>
          {i < steps.length - 1 && <span className={`h-px w-6 ${i < current ? 'bg-pine' : 'bg-line-strong'}`} aria-hidden="true" />}
        </li>
      ))}
    </ol>
  );
}
