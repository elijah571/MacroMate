import { Laptop, Smartphone } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useChangePasswordMutation, useSendPasswordCodeMutation, useDeactivateAccountMutation, useDeleteAccountMutation, useFeaturesQuery, useLogInMutation, useLogOutEverywhereMutation, useProfileQuery, useSessionsQuery, useUpdateProfileMutation } from '../api/hooks';
import type { Profile } from '../api/types';
import { endSession } from '../app/store';
import { session } from '../auth/session';
import { Button, CodeField, Confirm, Field, FormError, Loaded, PageHead, PasswordField, ResendCode, useAction } from '../components/ui';
import { fieldErrors } from '../lib/errors';
import { passwordProblem } from './auth/AuthPage';

function Section({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return <section className="card setting"><div><h2>{title}</h2><p className="muted">{intro}</p></div><div className="stack">{children}</div></section>;
}

function Identity({ profile }: { profile: Profile }) {
  const [save, { isLoading, error }] = useUpdateProfileMutation();
  const { data: features } = useFeaturesQuery();
  const [name, setName] = useState(profile.name);
  const act = useAction();
  return (
    <Section title="Profile" intro="Your name and the email you log in with.">
      <form className="with-button" onSubmit={(e: FormEvent) => { e.preventDefault(); void act(save({ name: name.trim() }).unwrap(), 'Name saved'); }}>
        <Field label="Name" required maxLength={100} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} error={fieldErrors(error).name} />
        <Button type="submit" busy={isLoading} disabled={name.trim() === profile.name}>Save name</Button>
      </form>
      <div className="email-row">
        <p><strong>{profile.email}</strong>{features?.email && <span className={profile.emailVerified ? 'tag tag-ok' : 'tag'}>{profile.emailVerified ? 'Verified' : 'Not verified'}</span>}</p>
        {features?.email && !profile.emailVerified && <Link className="btn btn-quiet" to="/verify-email?send=1">Verify email</Link>}
      </div>
    </Section>
  );
}

/** Two steps: prove the current password and get a code, then enter the code. */
function Password({ email }: { email: string }) {
  const { data: features } = useFeaturesQuery();
  const [sendCode, sending] = useSendPasswordCodeMutation();
  const [change, changing] = useChangePasswordMutation();
  const [logIn] = useLogInMutation();
  const act = useAction();
  const [f, setF] = useState({ current: '', next: '', again: '' });
  const [step, setStep] = useState<'passwords' | 'code'>('passwords');
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState<string>();
  const wrongCurrent = fieldErrors(sending.error ?? changing.error).currentPassword;
  const codeError = fieldErrors(changing.error).code;

  async function send(): Promise<boolean> {
    changing.reset();
    const { error } = await sendCode({ currentPassword: f.current });
    if (error) return false;
    setCode('');
    setStep('code');
    return true;
  }

  async function save(entered?: string) {
    if (changing.isLoading) return;
    const keep = session.isKept();
    const { error } = await change({ currentPassword: f.current, newPassword: f.next, ...(entered && { code: entered }) });
    if (error) { setCode(''); return; }
    // The server logs out every device, this one too. Log straight back in here.
    const back = await logIn({ email, password: f.next, keep });
    if (!back.data) { endSession(); return; }
    setF({ current: '', next: '', again: '' });
    setStep('passwords');
    void act(Promise.resolve(), 'Password changed. Your other devices are logged out.');
  }

  function start(event: FormEvent) {
    event.preventDefault();
    const issue = passwordProblem(f.next, f.again);
    setProblem(issue);
    if (issue) return;
    void (features?.email ? send() : save());
  }

  return (
    <Section title="Password" intro="We email you a code first, so nobody can change it without your inbox. Your other devices are then logged out.">
      {step === 'passwords' ? (
        <form className="stack" onSubmit={start}>
          <input type="email" autoComplete="username" value={email} readOnly hidden />
          <PasswordField label="Current password" autoComplete="current-password" required value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} error={wrongCurrent} />
          <div className="two">
            <PasswordField label="New password" autoComplete="new-password" required hint="At least 8 characters" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} />
            <PasswordField label="New password again" autoComplete="new-password" required value={f.again} onChange={(e) => setF({ ...f, again: e.target.value })} error={problem} />
          </div>
          <FormError error={wrongCurrent ? undefined : sending.error ?? changing.error} />
          <div><Button type="submit" busy={sending.isLoading || changing.isLoading}>{features?.email ? 'Email me a code' : 'Change password'}</Button></div>
        </form>
      ) : (
        <form className="stack code-step" onSubmit={(e) => { e.preventDefault(); void save(code); }}>
          <p>We sent a code to <strong>{email}</strong>. It works for 10 minutes.</p>
          <FormError error={codeError ? undefined : sending.error ?? changing.error} />
          <CodeField value={code} onChange={setCode} onComplete={(full) => void save(full)} error={code ? undefined : codeError} />
          <ResendCode onSend={send} />
          <div className="row"><Button type="submit" busy={changing.isLoading}>Change password</Button><Button variant="text" onClick={() => setStep('passwords')}>Go back</Button></div>
        </form>
      )}
    </Section>
  );
}

