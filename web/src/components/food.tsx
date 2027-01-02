import { ImagePlus, UtensilsCrossed } from 'lucide-react';
import { useId, useState, type ChangeEvent } from 'react';
import type { Macros } from '../api/types';
import { oneDecimal } from '../lib/format';
import { sized } from '../lib/photo';
import { uploadPhoto } from '../lib/upload';
import { errorMessage } from '../lib/errors';

/** A photo. Falls back to a plain tile when there is none or it fails to load. */
export function Thumb({ src, category, width = 480 }: { src: string; category?: string; width?: number }) {
  const [failed, setFailed] = useState(false);
  if (src && !failed) return <img className="thumb" src={sized(src, width)} alt="" loading="lazy" onError={() => setFailed(true)} />;
  return <span className={`thumb no-photo${category ? ` cat-${category}` : ''}`} aria-hidden="true"><UtensilsCrossed size={24} /></span>;
}

const MACROS = [['protein', 'Protein', 4], ['carbs', 'Carbs', 4], ['fat', 'Fat', 9]] as const;

/** Where the calories come from: each part is a macro's share of the energy. */
export function MacroSplit({ macros }: { macros: Macros }) {
  const energy = MACROS.map(([key, label, perGram]) => ({ key, label, grams: macros[key], kcal: macros[key] * perGram }));
  const total = energy.reduce((sum, m) => sum + m.kcal, 0);
  return (
    <div className="split">
      {total > 0 && <div className="split-bar" aria-hidden="true">{energy.map((m) => <span key={m.key} className={`m-${m.key}`} style={{ width: `${(m.kcal / total) * 100}%` }} />)}</div>}
      <dl>{energy.map((m) => <div key={m.key}><dt><i className={`m-${m.key}`} />{m.label}</dt><dd>{oneDecimal(m.grams)} g{total > 0 && <small>{Math.round((m.kcal / total) * 100)}%</small>}</dd></div>)}</dl>
    </div>
  );
}

export function Steps({ steps }: { steps: string[] }) {
  return steps.length ? <section className="card"><h2>How to make it</h2><ol className="steps">{steps.map((s, i) => <li key={i}>{s}</li>)}</ol></section> : null;
}

export function LinesField({ label, hint, value, onChange }: { label: string; hint: string; value: string; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} rows={5} value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={`${id}-note`} />
      <p className="note" id={`${id}-note`}>{hint}</p>
    </div>
  );
}
export const lines = (text: string): string[] => text.split('\n').map((l) => l.trim()).filter(Boolean);

/** Number from a form field. Accepts "7,5" as well as "7.5". Empty counts as 0. */
export const num = (text: string): number => Number(text.trim().replace(',', '.') || 0);

export function PhotoField({ value, resource, onChange, onBusy }: { value: string; resource: 'meal' | 'recipe'; onChange: (url: string) => void; onBusy: (busy: boolean) => void }) {
  const id = useId();
  const [state, setState] = useState<{ busy: boolean; error?: string }>({ busy: false });
  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setState({ busy: true }); onBusy(true);
    try {
      onChange(await uploadPhoto(file, resource));
      setState({ busy: false });
    } catch (error) {
      setState({ busy: false, error: error instanceof Error ? error.message : errorMessage(error) });
    } finally { onBusy(false); }
  }
  return (
    <div className="field">
      <span className="label">Photo (optional)</span>
      <label className="drop">
        {value ? <img src={sized(value, 480)} alt="Chosen photo" /> : <span><ImagePlus size={26} aria-hidden="true" />{state.busy ? 'Uploading…' : 'Choose a photo'}</span>}
        <input id={id} aria-label="Photo (optional)" type="file" accept="image/*" disabled={state.busy} onChange={(e) => void choose(e)} />
      </label>
      {value && <button type="button" className="link" onClick={() => onChange('')}>Remove photo</button>}
      {state.busy && <p className="note" role="status">Uploading…</p>}
      {state.error && <p className="note note-error" role="alert">{state.error}</p>}
    </div>
  );
}
