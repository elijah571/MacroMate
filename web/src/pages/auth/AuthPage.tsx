import { useEffect, type ReactNode } from 'react';
import { Brand } from '../../components/Layout';
import { WakingNotice } from '../../components/ui';

export function AuthPage({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  useEffect(() => { document.title = `${title} | Macro`; }, [title]);
  return (
    <div className="auth">
      <header><Brand /></header>
      <main>
        <h1>{title}</h1>
        {intro && <p className="intro">{intro}</p>}
        {children}
        <WakingNotice />
      </main>
    </div>
  );
}

/** The password rule, checked before the server does. */
export function passwordProblem(password: string, again?: string): string | undefined {
  if (password.length < 8) return 'Use at least 8 characters.';
  if (password.length > 128) return 'Use 128 characters or fewer.';
  if (again !== undefined && again !== password) return 'The two passwords are different.';
  return undefined;
}
