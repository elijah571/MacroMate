import { useId, useState, type ChangeEvent } from 'react';
import type { Macros } from '../api/types';
import { oneDecimal, whole } from '../lib/format';
import { uploadPhoto } from '../lib/upload';
import { errorMessage } from '../lib/errors';

/** A small photo. Falls back to a plain tile when there is none or it fails to load. */
export function Thumb({ src, category }: { src: string; category?: string }) {
  const [failed, setFailed] = useState(false);
  if (src && !failed) return <img src={src} alt="" loading="lazy" width="56" height="56" onError={() => setFailed(true)} />;
  return <span className={`no-photo${category ? ` cat-${category}` : ''}`} aria-hidden="true" />;
}

export function MacroList({ macros }: { macros: Macros }) {
  return (
    <dl className="macros">
      <div><dt>Calories</dt><dd>{whole(macros.calories)} kcal</dd></div>
      <div><dt>Protein</dt><dd>{oneDecimal(macros.protein)} g</dd></div>
      <div><dt>Carbs</dt><dd>{oneDecimal(macros.carbs)} g</dd></div>
      <div><dt>Fat</dt><dd>{oneDecimal(macros.fat)} g</dd></div>
    </dl>
  );
}

export function Steps({ steps }: { steps: string[] }) {
  return steps.length ? <><h2>How to make it</h2><ol className="steps">{steps.map((s, i) => <li key={i}>{s}</li>)}</ol></> : null;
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
      <label htmlFor={id}>Photo (optional)</label>
      {value && <img className="photo-small" src={value} alt="Chosen photo" />}
      <div className="row">
        <input id={id} type="file" accept="image/*" disabled={state.busy} onChange={(e) => void choose(e)} />
        {value && <button type="button" className="btn btn-text" onClick={() => onChange('')}>Remove photo</button>}
      </div>
      {state.busy && <p className="note" role="status">Uploading…</p>}
      {state.error && <p className="note note-error" role="alert">{state.error}</p>}
    </div>
  );
}
