import { useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useStore } from '../lib/store';
import type { Lang, Sex } from '../lib/types';

interface Props { onCreated: (id: string) => void; onCancel?: () => void; submitLabel?: string }

export function AddPatientForm({ onCreated, onCancel, submitLabel = 'Add patient' }: Props) {
  const addPatient = useStore((s) => s.addPatient);
  const [f, setF] = useState({ name: '', age: '', sex: '' as Sex | '', phone: '', city: '', language: 'hinglish' as Lang, conditions: '' });
  const [allergies, setAllergies] = useState<{ substance: string; reaction: string }[]>([]);
  const [noAllergies, setNoAllergies] = useState(false);
  const [meds, setMeds] = useState<{ name: string; dose: string; frequency: string }[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const err: Record<string, string> = {};
    if (f.name.trim().length < 2) err.name = 'Enter the patient’s full name.';
    const age = Number(f.age);
    if (!f.age || !Number.isInteger(age) || age < 0 || age > 120) err.age = 'Enter an age between 0 and 120.';
    if (!f.sex) err.sex = 'Choose the patient’s sex.';
    if (!noAllergies && !allergies.some((a) => a.substance.trim())) err.allergies = 'Record an allergy, or confirm there are no known allergies.';
    setErrors(err);
    if (Object.keys(err).length) {
      document.getElementById(`ap-${Object.keys(err)[0]}`)?.focus();
      return;
    }
    const id = addPatient({
      name: f.name.trim().replace(/\s+/g, ' '), age, sex: f.sex as Sex, phone: f.phone.trim() || 'Not recorded', city: f.city.trim() || 'Not recorded', language: f.language,
      conditions: f.conditions.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean),
      allergies: noAllergies ? [] : allergies.filter((a) => a.substance.trim()).map((a) => ({ substance: a.substance.trim(), reaction: a.reaction.trim() || 'reaction not recorded' })),
      medicines: meds.filter((m) => m.name.trim()).map((m) => ({ name: m.name.trim(), dose: m.dose.trim() || 'dose not recorded', frequency: m.frequency.trim() || 'frequency not recorded' })),
    });
    onCreated(id);
  };

  const Err = ({ k }: { k: string }) => (errors[k] ? <p id={`ap-${k}-err`} className="mt-1.5 text-[12.5px] font-medium text-clay">{errors[k]}</p> : null);
  const inv = (k: string) => ({ 'aria-invalid': !!errors[k], 'aria-describedby': errors[k] ? `ap-${k}-err` : undefined });

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {Object.keys(errors).length > 0 && (
        <div role="alert" className="rounded-xl bg-clay-soft px-4 py-3 text-[13.5px] text-clay">
          <strong className="font-semibold">Check {Object.keys(errors).length} field{Object.keys(errors).length > 1 ? 's' : ''}.</strong> Nothing was saved.
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_96px_140px]">
        <div><label className="label" htmlFor="ap-name">Full name</label><input id="ap-name" className="field" value={f.name} onChange={set('name')} autoComplete="off" {...inv('name')} /><Err k="name" /></div>
        <div><label className="label" htmlFor="ap-age">Age</label><input id="ap-age" className="field mono" inputMode="numeric" value={f.age} onChange={set('age')} {...inv('age')} /><Err k="age" /></div>
        <div>
          <label className="label" htmlFor="ap-sex">Sex</label>
          <select id="ap-sex" className="field" value={f.sex} onChange={set('sex')} {...inv('sex')}>
            <option value="">Choose</option><option value="F">Female</option><option value="M">Male</option><option value="O">Other</option>
          </select><Err k="sex" />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div><label className="label" htmlFor="ap-phone">Phone <span className="font-normal text-quiet">(optional)</span></label><input id="ap-phone" className="field mono" inputMode="tel" value={f.phone} onChange={set('phone')} /></div>
        <div><label className="label" htmlFor="ap-city">Area or city <span className="font-normal text-quiet">(optional)</span></label><input id="ap-city" className="field" value={f.city} onChange={set('city')} /></div>
        <div>
          <label className="label" htmlFor="ap-lang">Consultation language</label>
          <select id="ap-lang" className="field" value={f.language} onChange={set('language')}>
            <option value="hinglish">Hinglish</option><option value="hi">Hindi</option><option value="en">English</option>
          </select>
        </div>
      </div>
      <div>
        <label className="label" htmlFor="ap-conditions">Known conditions <span className="font-normal text-quiet">(comma separated, optional)</span></label>
        <input id="ap-conditions" className="field" value={f.conditions} onChange={set('conditions')} placeholder="e.g. Type 2 diabetes, Hypertension" />
      </div>

      <fieldset aria-describedby={errors.allergies ? 'ap-allergies-err' : undefined}>
        <legend className="label">Drug allergies</legend>
        <label className="mb-2 flex min-h-8 items-center gap-2 text-[13.5px]">
          <input id="ap-allergies" type="checkbox" className="size-4 accent-[var(--color-pine)]" checked={noAllergies} onChange={(e) => { setNoAllergies(e.target.checked); if (e.target.checked) setAllergies([]); }} />
          No known drug allergies
        </label>
        {!noAllergies && (
          <div className="space-y-2">
            {allergies.map((a, i) => (
              <div key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_40px] gap-2">
                <input aria-label={`Allergy ${i + 1} substance`} className="field" placeholder="Substance, e.g. Penicillin" value={a.substance} onChange={(e) => setAllergies((x) => x.map((y, j) => (j === i ? { ...y, substance: e.target.value } : y)))} />
                <input aria-label={`Allergy ${i + 1} reaction`} className="field" placeholder="Reaction" value={a.reaction} onChange={(e) => setAllergies((x) => x.map((y, j) => (j === i ? { ...y, reaction: e.target.value } : y)))} />
                <button type="button" className="btn btn-quiet size-10 p-0" aria-label={`Remove allergy ${i + 1}`} onClick={() => setAllergies((x) => x.filter((_, j) => j !== i))}><Trash2 className="size-4" /></button>
              </div>
            ))}
            <button type="button" className="btn btn-sm btn-secondary" onClick={() => setAllergies((x) => [...x, { substance: '', reaction: '' }])}><Plus className="size-3.5" aria-hidden="true" />Add allergy</button>
          </div>
        )}
        <Err k="allergies" />
      </fieldset>

      <fieldset>
        <legend className="label">Current medicines <span className="font-normal text-quiet">(optional)</span></legend>
        <div className="space-y-2">
          {meds.map((m, i) => (
            <div key={i} className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,0.8fr)_minmax(0,1fr)_40px] gap-2">
              <input aria-label={`Medicine ${i + 1} name`} className="field" placeholder="Name" value={m.name} onChange={(e) => setMeds((x) => x.map((y, j) => (j === i ? { ...y, name: e.target.value } : y)))} />
              <input aria-label={`Medicine ${i + 1} dose`} className="field mono" placeholder="Dose" value={m.dose} onChange={(e) => setMeds((x) => x.map((y, j) => (j === i ? { ...y, dose: e.target.value } : y)))} />
              <input aria-label={`Medicine ${i + 1} frequency`} className="field" placeholder="Frequency" value={m.frequency} onChange={(e) => setMeds((x) => x.map((y, j) => (j === i ? { ...y, frequency: e.target.value } : y)))} />
              <button type="button" className="btn btn-quiet size-10 p-0" aria-label={`Remove medicine ${i + 1}`} onClick={() => setMeds((x) => x.filter((_, j) => j !== i))}><Trash2 className="size-4" /></button>
            </div>
          ))}
          <button type="button" className="btn btn-sm btn-secondary" onClick={() => setMeds((x) => [...x, { name: '', dose: '', frequency: '' }])}><Plus className="size-3.5" aria-hidden="true" />Add medicine</button>
        </div>
      </fieldset>

      <div className="flex flex-col-reverse gap-2 border-t hair pt-5 sm:flex-row sm:justify-end">
        {onCancel && <button type="button" className="btn btn-secondary" onClick={onCancel}>Cancel</button>}
        <button type="submit" className="btn btn-primary">{submitLabel}</button>
      </div>
    </form>
  );
}
