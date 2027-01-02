import { useEffect, useRef, useState } from 'react';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { AuthScreen, CODE_LENGTH, CodeField, Notice, PrimaryButton, ResendCode, TextButton } from '../components/AuthForm';
import { LoadingState } from '../components/ScreenStates';
import { useVisitKey } from '../hooks/useVisitKey';
import { useFeaturesQuery, useGetProfileQuery, useSendVerificationCodeMutation, useVerifyEmailMutation } from '../services/api';
import { errorMessage } from '../services/errors';

export default function VerifyEmailRoute() {
  const visit = useVisitKey();
  // Sign-up already sent a code. Coming from Profile, this screen sends one.
  const { send } = useLocalSearchParams<{ send?: string }>();
  const { data: account, isError } = useGetProfileQuery();
  const { data: features, isError: featuresFailed } = useFeaturesQuery();

  if (isError || featuresFailed || (features && !features.email)) return <Redirect href="/" />;
  if (!account || !features) return <LoadingState label="One moment…" />;
  return <VerifyEmail key={visit} email={account.profile.email} verified={account.profile.emailVerified} sendFirst={send === '1'} />;
}

function VerifyEmail({ email, verified, sendFirst }: { email: string; verified: boolean; sendFirst: boolean }) {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [verify, { isLoading }] = useVerifyEmailMutation();
  const [sendCode] = useSendVerificationCodeMutation();
  const started = useRef(false);

  useEffect(() => {
    if (!sendFirst || verified || started.current) return;
    started.current = true;
    void sendCode({ email }).unwrap().catch((error: unknown) => setProblem(errorMessage(error)));
  }, [email, sendCode, sendFirst, verified]);

  const leave = () => router.replace('/');

  async function send(): Promise<boolean> {
    try {
      await sendCode({ email }).unwrap();
      setProblem(null);
      setCode('');
      return true;
    } catch (error) {
      setProblem(errorMessage(error));
      return false;
    }
  }

  async function submit(entered: string) {
    if (isLoading) return;
    if (entered.length < CODE_LENGTH) { setProblem('Enter the 6-digit code from the email.'); return; }
    setProblem(null);
    try {
      await verify({ email, code: entered }).unwrap();
    } catch (error) {
      setProblem(errorMessage(error));
      setCode('');
    }
  }

  if (verified) {
    return (
      <AuthScreen title="Your email is verified" intro="If you ever forget your password, you can reset it by email.">
        <Notice tone="ok" text={email} />
        <PrimaryButton label="Go to Home" busyLabel="" onPress={leave} />
      </AuthScreen>
    );
  }
  return (
    <AuthScreen title="Check your email" intro={`We sent a 6-digit code to ${email}. It works for 10 minutes.`}>
      <Notice text={problem} />
      <CodeField value={code} onChange={setCode} onComplete={(full) => void submit(full)} />
      <ResendCode onSend={send} />
      <PrimaryButton label="Verify email" busyLabel="Checking…" busy={isLoading} onPress={() => void submit(code)} />
      <TextButton label="I will do this later" onPress={leave} />
    </AuthScreen>
  );
}
