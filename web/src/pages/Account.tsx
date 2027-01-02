import { useState, type FormEvent } from 'react';
import { useChangePasswordMutation, useDeactivateAccountMutation, useDeleteAccountMutation, useFeaturesQuery, useLogInMutation, useLogOutEverywhereMutation, useProfileQuery, useSessionsQuery, useUpdateProfileMutation } from '../api/hooks';
import type { Profile } from '../api/types';
import { endSession } from '../app/store';
import { session } from '../auth/session';
import { useSendVerification } from '../auth/useSendVerification';
import { Button, Confirm, Field, FormError, Loaded, PageHead, PasswordField, useAction } from '../components/ui';
import { fieldErrors } from '../lib/errors';
import { passwordProblem } from './auth/AuthPage';

function Identity({ profile }: { profile: Profile }) {
  const [save, { isLoading, error }] = useUpdateProfileMutation();
  const { data: features } = useFeaturesQuery();
  const { send, status } = useSendVerification(profile.email);
  const [name, setName] = useState(profile.name);
  const act = useAction();
  return (
    <section>
      <form className="inline-form" onSubmit={(e: FormEvent) => { e.preventDefault(); void act(save({ name: name.trim() }).unwrap(), 'Name saved'); }}>
        <Field label="Name" required maxLength={100} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} error={fieldErrors(error).name} />
        <Button type="submit" busy={isLoading} disabled={name.trim() === profile.name}>Save name</Button>
      </form>
      <div className="email-row">
        <p><strong>{profile.email}</strong>{features?.email && <span className={profile.emailVerified ? 'tag tag-ok' : 'tag'}>{profile.emailVerified ? 'Verified' : 'Not verified'}</span>}</p>
        {features?.email && !profile.emailVerified && <Button variant="quiet" busy={status === 'sending'} disabled={status === 'sent'} onClick={send}>{status === 'sent' ? 'Email sent' : 'Send verification email'}</Button>}
      </div>
    </section>
  );
}

function Password({ email }: { email: string }) {
  const [change, { isLoading, error }] = useChangePasswordMutation();
  const [logIn] = useLogInMutation();
  const act = useAction();
  const [f, setF] = useState({ current: '', next: '', again: '' });
  const [problem, setProblem] = useState<string>();
  async function submit(event: FormEvent) {
    event.preventDefault();
    const issue = passwordProblem(f.next, f.again);
    setProblem(issue);
    if (issue) return;
    const keep = session.isKept();
    const result = await change({ currentPassword: f.current, newPassword: f.next });
    if ('error' in result && result.error) return;
    // The server logs out every device, this one too. Log straight back in here.
    const back = await logIn({ email, password: f.next, keep });
    if (!back.data) { endSession(); return; }
    setF({ current: '', next: '', again: '' });
    void act(Promise.resolve(), 'Password changed. Your other devices are logged out.');
  }
  return (
    <section>
      <h2>Change password</h2>
      <form className="form" onSubmit={(e) => void submit(e)}>
        <input type="email" autoComplete="username" value={email} readOnly hidden />
        <PasswordField label="Current password" autoComplete="current-password" required value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} />
        <PasswordField label="New password" autoComplete="new-password" required hint="At least 8 characters" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} />
        <PasswordField label="New password again" autoComplete="new-password" required value={f.again} onChange={(e) => setF({ ...f, again: e.target.value })} error={problem} />
        <FormError error={error} />
        <Button type="submit" busy={isLoading}>Change password</Button>
      </form>
    </section>
  );
}

function Devices() {
  const sessions = useSessionsQuery(undefined, { refetchOnMountOrArgChange: true });
  const [logOutAll, { isLoading }] = useLogOutEverywhereMutation();
  const act = useAction();
  return (
    <section>
      <h2>Where you are logged in</h2>
      <Loaded query={sessions}>
        {(list) => <ul className="list">{list.map((s) => <li key={s.id}><span>{s.deviceName || 'Unknown device'}</span><span className="muted">Last active {new Date(s.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</span></li>)}</ul>}
      </Loaded>
      <Button variant="quiet" busy={isLoading} onClick={() => void act(logOutAll().unwrap(), 'Logged out everywhere').then((ok) => { if (ok) endSession(); })}>Log out everywhere</Button>
    </section>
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
    <section>
      <h2>Leave Macro</h2>
      <p className="muted">Deactivating keeps your data, and only an admin can turn the account back on. Deleting removes everything.</p>
      <div className="row"><Button variant="quiet" onClick={() => open('deactivate')}>Deactivate account</Button><Button variant="danger" onClick={() => open('delete')}>Delete account</Button></div>
      {asking && (
        <Confirm title={gone ? 'Delete your account?' : 'Deactivate your account?'} action={gone ? 'Delete account' : 'Deactivate account'} busy={deactivating.isLoading || removing.isLoading} onConfirm={() => void confirm()} onClose={() => setAsking(null)}>
          <p>{gone ? 'Your meals, diary, weight and plans are deleted for good. This cannot be undone.' : 'You are logged out everywhere and cannot log in until an admin turns the account back on.'}</p>
          <PasswordField label="Your password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <FormError error={deactivating.error ?? removing.error} />
        </Confirm>
      )}
    </section>
  );
}

export default function Account() {
  const profile = useProfileQuery();
  return (
    <>
      <PageHead title="Account" />
      <Loaded query={profile}>{(p) => <div className="sections"><Identity profile={p} /><Password email={p.email} /><Devices /><Leaving /></div>}</Loaded>
    </>
  );
}
