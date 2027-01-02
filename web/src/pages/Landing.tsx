import { CalendarDays, Check, Droplets, Plus, Scale, Smartphone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Sparkline } from '../components/charts';
import { Brand } from '../components/Layout';
import { Tape } from '../components/Tape';
import { whole } from '../lib/format';
import { PHOTOS, sized } from '../lib/photo';
import { SAMPLE_GOAL as GOAL, SAMPLE_MEALS as MEALS } from './sample';

export default function Landing() {
  const [eaten, setEaten] = useState(['akara', 'jollof']);
  const [water, setWater] = useState(3);
  useEffect(() => { document.title = 'Macro: know what is left to eat today'; }, []);
  const items = MEALS.filter((m) => eaten.includes(m.id));
  const left = GOAL - items.reduce((sum, m) => sum + m.calories, 0);
  return (
    <div className="landing">
      <header className="land-top"><Brand /><nav aria-label="Account"><Link className="btn btn-ghost" to="/login">Log in</Link><Link className="btn btn-gold" to="/signup">Create account</Link></nav></header>
      <main>
        <section className="hero">
          <div className="hero-text">
            <h1>Know what is left to eat today</h1>
            <p>Log your jollof, your soup, your snacks. Macro counts the calories and shows what is left, on the web and on your phone.</p>
            <div className="row"><Link className="btn btn-gold btn-big" to="/signup">Create a free account</Link><Link className="btn btn-ghost btn-big" to="/login">Log in</Link></div>
          </div>
          <div className="hero-art">
            <img className="hero-main" src={PHOTOS.jollof} alt="A dish of jollof rice with peppers and grilled fish" />
            <img className="hero-side" src={sized(PHOTOS.poundedYam, 600)} alt="Pounded yam with vegetable soup" />
          </div>
          <div className="demo">
            <p className="demo-left"><strong>{whole(Math.abs(left))}</strong> kcal {left >= 0 ? 'left' : 'over'} of {whole(GOAL)}</p>
            <Tape items={items} goal={GOAL} />
            <div className="demo-meals">
              {MEALS.map((m) => (
                <button key={m.id} type="button" aria-pressed={eaten.includes(m.id)} onClick={() => setEaten((now) => now.includes(m.id) ? now.filter((id) => id !== m.id) : [...now, m.id])}>
                  {eaten.includes(m.id) ? <Check size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}{m.name}<span className="num">{m.calories}</span>
                </button>
              ))}
            </div>
            <p className="note">Try it with these example meals.</p>
          </div>
        </section>

        <section className="land-section">
          <h2>One day, all in one place</h2>
          <div className="bento">
            <article className="tile tile-photo">
              <img src={sized(PHOTOS.stew, 1000)} alt="" loading="lazy" />
              <div><h3>Add the food you really eat</h3><p>Create a meal once, with your own photo and numbers. After that, logging it takes one tap.</p></div>
            </article>
            <article className="tile tile-water">
              <h3><Droplets size={22} aria-hidden="true" />Water</h3>
              <p>Tap a glass each time you drink.</p>
              <div className="glasses">{Array.from({ length: 8 }, (_, i) => <button key={i} type="button" aria-label={`${i + 1} of 8 glasses`} aria-pressed={i < water} onClick={() => setWater(i + 1 === water ? i : i + 1)} />)}</div>
              <p className="num"><strong>{whole(water * 250)}</strong> of 2,000 ml</p>
            </article>
            <article className="tile">
              <h3><Scale size={22} aria-hidden="true" />Weight</h3>
              <p>See the direction, not only the last number.</p>
              <Sparkline values={[82.4, 82.1, 82.3, 81.6, 81.2, 81.3, 80.6, 80.1]} label="Example weight going from 82.4 to 80.1 kg" />
            </article>
            <article className="tile">
              <h3><CalendarDays size={22} aria-hidden="true" />Meal plans</h3>
              <p>Plan 7 days. Macro writes the shopping list from your recipes.</p>
              <ul className="ticks">{['Rice, 1,000 g', 'Tomatoes, 6 pieces', 'Palm oil, 200 ml'].map((x) => <li key={x}><Check size={16} aria-hidden="true" />{x}</li>)}</ul>
            </article>
            <article className="tile tile-dark">
              <h3><Smartphone size={22} aria-hidden="true" />On your phone too</h3>
              <p>Use the same account in the Macro app for Android. Log lunch on your phone and see it here. The app can also remind you when it is time to eat, drink or weigh in.</p>
            </article>
          </div>
        </section>

        <section className="land-end">
          <img src={sized(PHOTOS.friedRice, 1200)} alt="" loading="lazy" />
          <div><h2>What did you eat today?</h2><p>Start with your last meal. It takes about a minute.</p><Link className="btn btn-gold btn-big" to="/signup">Create a free account</Link></div>
        </section>
      </main>
      <footer className="land-foot"><Brand /><p>Calorie numbers are estimates. Macro does not give medical advice.</p></footer>
    </div>
  );
}
