import { useEffect, type ReactNode } from 'react';
import { Tape } from '../../components/Tape';
import { Brand } from '../../components/Layout';
import { WakingNotice } from '../../components/ui';
import { PHOTOS, sized } from '../../lib/photo';
import { SAMPLE_GOAL, SAMPLE_MEALS } from '../sample';

/** The form on one side, food on the other. */
export function AuthPage({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  useEffect(() => { document.title = `${title} | Macro`; }, [title]);
  return (
    <div className="auth">
      <div className="auth-form">
        <Brand />
        <main>
          <h1>{title}</h1>
          {intro && <p className="intro">{intro}</p>}
          {children}
          <WakingNotice />
        </main>
      </div>
      <aside aria-hidden="true">
        <img src={sized(PHOTOS.jollof, 1200)} alt="" />
        <div className="auth-sample">
          <p><strong>660</strong> kcal left today</p>
          <Tape items={SAMPLE_MEALS.slice(0, 3)} goal={SAMPLE_GOAL} size="small" />
          <ul>{SAMPLE_MEALS.slice(0, 3).map((m) => <li key={m.id}><i className={`cat-${m.category}`} />{m.name}<span className="num">{m.calories}</span></li>)}</ul>
        </div>
      </aside>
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
