import { Check, ChevronLeft, CircleAlert, Eye, EyeOff, X, type LucideIcon } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { Link } from 'react-router';
import { dismissToast, toast, type Toast } from '../app/toast';
import { useAppDispatch, useAppSelector } from '../app/store';
import { errorMessage } from '../lib/errors';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { busy?: boolean; icon?: LucideIcon; variant?: 'primary' | 'quiet' | 'danger' | 'text' | 'gold' };
export function Button({ busy, icon: Icon, variant = 'primary', children, className = '', ...rest }: ButtonProps) {
  return (
    <button type="button" {...rest} className={`btn btn-${variant} ${className}`} disabled={rest.disabled || busy} aria-busy={busy || undefined}>
      {busy ? <span className="spin" aria-hidden="true" /> : Icon && <Icon size={18} aria-hidden="true" />}
      {children}
    </button>
  );
}

export function IconButton({ icon: Icon, label, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string }) {
  return <button type="button" {...rest} className={`icon-btn ${className}`} aria-label={label} title={label}><Icon size={18} aria-hidden="true" /></button>;
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> { label: string; error?: string | undefined; hint?: string; unit?: string; icon?: LucideIcon; after?: ReactNode }
export function Field({ label, error, hint, unit, icon: Icon, after, ...rest }: FieldProps) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="field-box">
        {Icon && <Icon size={18} aria-hidden="true" />}
        <input id={id} {...rest} aria-invalid={error ? true : undefined} aria-describedby={note ? `${id}-note` : undefined} />
        {unit && <span className="unit">{unit}</span>}
        {after}
      </div>
      {note && <p id={`${id}-note`} className={error ? 'note note-error' : 'note'}>{note}</p>}
    </div>
  );
}

/** A password box with an eye that shows or hides what is typed. */
export function PasswordField(props: Omit<FieldProps, 'type' | 'after'>) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <Field {...props} type={visible ? 'text' : 'password'} spellCheck={false} autoCapitalize="none" after={
      <button type="button" className="eye" onClick={() => setVisible(!visible)} aria-pressed={visible} aria-label={visible ? 'Hide password' : 'Show password'}><Icon size={20} aria-hidden="true" /></button>
    } />
  );
}

