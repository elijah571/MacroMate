import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { useFeaturesQuery, useProfileQuery, useSendVerificationMutation, useVerifyEmailMutation } from '../../api/hooks';
import { useAppSelector } from '../../app/store';
import { Button, CodeField, FormError, ResendCode } from '../../components/ui';
import { fieldErrors } from '../../lib/errors';
import { AuthPage } from './AuthPage';

function EnterCode({ email, sendFirst }: { email: string; sendFirst: boolean }) {
  const [verify, { isLoading, error }] = useVerifyEmailMutation();
  const [sendCode, sending] = useSendVerificationMutation();
  const [code, setCode] = useState('');
  const started = useRef(false);
  const codeError = fieldErrors(error).code;

  // Sign-up already sent a code. Coming from inside the app, this page sends one.
  useEffect(() => {
    if (!sendFirst || started.current) return;
    started.current = true;
    void sendCode({ email });
  }, [email, sendCode, sendFirst]);

  async function submit(entered: string) {
    if (isLoading) return;
    const result = await verify({ email, code: entered });
    if (result.error) setCode('');
  }

  return (
    <AuthPage title="Check your email" intro={<>We sent a 6-digit code to <strong>{email}</strong>. It works for 10 minutes.</>}>
      <form onSubmit={(e) => { e.preventDefault(); void submit(code); }}>
        <FormError error={codeError ? undefined : error ?? sending.error} />
        <CodeField value={code} onChange={setCode} onComplete={(full) => void submit(full)} error={code ? undefined : codeError} />
        <ResendCode onSend={async () => { setCode(''); return !(await sendCode({ email })).error; }} />
        <Button type="submit" busy={isLoading} className="wide">{isLoading ? 'Checking…' : 'Verify email'}</Button>
      </form>
      <p className="swap"><Link to="/">I will do this later</Link></p>
    </AuthPage>
  );
}

export default function VerifyEmail() {
  const signedIn = useAppSelector((s) => s.auth.status === 'signedIn');
  const sendFirst = useSearchParams()[0].get('send') === '1';
  const { data: profile, isError } = useProfileQuery(undefined, { skip: !signedIn, refetchOnMountOrArgChange: true });
  const { data: features, isError: featuresFailed } = useFeaturesQuery();

  if (!signedIn) return <Navigate to="/login" replace state={{ from: '/verify-email?send=1' }} />;
  if ((features && !features.email) || isError || featuresFailed) return <Navigate to="/" replace />;
  if (!profile || !features) return <AuthPage title="Setting up your account"><p role="status">One moment…</p></AuthPage>;
  if (profile.emailVerified) {
    return (
      <AuthPage title="Your email is verified" intro="If you ever forget your password, you can reset it by email.">
        <Link className="btn btn-primary wide" to="/">Go to today</Link>
      </AuthPage>
    );
  }
  return <EnterCode email={profile.email} sendFirst={sendFirst} />;
}
