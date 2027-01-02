import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useAddToPlanMutation, useDeletePlanMutation, useMealsQuery, usePlanQuery, useRecipesQuery, useRemoveFromPlanMutation, useShoppingListQuery } from '../api/hooks';
import { CATEGORIES, type Plan } from '../api/types';
import { num } from '../components/food';
import { Button, Confirm, Empty, Field, Loaded, PageHead, Select, useAction } from '../components/ui';
import { addDays, longDay, oneDecimal, whole } from '../lib/format';

function AddForm({ plan, days }: { plan: Plan; days: string[] }) {
  const { data: meals = [] } = useMealsQuery({ scope: 'all' });
  const { data: recipes = [] } = useRecipesQuery({});
  const [add, { isLoading }] = useAddToPlanMutation();
  const act = useAction();
  const [date, setDate] = useState(days[0]!);
  const [category, setCategory] = useState('Breakfast');
  const [food, setFood] = useState('');
  const [servings, setServings] = useState('1');
  function submit(event: FormEvent) {
    event.preventDefault();
    const [kind, id] = food.split(':') as [string, string];
    void act(add({ planId: plan.id, date, category, servings: num(servings), ...(kind === 'recipe' ? { recipeId: id } : { mealId: id }) }).unwrap(), 'Added to the plan');
  }
  return (
    <form className="inline-form" onSubmit={submit}>
      <Select label="Day" value={date} onChange={setDate} options={days.map((d) => [d, longDay(d)] as const)} />
      <Select label="Meal of the day" value={category} onChange={setCategory} options={CATEGORIES.map((c) => [c, c] as const)} />
      <div className="field grow">
        <label htmlFor="food">Meal or recipe</label>
        <select id="food" required value={food} onChange={(e) => setFood(e.target.value)}>
          <option value="">Choose one</option>
          {recipes.length > 0 && <optgroup label="Recipes">{recipes.map((r) => <option key={r.id} value={`recipe:${r.id}`}>{r.name}</option>)}</optgroup>}
          <optgroup label="Meals">{meals.map((m) => <option key={m.id} value={`meal:${m.id}`}>{m.name}</option>)}</optgroup>
        </select>
      </div>
      <Field label="Servings" type="number" step="any" min={0.1} max={100} required value={servings} onChange={(e) => setServings(e.target.value)} />
      <Button type="submit" busy={isLoading}>Add</Button>
    </form>
  );
}

function Shopping({ id }: { id: string }) {
  const list = useShoppingListQuery(id);
  const [bought, setBought] = useState<string[]>([]);
  return (
    <section>
      <h2>Shopping list</h2>
      <Loaded query={list}>
        {(items) => items.length === 0 ? <p className="muted">Ingredients from the recipes in this plan show up here.</p> : (
          <ul className="shopping">
            {items.map((i) => {
              const key = `${i.name}|${i.unit}`;
              return <li key={key}><label className="check"><input type="checkbox" checked={bought.includes(key)} onChange={() => setBought(bought.includes(key) ? bought.filter((b) => b !== key) : [...bought, key])} /><span>{i.name}</span></label><span className="num">{oneDecimal(i.amount)} {i.unit}</span></li>;
            })}
          </ul>
        )}
      </Loaded>
    </section>
  );
}

export default function PlanDetail() {
  const id = useParams().id!;
  const plan = usePlanQuery(id);
  const [removeEntry, removing] = useRemoveFromPlanMutation();
  const [removePlan, deleting] = useDeletePlanMutation();
  const [asking, setAsking] = useState(false);
  const act = useAction();
  const navigate = useNavigate();
  return (
    <Loaded query={{ ...plan, data: plan.currentData }}>
      {(p) => {
        const start = p.startDate.slice(0, 10);
        const week = Array.from({ length: 7 }, (_, i) => addDays(start, i));
        const days = [...new Set([...week, ...p.entries.map((e) => e.date.slice(0, 10))])].sort();
        return (
          <>
            <PageHead title={p.name} back={{ to: '/plans', label: 'meal plans' }}><Button variant="quiet" onClick={() => setAsking(true)}>Delete plan</Button></PageHead>
            <AddForm plan={p} days={week} />
            {p.entries.length === 0 && <Empty>Add the first meal above.</Empty>}
            {days.map((day) => {
              const entries = p.entries.filter((e) => e.date.slice(0, 10) === day).sort((a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category));
              if (!entries.length) return null;
              return (
                <section key={day} className="group">
                  <h2>{longDay(day)}<span>{whole(entries.reduce((s, e) => s + e.nutrition.calories, 0))} kcal</span></h2>
                  <ul className="list">
                    {entries.map((e) => (
                      <li key={e.id}>
                        <span><i className={`cat-${e.category}`} />{e.name}</span>
                        <span className="muted">{e.category}{e.servings === 1 ? '' : `, ${oneDecimal(e.servings)} servings`}</span>
                        <span className="num">{whole(e.nutrition.calories)}</span>
                        <Button variant="text" disabled={removing.isLoading} aria-label={`Remove ${e.name}`} onClick={() => void act(removeEntry({ planId: p.id, entryId: e.id }).unwrap(), `${e.name} removed`)}>Remove</Button>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
            {p.entries.length > 0 && <Shopping id={p.id} />}
            {asking && (
              <Confirm title={`Delete ${p.name}?`} action="Delete plan" busy={deleting.isLoading} onClose={() => setAsking(false)}
                onConfirm={() => void act(removePlan(p.id).unwrap(), `${p.name} deleted`).then((ok) => { if (ok) void navigate('/plans', { replace: true }); })}>
                <p>The plan and its shopping list go. Your meals and recipes stay.</p>
              </Confirm>
            )}
          </>
        );
      }}
    </Loaded>
  );
}
