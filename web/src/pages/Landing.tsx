import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Brand } from '../components/Layout';
import { Tape, type TapeItem } from '../components/Tape';
import { whole } from '../lib/format';

const GOAL = 2000;
const MEALS: TapeItem[] = [
  { id: 'akara', name: 'Akara and pap', calories: 420, category: 'Breakfast' },
  { id: 'jollof', name: 'Jollof rice and chicken', calories: 680, category: 'Lunch' },
  { id: 'plantain', name: 'Roasted plantain', calories: 240, category: 'Snacks' },
  { id: 'egusi', name: 'Egusi and pounded yam', calories: 720, category: 'Dinner' },
];

export default function Landing() {
  const [eaten, setEaten] = useState(['akara', 'jollof']);
  useEffect(() => { document.title = 'Macro: log what you eat'; }, []);
  const items = MEALS.filter((m) => eaten.includes(m.id));
  const left = GOAL - items.reduce((sum, m) => sum + m.calories, 0);
  return (
    <div className="landing">
      <header><Brand /><nav aria-label="Account"><Link to="/login">Log in</Link><Link className="btn btn-gold" to="/signup">Create account</Link></nav></header>
      <main>
        <h1>See how much of today is left to eat</h1>
        <p>Log each meal and watch it take its place in your day. Macro keeps count of your calories, water and weight, on the web and on your phone.</p>
        <section className="demo" aria-label="Try it">
          <p className="demo-left"><strong>{whole(Math.abs(left))}</strong> kcal {left >= 0 ? 'left' : 'over'} of {whole(GOAL)}</p>
          <Tape items={items} goal={GOAL} />
          <div className="demo-meals">
            {MEALS.map((m) => (
              <button key={m.id} type="button" aria-pressed={eaten.includes(m.id)} onClick={() => setEaten((now) => now.includes(m.id) ? now.filter((id) => id !== m.id) : [...now, m.id])}>
                <i className={`cat-${m.category}`} />{m.name}<span>{m.calories}</span>
              </button>
            ))}
          </div>
          <p className="demo-note">Example meals. Tap one to add it or take it off.</p>
        </section>
      </main>
    </div>
  );
}
