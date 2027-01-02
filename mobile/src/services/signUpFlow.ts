/**
 * Remembers that this session began with a sign-up, so the app opens "Check your
 * email" once. Kept in memory: after a restart, the Profile screen offers it.
 */
let pending = false;

export const setJustSignedUp = (value: boolean): void => {
  pending = value;
};

export function takeJustSignedUp(): boolean {
  const value = pending;
  pending = false;
  return value;
}
