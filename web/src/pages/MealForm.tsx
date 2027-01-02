import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useCreateMealMutation, useMealQuery, useUpdateMealMutation } from '../api/hooks';
import { CATEGORIES, type Category, type Meal } from '../api/types';
import { LinesField, lines, MacroSplit, num, PhotoField } from '../components/food';
import { Button, Field, FormError, Loaded, PageHead, Select, useAction } from '../components/ui';
import { fieldErrors } from '../lib/errors';
import { whole } from '../lib/format';

function Form({ meal }: { meal?: Meal }) {
  const [create, creating] = useCreateMealMutation();
  const [update, updating] = useUpdateMealMutation();
  const error = creating.error ?? updating.error;
  const fields = fieldErrors(error);
  const navigate = useNavigate();
  const act = useAction();
  const [uploading, setUploading] = useState(false);
  const [f, setF] = useState({
    name: meal?.name ?? '', category: (meal?.category ?? 'Lunch') as string, description: meal?.description ?? '',
    calories: meal ? String(meal.calories) : '', protein: meal ? String(meal.protein) : '', carbs: meal ? String(meal.carbs) : '', fat: meal ? String(meal.fat) : '',
    image: meal?.image ?? '', ingredients: meal?.ingredients.join('\n') ?? '', instructions: meal?.instructions.join('\n') ?? '',
  });
  const put = (key: keyof typeof f) => (v: string) => setF((now) => ({ ...now, [key]: v }));
  const numberField = (key: 'calories' | 'protein' | 'carbs' | 'fat', label: string, unit: string) => (
    <Field label={label} unit={unit} inputMode="decimal" pattern="[0-9]*[.,]?[0-9]*" title="Use numbers only" required={key === 'calories'} value={f[key]} onChange={(e) => put(key)(e.target.value)} error={fields[key]} />
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    const body = {
      name: f.name.trim(), category: f.category as Category, description: f.description.trim(), image: f.image,
      calories: num(f.calories), protein: num(f.protein), carbs: num(f.carbs), fat: num(f.fat),
      ingredients: lines(f.ingredients), instructions: lines(f.instructions),
    };
    const result = meal ? await update({ id: meal.id, body }) : await create(body);
    if (!result.data) return;
    void act(Promise.resolve(), meal ? 'Meal saved' : 'Meal created');
    void navigate(`/meals/${result.data.id}`, { replace: true });
  }

  return (
    <form className="editor" onSubmit={(e) => void submit(e)}>
      <div className="stack">
      <section className="card stack">
        <h2>The basics</h2>
      <Field label="Name" required maxLength={200} value={f.name} onChange={(e) => put('name')(e.target.value)} error={fields.name} />
      <Select label="Meal of the day" value={f.category} onChange={put('category')} options={CATEGORIES.map((c) => [c, c] as const)} />
      <div className="four">{numberField('calories', 'Calories', 'kcal')}{numberField('protein', 'Protein', 'g')}{numberField('carbs', 'Carbs', 'g')}{numberField('fat', 'Fat', 'g')}</div>
      <Field label="Description (optional)" maxLength={2000} value={f.description} onChange={(e) => put('description')(e.target.value)} />
      </section>
      <section className="card stack">
        <h2>How it is made</h2>
      <LinesField label="Ingredients (optional)" hint="One on each line" value={f.ingredients} onChange={put('ingredients')} />
      <LinesField label="How to make it (optional)" hint="One step on each line" value={f.instructions} onChange={put('instructions')} />
      </section>
      </div>
      <aside className="card stack">
        <PhotoField value={f.image} resource="meal" onChange={put('image')} onBusy={setUploading} />
        <div>
          <p className="tagline"><i className={`cat-${f.category}`} />{f.category}</p>
          <h2>{f.name.trim() || 'Your meal'}</h2>
          <p className="big"><strong>{whole(num(f.calories) || 0)}</strong> kcal</p>
        </div>
        <MacroSplit macros={{ calories: num(f.calories) || 0, protein: num(f.protein) || 0, carbs: num(f.carbs) || 0, fat: num(f.fat) || 0 }} />
      <FormError error={error} />
      <Button type="submit" className="wide" busy={creating.isLoading || updating.isLoading} disabled={uploading}>{meal ? 'Save meal' : 'Create meal'}</Button>
      </aside>
    </form>
  );
}

export default function MealForm() {
  const { id } = useParams();
  const meal = useMealQuery(id ?? '', { skip: !id });
  return (
    <>
      <PageHead title={id ? 'Edit meal' : 'Create a meal'} back={id ? { to: `/meals/${id}`, label: 'the meal' } : { to: '/meals', label: 'meals' }} />
      {id ? <Loaded query={{ ...meal, data: meal.currentData }}>{(m) => <Form key={m.id} meal={m} />}</Loaded> : <Form />}
    </>
  );
}
