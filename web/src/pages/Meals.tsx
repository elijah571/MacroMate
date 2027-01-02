import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useLogMealMutation, useMealsQuery } from '../api/hooks';
import { CATEGORIES } from '../api/types';
import { Thumb } from '../components/food';
import { Button, Empty, Loaded, PageHead, Select, useAction } from '../components/ui';
import { dayKey, eatenAt, isDay, longDay, whole } from '../lib/format';
import { useDebounced } from '../lib/useDebounced';

export default function Meals() {
  const [params] = useSearchParams();
  const asked = params.get('date');
  const date = isDay(asked) && asked < dayKey() ? asked : dayKey();
  const past = date !== dayKey();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [mine, setMine] = useState('all');
  const text = useDebounced(search.trim());
  const meals = useMealsQuery({ ...(text && { search: text }), ...(category && { category }), scope: mine as 'all' | 'mine' });
  const [log, { isLoading, originalArgs }] = useLogMealMutation();
  const act = useAction();
  return (
    <>
      <PageHead title={past ? `Log a meal for ${longDay(date)}` : 'Meals'} {...(past && { back: { to: `/?date=${date}`, label: longDay(date) } })}>
        <Link className="btn btn-quiet" to="/meals/new">Create a meal</Link>
      </PageHead>
      <div className="filters">
        <div className="field grow"><label htmlFor="search">Search</label><input id="search" type="search" placeholder="Rice, eggs, moi moi" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <Select label="Meal of the day" value={category} onChange={setCategory} options={[['', 'Any'], ...CATEGORIES.map((c) => [c, c] as const)]} />
        <Select label="Show" value={mine} onChange={setMine} options={[['all', 'All meals'], ['mine', 'Meals I created']]} />
      </div>
      <Loaded query={meals}>
        {(list) => list.length === 0
          ? <Empty action={<Link className="btn btn-primary" to="/meals/new">Create a meal</Link>}>{text ? `No meals match “${text}”. Create it, and it stays in your list.` : 'No meals here yet.'}</Empty>
          : (
            <ul className={meals.isFetching ? 'meals fading' : 'meals'}>
              {list.map((m) => (
                <li key={m.id}>
                  <Thumb src={m.image} category={m.category} />
                  <div>
                    <Link to={`/meals/${m.id}`}>{m.name}</Link>
                    <span className="muted">{m.category}, {whole(m.protein)} g protein, {whole(m.carbs)} g carbs, {whole(m.fat)} g fat</span>
                  </div>
                  <span className="num">{whole(m.calories)} kcal</span>
                  <Button variant="quiet" busy={isLoading && originalArgs?.mealId === m.id} aria-label={`Log ${m.name}`}
                    onClick={() => { const at = eatenAt(date, m.category); void act(log({ mealId: m.id, ...(at && { eatenAt: at }) }).unwrap(), `${m.name} logged${past ? ` for ${longDay(date)}` : ''}`); }}>Log</Button>
                </li>
              ))}
            </ul>
          )}
      </Loaded>
    </>
  );
}
