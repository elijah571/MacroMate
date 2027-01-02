import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AuthScreen, CODE_LENGTH, CodeField, Notice, PasswordField, PrimaryButton, ResendCode, TextField } from '../components/AuthForm';
import { useVisitKey } from '../hooks/useVisitKey';
import { useResetPasswordMutation, useSendResetCodeMutation } from '../services/api';
import { errorMessage, passwordProblem } from '../services/errors';

export default function ForgotPasswordRoute() {
  const { email } = useLocalSearchParams<{ email?: string }>();
  const visit = useVisitKey();
  return <ForgotPassword key={`${visit}-${email ?? ''}`} startEmail={email ?? ''} />;
}

function ForgotPassword({ startEmail }: { startEmail: string }) {
  const router = useRouter();
  const [email, setEmail] = useState(startEmail);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [sendCode, sending] = useSendResetCodeMutation();
  const [reset, resetting] = useResetPasswordMutation();

  async function send(): Promise<boolean> {
    if (!email.trim()) { setProblem('Enter your email address.'); return false; }
    try {
      await sendCode({ email: email.trim() }).unwrap();
      setProblem(null);
      setCode('');
      setSent(true);
      return true;
    } catch (error) {
      setProblem(errorMessage(error));
      return false;
    }
  }

  async function submit() {
    const issue = code.length < CODE_LENGTH ? 'Enter the 6-digit code from the email.' : passwordProblem(password, again);
    setProblem(issue);
    if (issue) return;
    try {
      await reset({ email: email.trim(), code, password }).unwrap();
      router.replace({ pathname: '/auth', params: { reset: '1', email: email.trim() } });
    } catch (error) {
      setProblem(errorMessage(error));
    }
  }

  if (!sent) {
    return (
      <AuthScreen title="Forgot your password?" intro="Enter your email and we will send you a 6-digit code." onBack={() => router.replace('/auth')}>
        <Notice text={problem} />
        <TextField label="Email" icon="mail-outline" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" onSubmitEditing={() => void send()} />
        <PrimaryButton label="Send code" busyLabel="Sending…" busy={sending.isLoading} onPress={() => void send()} />
      </AuthScreen>
    );
  }
  return (
    <AuthScreen title="Choose a new password" intro={`If ${email.trim()} has an account, a code is on its way. It works for 10 minutes.`} onBack={() => { setSent(false); setProblem(null); }}>
      <Notice text={problem} />
      <CodeField value={code} onChange={setCode} />
      <ResendCode onSend={send} />
      <PasswordField label="New password" isNew value={password} onChangeText={setPassword} placeholder="At least 8 characters" />
      <PasswordField label="New password again" isNew value={again} onChangeText={setAgain} onSubmitEditing={() => void submit()} />
      <PrimaryButton label="Change password" busyLabel="Changing…" busy={resetting.isLoading} onPress={() => void submit()} />
    </AuthScreen>
  );
}
