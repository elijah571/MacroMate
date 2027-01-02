import { Plus, Search, UserRound, UtensilsCrossed } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useLogMealMutation, useMealsQuery } from '../api/hooks';
import { CATEGORIES } from '../api/types';
import { Thumb } from '../components/food';
import { Button, Empty, Loaded, PageHead, useAction } from '../components/ui';
import { dayKey, eatenAt, isDay, longDay, whole } from '../lib/format';
import { useDebounced } from '../lib/useDebounced';

export default function Meals() {
  const [params, setParams] = useSearchParams();
  const asked = params.get('date');
  const date = isDay(asked) && asked < dayKey() ? asked : dayKey();
  const past = date !== dayKey();
  const category = CATEGORIES.find((c) => c === params.get('category')) ?? '';
  const mine = params.get('show') === 'mine';
  const [search, setSearch] = useState('');
  const text = useDebounced(search.trim());
  const meals = useMealsQuery({ ...(text && { search: text }), ...(category && { category }), scope: mine ? 'mine' : 'all' });
  const [log, { isLoading, originalArgs }] = useLogMealMutation();
  const act = useAction();
  const choose = (key: string, value: string) => setParams((now) => { if (value) now.set(key, value); else now.delete(key); return now; }, { replace: true });
  return (
    <>
      <PageHead title={past ? `Log a meal for ${longDay(date)}` : 'Meals'} intro="Pick what you ate, or create your own." {...(past && { back: { to: `/?date=${date}`, label: longDay(date) } })}>
        <Link className="btn btn-primary" to="/meals/new"><Plus size={18} aria-hidden="true" />Create a meal</Link>
      </PageHead>
      <div className="toolbar">
        <label className="search"><Search size={20} aria-hidden="true" /><input type="search" aria-label="Search meals" placeholder="Search meals" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        <div className="chips" role="group" aria-label="Meal of the day">
          {['', ...CATEGORIES].map((c) => <button key={c} type="button" aria-pressed={category === c} onClick={() => choose('category', c)}>{c ? <><i className={`cat-${c}`} />{c}</> : 'All'}</button>)}
          <button type="button" aria-pressed={mine} onClick={() => choose('show', mine ? '' : 'mine')}><UserRound size={16} aria-hidden="true" />My meals</button>
        </div>
      </div>
      <Loaded query={meals}>
        {(list) => list.length === 0
          ? <Empty icon={UtensilsCrossed} action={<Link className="btn btn-primary" to="/meals/new">Create a meal</Link>}>{text ? `No meals match “${text}”. Create it, and it stays in your list.` : 'No meals here yet.'}</Empty>
          : (
            <ul className={meals.isFetching ? 'cards fading' : 'cards'}>
              {list.map((m) => (
                <li key={m.id} className="food card">
                  <Link to={`/meals/${m.id}`} tabIndex={-1} aria-hidden="true"><Thumb src={m.image} category={m.category} /></Link>
                  <div className="food-text">
                    <small><i className={`cat-${m.category}`} />{m.category}</small>
                    <h2><Link to={`/meals/${m.id}`}>{m.name}</Link></h2>
                    <p className="muted">{whole(m.protein)} g protein, {whole(m.carbs)} g carbs, {whole(m.fat)} g fat</p>
                  </div>
                  <div className="food-foot">
                    <p className="num"><strong>{whole(m.calories)}</strong> kcal</p>
                    <Button icon={Plus} busy={isLoading && originalArgs?.mealId === m.id} aria-label={`Log ${m.name}`}
                      onClick={() => { const at = eatenAt(date, m.category); void act(log({ mealId: m.id, ...(at && { eatenAt: at }) }).unwrap(), `${m.name} logged${past ? ` for ${longDay(date)}` : ''}`); }}>Log</Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
      </Loaded>
    </>
  );
}
