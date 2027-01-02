import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { session } from './session';

interface AuthState {
  status: 'signedIn' | 'signedOut';
  /** True when the server ended the session, so the log-in page can say why. */
  expired: boolean;
}

const authSlice = createSlice({
  name: 'auth',
  initialState: (): AuthState => ({ status: session.get() ? 'signedIn' : 'signedOut', expired: false }),
  reducers: {
    signedIn: () => ({ status: 'signedIn' as const, expired: false }),
    signedOut: (_state, action: PayloadAction<{ expired?: boolean } | undefined>) => ({
      status: 'signedOut' as const,
      expired: action.payload?.expired ?? false,
    }),
  },
});

export const { signedIn, signedOut } = authSlice.actions;
export default authSlice.reducer;
