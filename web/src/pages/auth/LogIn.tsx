import { LockKeyhole, Mail } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router';
import { useFeaturesQuery, useLogInMutation } from '../../api/hooks';
import { useAppSelector } from '../../app/store';
import { Button, Field, FormError, PasswordField } from '../../components/ui';
import { AuthPage } from './AuthPage';

export default function LogIn() {
  const [logIn, { isLoading, error }] = useLogInMutation();
  const { data: features } = useFeaturesQuery();
  const expired = useAppSelector((s) => s.auth.expired);
  const { state } = useLocation();
  const [email, setEmail] = useState((state as { email?: string } | null)?.email ?? '');
  const [password, setPassword] = useState('');
  const [keep, setKeep] = useState(true);

  function submit(event: FormEvent) {
    event.preventDefault();
    void logIn({ email: email.trim(), password, keep });
  }

  return (
    <AuthPage title="Welcome back" intro={expired ? 'Your session ended. Log in to carry on.' : 'Log in to see how your day is going.'}>
      <form onSubmit={submit}>
        <FormError error={error} />
        <Field label="Email" icon={Mail} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <PasswordField label="Password" icon={LockKeyhole} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        <div className="row between">
          <label className="check"><input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} />Keep me logged in</label>
          {features?.email && <Link to="/forgot-password" state={{ email }}>Forgot password?</Link>}
        </div>
        <Button type="submit" busy={isLoading} className="wide">{isLoading ? 'Logging in…' : 'Log in'}</Button>
      </form>
      <p className="swap">New to Macro? <Link to="/signup" state={state}>Create an account</Link></p>
    </AuthPage>
  );
}