export const CODE_LENGTH = 6;
/** Six boxes drawn over one real input, so paste and code autofill work. */
export function CodeField({ value, onChange, onComplete, error }: { value: string; onChange: (code: string) => void; onComplete?: (code: string) => void; error?: string | undefined }) {
  const id = useId();
  const [focused, setFocused] = useState(false);
  function change(text: string) {
    const code = text.replace(/\D/g, '').slice(0, CODE_LENGTH);
    onChange(code);
    if (code.length === CODE_LENGTH && code !== value) onComplete?.(code);
  }
  return (
    <div className="field">
      <label htmlFor={id}>6-digit code</label>
      <div className="code">
        {Array.from({ length: CODE_LENGTH }, (_, i) => (
          <span key={i} aria-hidden="true" className={focused && i === Math.min(value.length, CODE_LENGTH - 1) ? 'digit digit-on' : value[i] ? 'digit digit-full' : 'digit'}>{value[i]}</span>
        ))}
        <input id={id} value={value} onChange={(e) => change(e.target.value)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          inputMode="numeric" autoComplete="one-time-code" autoFocus required pattern="[0-9]{6}" title="Enter the 6 digits from the email"
          aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-note` : undefined} />
      </div>
      {error && <p id={`${id}-note`} className="note note-error" role="alert">{error}</p>}
    </div>
  );
}

/** "Send it again", with the same one-minute wait the server has. */
export function ResendCode({ onSend }: { onSend: () => Promise<boolean> }) {
  const [wait, setWait] = useState(60);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
  async function send() {
    setBusy(true);
    if (await onSend()) setWait(60);
    setBusy(false);
  }
  return (
    <p className="resend">
      <span>No email? Check your spam folder.</span>
      {wait > 0 ? <span className="num">Send again in {wait}s</span> : <button type="button" className="link" disabled={busy} onClick={() => void send()}>Send it again</button>}
    </p>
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

export function PageHead({ title, intro, back, children }: { title: string; intro?: ReactNode; back?: { to: string; label: string }; children?: ReactNode }) {
  useEffect(() => { document.title = `${title} | Macro`; }, [title]);
  return (
    <header className="page-head">
      <div>
        {back && <Link className="back" to={back.to}><ChevronLeft size={16} aria-hidden="true" />Back to {back.label}</Link>}
        <h1>{title}</h1>
        {intro && <p>{intro}</p>}
      </div>
      {children && <div className="page-actions">{children}</div>}
    </header>
  );
}

/** One number with its name. Used in rows at the top of a page. */
export function Stat({ label, value, unit, note, icon: Icon }: { label: string; value: ReactNode; unit?: string; note?: ReactNode; icon?: LucideIcon }) {
  return (
    <div className="stat card">
      <dt>{Icon && <Icon size={18} aria-hidden="true" />}{label}</dt>
      <dd><strong>{value}</strong>{unit && <span>{unit}</span>}{note && <small>{note}</small>}</dd>
    </div>
  );
}

export function Switch({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="switch">
      <span><strong>{label}</strong>{hint && <small>{hint}</small>}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

export function FormError({ error }: { error: unknown }) {
  return error ? <p className="form-error" role="alert"><CircleAlert size={18} aria-hidden="true" />{typeof error === 'string' ? error : errorMessage(error)}</p> : null;
}

export function Empty({ icon: Icon, children, action }: { icon?: LucideIcon; children: ReactNode; action?: ReactNode }) {
  return <div className="empty card">{Icon && <span><Icon size={26} aria-hidden="true" /></span>}<p>{children}</p>{action}</div>;
}

interface QueryState { isLoading: boolean; isError: boolean; error?: unknown; refetch: () => unknown }
/** Loading and failure for a query. Renders its children once there is data. */
export function Loaded<T>({ query, children }: { query: QueryState & { data?: T | undefined }; children: (data: T) => ReactNode }) {
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (query.isError) {
    return <Empty action={<Button variant="quiet" onClick={() => void query.refetch()}>Try again</Button>}>{errorMessage(query.error)}</Empty>;
  }
  return <div className="loading" role="status"><span className="sr">Loading…</span><i /><i /><i /></div>;
}

export function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={onClose} onPointerDown={(e) => { if (e.target === ref.current) ref.current.close(); }}>
      <div className="dialog">
        <header><h2 id={id}>{title}</h2><IconButton icon={X} label="Close" onClick={() => ref.current?.close()} /></header>
        {children}
      </div>
    </dialog>
  );
}

export function Confirm({ title, children, action, closeLabel = 'Cancel', danger = true, busy, onConfirm, onClose }: { title: string; children: ReactNode; action: string; closeLabel?: string; danger?: boolean; busy?: boolean; onConfirm: () => void; onClose: () => void }) {
  return (
    <Modal title={title} onClose={onClose}>
      <div className="dialog-body">{children}</div>
      <div className="row end">
        <Button variant="quiet" onClick={onClose}>{closeLabel}</Button>
        <Button variant={danger ? 'danger' : 'primary'} busy={busy ?? false} onClick={onConfirm}>{action}</Button>
      </div>
    </Modal>
  );
}

function ToastItem({ item }: { item: Toast }) {
  const dispatch = useAppDispatch();
  useEffect(() => {
    const timer = setTimeout(() => dispatch(dismissToast(item.id)), item.tone === 'error' ? 8000 : 4000);
    return () => clearTimeout(timer);
  }, [dispatch, item]);
  return <div className={`toast toast-${item.tone}`}>{item.tone === 'ok' ? <Check size={18} aria-hidden="true" /> : <CircleAlert size={18} aria-hidden="true" />}<span>{item.text}</span><button type="button" aria-label="Dismiss" onClick={() => dispatch(dismissToast(item.id))}><X size={16} aria-hidden="true" /></button></div>;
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
