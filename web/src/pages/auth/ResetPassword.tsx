import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useResetPasswordMutation } from '../../api/hooks';
import { endSession, useAppDispatch } from '../../app/store';
import { toast } from '../../app/toast';
import { Button, FormError, PasswordField } from '../../components/ui';
import { AuthPage, passwordProblem } from './AuthPage';

export default function ResetPassword() {
  const token = useSearchParams()[0].get('token');
  const [reset, { isLoading, error }] = useResetPasswordMutation();
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [problem, setProblem] = useState<string>();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const linkFailed = !token || (error && 'status' in error && error.status === 400 && /token/i.test(JSON.stringify(error.data)));

  async function submit(event: FormEvent) {
    event.preventDefault();
    const issue = passwordProblem(password, again);
    setProblem(issue);
    if (issue || !token) return;
    const result = await reset({ token, password });
    if ('error' in result && result.error) return;
    // The server ended every session, including one in this browser.
    endSession();
    dispatch(toast('Password changed. Log in with the new one.'));
    void navigate('/login', { replace: true });
  }

  if (linkFailed) {
    return (
      <AuthPage title="This link no longer works" intro="Reset links work once, for 1 hour. Ask for a new one to carry on.">
        <Link className="btn btn-primary wide" to="/forgot-password">Get a new link</Link>
      </AuthPage>
    );
  }
  return (
    <AuthPage title="Choose a new password" intro="This logs you out on every device.">
      <form onSubmit={(e) => void submit(e)}>
        <FormError error={error} />
        <PasswordField label="New password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} hint="At least 8 characters" />
        <PasswordField label="New password again" autoComplete="new-password" required value={again} onChange={(e) => setAgain(e.target.value)} error={problem} />
        <Button type="submit" busy={isLoading} className="wide">{isLoading ? 'Changing…' : 'Change password'}</Button>
      </form>
    </AuthPage>
  );
}
