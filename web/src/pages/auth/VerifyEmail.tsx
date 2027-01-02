import { useEffect, useRef } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { useFeaturesQuery, useProfileQuery, useVerifyEmailMutation } from '../../api/hooks';
import { useAppSelector } from '../../app/store';
import { useSendVerification } from '../../auth/useSendVerification';
import { Button } from '../../components/ui';
import { errorMessage, statusOf } from '../../lib/errors';
import { AuthPage } from './AuthPage';

/** Opened from the email link. */
function FromLink({ token }: { token: string }) {
  const [verify, { isSuccess, error }] = useVerifyEmailMutation();
  const signedIn = useAppSelector((s) => s.auth.status === 'signedIn');
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void verify({ token });
  }, [token, verify]);

  if (isSuccess) {
    return (
      <AuthPage title="Your email is verified" intro="You can now reset your password by email if you ever forget it.">
        <Link className="btn btn-primary wide" to={signedIn ? '/' : '/login'}>{signedIn ? 'Go to today' : 'Log in'}</Link>
      </AuthPage>
    );
  }
  if (error && statusOf(error) === 400) {
    return (
      <AuthPage title="This link no longer works" intro="Verification links work for 24 hours. Log in and send yourself a new one.">
        <Link className="btn btn-primary wide" to={signedIn ? '/verify-email' : '/login'}>{signedIn ? 'Get a new link' : 'Log in'}</Link>
      </AuthPage>
    );
  }
  if (error) {
    return (
      <AuthPage title="Your email is not verified yet" intro={errorMessage(error)}>
        <Button className="wide" onClick={() => void verify({ token })}>Try again</Button>
      </AuthPage>
    );
  }
  return <AuthPage title="Verifying your email"><p className="loading" role="status">One moment…</p></AuthPage>;
}

/** Shown after sign-up, while the user goes to find the email. */
function Waiting() {
  const { data: profile, isError } = useProfileQuery(undefined, { refetchOnMountOrArgChange: true, pollingInterval: 5000, skipPollingIfUnfocused: true });
  const { data: features, isError: featuresFailed } = useFeaturesQuery();
  const { send, status } = useSendVerification(profile?.email);
  if (profile?.emailVerified || (features && !features.email) || isError || featuresFailed) return <Navigate to="/" replace />;
  if (!profile || !features) return <AuthPage title="Setting up your account"><p className="loading" role="status">One moment…</p></AuthPage>;
  return (
    <AuthPage title="Verify your email" intro={<>We sent a link to <strong>{profile.email}</strong>. Open it to finish. It works for 24 hours.</>}>
      <p>Nothing after a few minutes? Look in your spam folder, or send it again.</p>
      <div className="stack">
        <Link className="btn btn-primary wide" to="/">Continue to Macro</Link>
        <Button variant="quiet" className="wide" busy={status === 'sending'} disabled={status === 'sent'} onClick={send}>{status === 'sent' ? 'Email sent' : 'Send it again'}</Button>
      </div>
    </AuthPage>
  );
}

export default function VerifyEmail() {
  const token = useSearchParams()[0].get('token');
  const signedIn = useAppSelector((s) => s.auth.status === 'signedIn');
  if (token) return <FromLink key={token} token={token} />;
  return signedIn ? <Waiting /> : <Navigate to="/login" replace state={{ from: '/verify-email' }} />;
}
