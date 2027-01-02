import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { Link } from 'react-router';
import { dismissToast, toast, type Toast } from '../app/toast';
import { useAppDispatch, useAppSelector } from '../app/store';
import { errorMessage } from '../lib/errors';

export function Button({ busy, variant = 'primary', children, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { busy?: boolean; variant?: 'primary' | 'quiet' | 'danger' | 'text' }) {
  return (
    <button type="button" {...rest} className={`btn btn-${variant} ${className}`} disabled={rest.disabled || busy} aria-busy={busy || undefined}>
      {children}
    </button>
  );
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> { label: string; error?: string | undefined; hint?: string; unit?: string }
export function Field({ label, error, hint, unit, ...rest }: FieldProps) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="field-box">
        <input id={id} {...rest} aria-invalid={error ? true : undefined} aria-describedby={note ? `${id}-note` : undefined} />
        {unit && <span className="unit">{unit}</span>}
      </div>
      {note && <p id={`${id}-note`} className={error ? 'note note-error' : 'note'}>{note}</p>}
    </div>
  );
}

export function PasswordField(props: Omit<FieldProps, 'type'>) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="password">
      <Field {...props} type={visible ? 'text' : 'password'} />
      <button type="button" className="reveal" onClick={() => setVisible(!visible)} aria-label={visible ? 'Hide password' : 'Show password'}>{visible ? 'Hide' : 'Show'}</button>
    </div>
  );
}

export function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: readonly (readonly [string, string])[] }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </div>
  );
}

export function PageHead({ title, back, children }: { title: string; back?: { to: string; label: string }; children?: ReactNode }) {
  useEffect(() => { document.title = `${title} | Macro`; }, [title]);
  return (
    <header className="page-head">
      <div>
        {back && <Link className="back" to={back.to}>Back to {back.label}</Link>}
        <h1>{title}</h1>
      </div>
      {children && <div className="page-actions">{children}</div>}
    </header>
  );
}

export function FormError({ error }: { error: unknown }) {
  return error ? <p className="form-error" role="alert">{typeof error === 'string' ? error : errorMessage(error)}</p> : null;
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <div className="empty"><p>{children}</p>{action}</div>;
}

interface QueryState { isLoading: boolean; isError: boolean; error?: unknown; refetch: () => unknown }
/** Loading and failure for a query. Renders its children once there is data. */
export function Loaded<T>({ query, children }: { query: QueryState & { data?: T | undefined }; children: (data: T) => ReactNode }) {
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (query.isError) {
    return <Empty action={<Button variant="quiet" onClick={() => void query.refetch()}>Try again</Button>}>{errorMessage(query.error)}</Empty>;
  }
  return <p className="loading" role="status">Loading…</p>;
}

export function Confirm({ title, children, action, closeLabel = 'Cancel', danger = true, busy, onConfirm, onClose }: { title: string; children: ReactNode; action: string; closeLabel?: string; danger?: boolean; busy?: boolean; onConfirm: () => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={onClose}>
      <h2 id={id}>{title}</h2>
      <div className="dialog-body">{children}</div>
      <div className="row end">
        <Button variant="quiet" onClick={() => ref.current?.close()}>{closeLabel}</Button>
        <Button variant={danger ? 'danger' : 'primary'} busy={busy ?? false} onClick={onConfirm}>{action}</Button>
      </div>
    </dialog>
  );
}

function ToastItem({ item }: { item: Toast }) {
  const dispatch = useAppDispatch();
  useEffect(() => {
    const timer = setTimeout(() => dispatch(dismissToast(item.id)), item.tone === 'error' ? 8000 : 4000);
    return () => clearTimeout(timer);
  }, [dispatch, item]);
  return <div className={`toast toast-${item.tone}`}>{item.text}<button type="button" aria-label="Dismiss" onClick={() => dispatch(dismissToast(item.id))}>×</button></div>;
}
export function Toasts() {
  const items = useAppSelector((s) => s.toasts);
  return <div className="toasts" role="status" aria-live="polite">{items.map((t) => <ToastItem key={t.id} item={t} />)}</div>;
}

/** Runs a change and reports the result. Returns true when it worked. */
export function useAction() {
  const dispatch = useAppDispatch();
  return async (work: Promise<unknown>, done?: string): Promise<boolean> => {
    try {
      await work;
      if (done) dispatch(toast(done));
      return true;
    } catch (error) {
      dispatch(toast(error instanceof Error && !('status' in error) ? error.message : errorMessage(error), 'error'));
      return false;
    }
  };
}

/** The free server sleeps when unused. Says so, instead of looking broken. */
export function WakingNotice() {
  const waiting = useAppSelector((s) => Object.values(s.api.queries).some((q) => q?.status === 'pending') || Object.values(s.api.mutations).some((m) => m?.status === 'pending'));
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!waiting) { setSlow(false); return; }
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(timer);
  }, [waiting]);
  return slow ? <p className="waking" role="status">The server is waking up. This can take up to a minute.</p> : null;
}
