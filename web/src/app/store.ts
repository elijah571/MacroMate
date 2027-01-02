import { configureStore, createListenerMiddleware } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';
import { api } from '../api/api';
import authReducer, { signedIn, signedOut } from '../auth/authSlice';
import { SESSION_KEY, session } from '../auth/session';
import toastReducer from './toast';

// Whatever ends a session, cached data goes with it, so the next user never sees it.
const onSignedOut = createListenerMiddleware();
onSignedOut.startListening({
  actionCreator: signedOut,
  effect: (_action, { dispatch }) => { dispatch(api.util.resetApiState()); },
});

export const store = configureStore({
  reducer: { auth: authReducer, toasts: toastReducer, [api.reducerPath]: api.reducer },
  middleware: (getDefault) => getDefault().prepend(onSignedOut.middleware).concat(api.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();

/** Ends the session in this browser. */
export function endSession(): void {
  session.clear();
  store.dispatch(signedOut());
}

/** Logs out on the server too. Works offline: this browser always forgets. */
export async function logOut(): Promise<void> {
  const refreshToken = session.get()?.refreshToken;
  if (refreshToken) {
    await fetch(`${__API_URL__}/auth/logout`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
      keepalive: true,
      signal: AbortSignal.timeout(5000),
    }).catch(() => undefined);
  }
  endSession();
}

// Logging in or out in one tab applies to the others.
window.addEventListener('storage', (event) => {
  if (event.key !== SESSION_KEY && event.key !== null) return;
  const signed = Boolean(session.get());
  const { status } = store.getState().auth;
  if (!signed && status === 'signedIn') endSession();
  if (signed && status === 'signedOut') store.dispatch(signedIn());
});
