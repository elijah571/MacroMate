import { useState } from 'react';
import { useSendVerificationMutation } from '../api/hooks';
import { toast } from '../app/toast';
import { useAppDispatch } from '../app/store';
import { errorMessage } from '../lib/errors';

/** Sends the verification email, and remembers that it was sent. */
export function useSendVerification(email: string | undefined) {
  const [mutate] = useSendVerificationMutation();
  const dispatch = useAppDispatch();
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  async function send() {
    if (!email || status === 'sending') return;
    setStatus('sending');
    try {
      await mutate({ email }).unwrap();
      setStatus('sent');
    } catch (error) {
      setStatus('idle');
      dispatch(toast(errorMessage(error), 'error'));
    }
  }
  return { send: () => void send(), status };
}
