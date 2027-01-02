import { LockKeyhole, Mail } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useFeaturesQuery, useForgotPasswordMutation, useResetPasswordMutation } from '../../api/hooks';
import { endSession, useAppDispatch } from '../../app/store';
import { toast } from '../../app/toast';
import { Button, CodeField, Field, FormError, PasswordField, ResendCode } from '../../components/ui';
import { fieldErrors } from '../../lib/errors';
import { AuthPage, passwordProblem } from './AuthPage';

/** Two steps: ask for a code, then enter it with the new password. */
export default function ForgotPassword() {
  const [request, requesting] = useForgotPasswordMutation();
  const [reset, resetting] = useResetPasswordMutation();
  const { data: features } = useFeaturesQuery();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const [email, setEmail] = useState((useLocation().state as { email?: string } | null)?.email ?? '');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [problem, setProblem] = useState<string>();
  const codeError = fieldErrors(resetting.error).code;
  const back = <p className="swap"><Link to="/login">Back to log in</Link></p>;

  async function send(): Promise<boolean> {
    const { error } = await request({ email: email.trim() });
    if (error) return false;
    setCode('');
    resetting.reset();
    setSent(true);
    return true;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const issue = passwordProblem(password, again);
    setProblem(issue);
    if (issue) return;
    const { error } = await reset({ email: email.trim(), code, password });
    if (error) return;
    // The server ended every session, including one in this browser.
    endSession();
    dispatch(toast('Password changed. Log in with the new one.'));
    void navigate('/login', { replace: true, state: { email: email.trim() } });
  }

  if (features && !features.email) {
    return <AuthPage title="Reset your password" intro="Password reset by email is not available right now. Ask the person who runs Macro to reset it for you.">{back}</AuthPage>;
  }
  if (!sent) {
    return (
      <AuthPage title="Forgot your password?" intro="Enter your email and we will send you a 6-digit code.">
        <form onSubmit={(e) => { e.preventDefault(); void send(); }}>
          <FormError error={requesting.error} />
          <Field label="Email" icon={Mail} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <Button type="submit" busy={requesting.isLoading} className="wide">{requesting.isLoading ? 'Sending…' : 'Send code'}</Button>
        </form>
        {back}
      </AuthPage>
    );
  }
  return (
    <AuthPage title="Choose a new password" intro={<>If <strong>{email.trim()}</strong> has an account, a code is on its way. It works for 10 minutes.</>}>
      <form onSubmit={(e) => void submit(e)}>
        <FormError error={codeError ? undefined : resetting.error ?? requesting.error} />
        <CodeField value={code} onChange={setCode} error={codeError} />
        <ResendCode onSend={send} />
        <PasswordField label="New password" icon={LockKeyhole} autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} hint="At least 8 characters" />
        <PasswordField label="New password again" icon={LockKeyhole} autoComplete="new-password" required value={again} onChange={(e) => setAgain(e.target.value)} error={problem} />
        <Button type="submit" busy={resetting.isLoading} className="wide">{resetting.isLoading ? 'Changing…' : 'Change password'}</Button>
      </form>
      <p className="swap"><button type="button" className="link" onClick={() => setSent(false)}>Use another email</button></p>
    </AuthPage>
  );
}
