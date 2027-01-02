import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useSendVerificationMutation, useSignUpMutation } from '../../api/hooks';
import { Button, Field, FormError, PasswordField } from '../../components/ui';
import { fieldErrors } from '../../lib/errors';
import { AuthPage, passwordProblem } from './AuthPage';

export default function SignUp() {
  const [signUp, { isLoading, error }] = useSignUpMutation();
  const [sendVerification] = useSendVerificationMutation();
  const [form, setForm] = useState({ name: '', email: '', password: '', again: '' });
  const [problem, setProblem] = useState<string>();
  const fields = fieldErrors(error);
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value });

  async function submit(event: FormEvent) {
    event.preventDefault();
    const issue = passwordProblem(form.password, form.again);
    setProblem(issue);
    if (issue) return;
    const email = form.email.trim();
    const created = await signUp({
      name: form.name.trim(), email, password: form.password, keep: true,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    // The server sends nothing when email is not set up. The next page can send it again.
    if (created.data) void sendVerification({ email });
  }

  return (
    <AuthPage title="Create your account">
      <form onSubmit={(e) => void submit(e)}>
        <FormError error={error} />
        <Field label="Name" autoComplete="name" required maxLength={100} value={form.name} onChange={set('name')} error={fields.name} />
        <Field label="Email" type="email" autoComplete="email" required value={form.email} onChange={set('email')} error={fields.email} />
        <PasswordField label="Password" autoComplete="new-password" required value={form.password} onChange={set('password')} error={fields.password} hint="At least 8 characters" />
        <PasswordField label="Password again" autoComplete="new-password" required value={form.again} onChange={set('again')} error={problem} />
        <Button type="submit" busy={isLoading} className="wide">{isLoading ? 'Creating your account…' : 'Create account'}</Button>
      </form>
      <p className="switch">Already have an account? <Link to="/login">Log in</Link></p>
    </AuthPage>
  );
}
