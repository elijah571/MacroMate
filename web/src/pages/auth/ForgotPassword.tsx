import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router';
import { useFeaturesQuery, useForgotPasswordMutation } from '../../api/hooks';
import { Button, Field, FormError } from '../../components/ui';
import { AuthPage } from './AuthPage';

export default function ForgotPassword() {
  const [request, { isLoading, isSuccess, error }] = useForgotPasswordMutation();
  const { data: features } = useFeaturesQuery();
  const given = (useLocation().state as { email?: string } | null)?.email ?? '';
  const [email, setEmail] = useState(given);

  function submit(event: FormEvent) {
    event.preventDefault();
    void request({ email: email.trim() });
  }

  if (features && !features.email) {
    return (
      <AuthPage title="Reset your password" intro="Password reset by email is not available right now. Ask the person who runs Macro to reset it for you.">
        <p className="switch"><Link to="/login">Back to log in</Link></p>
      </AuthPage>
    );
  }
  if (isSuccess) {
    return (
      <AuthPage title="Check your email" intro={<>If <strong>{email.trim()}</strong> has an account, a reset link is on its way. It works for 1 hour.</>}>
        <p>Nothing after a few minutes? Look in your spam folder, then try again.</p>
        <FormError error={error} />
        <Button variant="quiet" busy={isLoading} onClick={() => void request({ email: email.trim() })}>Send it again</Button>
        <p className="switch"><Link to="/login">Back to log in</Link></p>
      </AuthPage>
    );
  }
  return (
    <AuthPage title="Reset your password" intro="Enter your email and we will send you a link to choose a new one.">
      <form onSubmit={submit}>
        <FormError error={error} />
        <Field label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Button type="submit" busy={isLoading} className="wide">{isLoading ? 'Sending…' : 'Send reset link'}</Button>
      </form>
      <p className="switch"><Link to="/login">Back to log in</Link></p>
    </AuthPage>
  );
}