function Devices() {
  const sessions = useSessionsQuery(undefined, { refetchOnMountOrArgChange: true });
  const [logOutAll, { isLoading }] = useLogOutEverywhereMutation();
  const act = useAction();
  return (
    <Section title="Where you are logged in" intro="See a device you do not know? Log out everywhere, then change your password.">
      <Loaded query={sessions}>
        {(list) => <ul className="list">{list.map((s) => <li key={s.id}>{/Android|iOS|iPhone/i.test(s.deviceName) ? <Smartphone size={20} aria-hidden="true" /> : <Laptop size={20} aria-hidden="true" />}<span>{s.deviceName || 'Unknown device'}</span><span className="muted">Last active {new Date(s.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</span></li>)}</ul>}
      </Loaded>
      <div><Button variant="quiet" busy={isLoading} onClick={() => void act(logOutAll().unwrap(), 'Logged out everywhere').then((ok) => { if (ok) endSession(); })}>Log out everywhere</Button></div>
    </Section>
  );
}

function Leaving() {
  const [deactivate, deactivating] = useDeactivateAccountMutation();
  const [remove, removing] = useDeleteAccountMutation();
  const [asking, setAsking] = useState<'deactivate' | 'delete' | null>(null);
  const [password, setPassword] = useState('');
  const act = useAction();
  const gone = asking === 'delete';
  function open(kind: 'deactivate' | 'delete') { setPassword(''); deactivating.reset(); removing.reset(); setAsking(kind); }
  async function confirm() {
    const result = gone ? await remove({ password }) : await deactivate({ password });
    if ('error' in result && result.error) return;
    void act(Promise.resolve(), gone ? 'Your account is deleted' : 'Your account is deactivated');
    endSession();
  }
  return (
    <Section title="Leave Macro" intro="Deactivating keeps your data, and only an admin can turn the account back on. Deleting removes everything.">
      <div className="row"><Button variant="quiet" onClick={() => open('deactivate')}>Deactivate account</Button><Button variant="danger" onClick={() => open('delete')}>Delete account</Button></div>
      {asking && (
        <Confirm title={gone ? 'Delete your account?' : 'Deactivate your account?'} action={gone ? 'Delete account' : 'Deactivate account'} busy={deactivating.isLoading || removing.isLoading} onConfirm={() => void confirm()} onClose={() => setAsking(null)}>
          <p>{gone ? 'Your meals, diary, weight and plans are deleted for good. This cannot be undone.' : 'You are logged out everywhere and cannot log in until an admin turns the account back on.'}</p>
          <PasswordField label="Your password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <FormError error={deactivating.error ?? removing.error} />
        </Confirm>
      )}
    </Section>
  );
}

export default function Account() {
  const profile = useProfileQuery();
  return (
    <>
      <PageHead title="Account" intro="Your details, password and devices." />
      <Loaded query={profile}>{(p) => <div className="dash"><Identity profile={p} /><Password email={p.email} /><Devices /><Leaving /></div>}</Loaded>
    </>
  );
}
