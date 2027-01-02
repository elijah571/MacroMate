import { Plus, ShoppingBasket, Trash2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useAddToPlanMutation, useDeletePlanMutation, useMealsQuery, usePlanQuery, useRecipesQuery, useRemoveFromPlanMutation, useShoppingListQuery } from '../api/hooks';
import { CATEGORIES, type Category, type Plan } from '../api/types';
import { num } from '../components/food';
import { Button, Confirm, Field, IconButton, Loaded, Modal, PageHead, useAction } from '../components/ui';
import { addDays, dayKey, longDay, oneDecimal, shortDay, whole } from '../lib/format';

function AddDialog({ plan, slot, onClose }: { plan: Plan; slot: { day: string; category: Category }; onClose: () => void }) {
  const { data: meals = [] } = useMealsQuery({ scope: 'all' });
  const { data: recipes = [] } = useRecipesQuery({});
  const [add, { isLoading }] = useAddToPlanMutation();
  const act = useAction();
  const [food, setFood] = useState('');
  const [servings, setServings] = useState('1');
  function submit(event: FormEvent) {
    event.preventDefault();
    const [kind, id] = food.split(':') as [string, string];
    void act(add({ planId: plan.id, date: slot.day, category: slot.category, servings: num(servings), ...(kind === 'recipe' ? { recipeId: id } : { mealId: id }) }).unwrap(), 'Added to the plan').then((ok) => { if (ok) onClose(); });
  }
  return (
    <Modal title={`${slot.category}, ${longDay(slot.day)}`} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <div className="field">
          <label htmlFor="food">Meal or recipe</label>
          <select id="food" required value={food} onChange={(e) => setFood(e.target.value)}>
            <option value="">Choose one</option>
            {recipes.length > 0 && <optgroup label="Recipes">{recipes.map((r) => <option key={r.id} value={`recipe:${r.id}`}>{r.name}</option>)}</optgroup>}
            {CATEGORIES.map((c) => <optgroup key={c} label={c}>{meals.filter((m) => m.category === c).map((m) => <option key={m.id} value={`meal:${m.id}`}>{m.name}</option>)}</optgroup>)}
          </select>
        </div>
        <Field label="Servings" type="number" step="any" min={0.1} max={100} required value={servings} onChange={(e) => setServings(e.target.value)} />
        <Button type="submit" className="wide" busy={isLoading}>Add to plan</Button>
      </form>
    </Modal>
  );
}

function Shopping({ id }: { id: string }) {
  const list = useShoppingListQuery(id);
  const [bought, setBought] = useState<string[]>([]);
  return (
    <section className="card">
      <h2><ShoppingBasket size={20} aria-hidden="true" />Shopping list</h2>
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
  const [slot, setSlot] = useState<{ day: string; category: Category } | null>(null);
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
            <PageHead title={p.name} intro={`${shortDay(start)} to ${shortDay(week[6]!)}`} back={{ to: '/plans', label: 'meal plans' }}><Button variant="quiet" icon={Trash2} onClick={() => setAsking(true)}>Delete plan</Button></PageHead>
            <div className="dash">
              <div className="board">
                {days.map((day) => {
                  const entries = p.entries.filter((e) => e.date.slice(0, 10) === day);
                  return (
                    <section key={day} className={day === dayKey() ? 'card board-day board-today' : 'card board-day'}>
                      <h2>{new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' })}<small className="num">{whole(entries.reduce((sum, e) => sum + e.nutrition.calories, 0))} kcal</small></h2>
                      {CATEGORIES.map((category) => (
                        <div key={category} className={`slot cat-${category}`}>
                          <h3><i className={`cat-${category}`} />{category}<IconButton icon={Plus} label={`Add ${category.toLowerCase()}, ${longDay(day)}`} onClick={() => setSlot({ day, category })} /></h3>
                          {entries.filter((e) => e.category === category).map((e) => (
                            <div key={e.id} className="slot-item">
                              <span>{e.name}<small className="num">{whole(e.nutrition.calories)} kcal{e.servings === 1 ? '' : `, ${oneDecimal(e.servings)} servings`}</small></span>
                              <IconButton icon={X} label={`Remove ${e.name}`} disabled={removing.isLoading} onClick={() => void act(removeEntry({ planId: p.id, entryId: e.id }).unwrap(), `${e.name} removed`)} />
                            </div>
                          ))}
                        </div>
                      ))}
                    </section>
                  );
                })}
              </div>
              <Shopping id={p.id} />
            </div>
            {slot && <AddDialog plan={p} slot={slot} onClose={() => setSlot(null)} />}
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
