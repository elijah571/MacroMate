import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export interface Toast { id: number; text: string; tone: 'ok' | 'error' }
let nextId = 0;

const toastSlice = createSlice({
  name: 'toasts',
  initialState: [] as Toast[],
  reducers: {
    shown: {
      prepare: (text: string, tone: Toast['tone'] = 'ok') => ({ payload: { id: ++nextId, text, tone } }),
      reducer: (state, action: PayloadAction<Toast>) => [...state.filter((t) => t.text !== action.payload.text).slice(-1), action.payload],
    },
    dismissed: (state, action: PayloadAction<number>) => state.filter((t) => t.id !== action.payload),
  },
});
export const { shown: toast, dismissed: dismissToast } = toastSlice.actions;
export default toastSlice.reducer;
