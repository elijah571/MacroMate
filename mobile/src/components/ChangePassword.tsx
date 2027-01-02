import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useChangePasswordMutation, useFeaturesQuery, useLoginMutation, useSendChangePasswordCodeMutation } from '../services/api';
import { errorMessage, passwordProblem } from '../services/errors';
import { CODE_LENGTH, CodeField, Notice, PasswordField, PrimaryButton, ResendCode, TextButton } from './AuthForm';

/** Two steps: prove the current password and get a code, then enter the code. */
export function ChangePassword({ email }: { email: string }) {
  const { data: features } = useFeaturesQuery();
  const [step, setStep] = useState<'passwords' | 'code' | 'done'>('passwords');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [sendCode, sending] = useSendChangePasswordCodeMutation();
  const [change, changing] = useChangePasswordMutation();
  const [login] = useLoginMutation();

  async function send(): Promise<boolean> {
    try {
      await sendCode({ currentPassword: current }).unwrap();
      setProblem(null);
      setCode('');
      setStep('code');
      return true;
    } catch (error) {
      setProblem(errorMessage(error));
      return false;
    }
  }

  async function save(entered?: string) {
    if (changing.isLoading) return;
    setProblem(null);
    try {
      await change({ currentPassword: current, newPassword: next, ...(entered && { code: entered }) }).unwrap();
      // The server logs out every device, this one too. Log straight back in here.
      await login({ email, password: next }).unwrap().catch(() => undefined);
      setStep('done');
      setCurrent(''); setNext(''); setAgain(''); setCode('');
    } catch (error) {
      setProblem(errorMessage(error));
      setCode('');
    }
  }

  function start() {
    const issue = current ? passwordProblem(next, again) : 'Enter your current password.';
    setProblem(issue);
    if (issue) return;
    if (features?.email) void send();
    else void save();
  }

  if (step === 'done') {
    return <Notice tone="ok" text="Password changed. Your other devices are logged out." />;
  }
  if (step === 'code') {
    return (
      <View style={styles.form}>
        <Notice text={problem} />
        {problem ? null : <Notice tone="ok" text={`We sent a code to ${email}. It works for 10 minutes.`} />}
        <CodeField value={code} onChange={setCode} onComplete={(full) => void save(full)} />
        <ResendCode onSend={send} />
        <PrimaryButton label="Change password" busyLabel="Changing…" busy={changing.isLoading} disabled={code.length < CODE_LENGTH} onPress={() => void save(code)} />
        <TextButton label="Go back" onPress={() => { setStep('passwords'); setProblem(null); setCode(''); }} />
      </View>
    );
  }
  return (
    <View style={styles.form}>
      <Notice text={problem} />
      <PasswordField label="Current password" value={current} onChangeText={setCurrent} />
      <PasswordField label="New password" isNew value={next} onChangeText={setNext} placeholder="At least 8 characters" />
      <PasswordField label="New password again" isNew value={again} onChangeText={setAgain} />
      <PrimaryButton label={features?.email ? 'Email me a code' : 'Change password'} busyLabel="One moment…" busy={sending.isLoading || changing.isLoading} onPress={start} />
    </View>
  );
}

const styles = StyleSheet.create({ form: { gap: 16 } });
