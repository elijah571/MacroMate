import { Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useCreateRecipeMutation, useRecipeQuery, useUpdateRecipeMutation } from '../api/hooks';
import type { Recipe } from '../api/types';
import { LinesField, lines, MacroSplit, num, PhotoField } from '../components/food';
import { Button, Field, FormError, IconButton, Loaded, PageHead, Switch, useAction } from '../components/ui';
import { fieldErrors } from '../lib/errors';
import { whole } from '../lib/format';

interface Row { key: number; name: string; amount: string; unit: string; calories: string; protein: string; carbs: string; fat: string }
let nextKey = 0;
const blank = (): Row => ({ key: ++nextKey, name: '', amount: '', unit: 'g', calories: '', protein: '', carbs: '', fat: '' });
const COLUMNS = [['amount', 'Amount'], ['unit', 'Unit'], ['calories', 'Calories'], ['protein', 'Protein (g)'], ['carbs', 'Carbs (g)'], ['fat', 'Fat (g)']] as const;

function Form({ recipe }: { recipe?: Recipe }) {
  const [create, creating] = useCreateRecipeMutation();
  const [update, updating] = useUpdateRecipeMutation();
  const error = creating.error ?? updating.error;
  const navigate = useNavigate();
  const act = useAction();
  const [uploading, setUploading] = useState(false);
  const [f, setF] = useState({
    name: recipe?.name ?? '', description: recipe?.description ?? '', servings: String(recipe?.servings ?? 1), image: recipe?.image ?? '',
    instructions: recipe?.instructions.join('\n') ?? '', isPublic: recipe?.isPublic ?? false,
  });
  const [rows, setRows] = useState<Row[]>(() => recipe?.ingredients.length
    ? recipe.ingredients.map((i) => ({ key: ++nextKey, name: i.name, amount: String(i.amount), unit: i.unit, calories: String(i.calories), protein: String(i.protein), carbs: String(i.carbs), fat: String(i.fat) }))
    : [blank()]);
  const edit = (key: number, field: keyof Row, value: string) => setRows(rows.map((r) => r.key === key ? { ...r, [field]: value } : r));
  const per = (key: 'calories' | 'protein' | 'carbs' | 'fat') => rows.reduce((sum, r) => sum + (num(r[key]) || 0), 0) / Math.max(num(f.servings) || 1, 1);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const body = {
      name: f.name.trim(), description: f.description.trim(), servings: Math.round(num(f.servings)), image: f.image, isPublic: f.isPublic, instructions: lines(f.instructions),
      ingredients: rows.filter((r) => r.name.trim()).map((r) => ({
        name: r.name.trim(), amount: num(r.amount), unit: r.unit.trim() || 'g', calories: num(r.calories), protein: num(r.protein), carbs: num(r.carbs), fat: num(r.fat),
      })),
    };
    const result = recipe ? await update({ id: recipe.id, body }) : await create(body);
    if (!result.data) return;
    void act(Promise.resolve(), recipe ? 'Recipe saved' : 'Recipe created');
    void navigate(`/recipes/${result.data.id}`, { replace: true });
  }

  return (
    <form className="editor" onSubmit={(e) => void submit(e)}>
      <div className="stack">
        <section className="card stack">
          <h2>The basics</h2>
          <div className="basics">
            <Field label="Name" required maxLength={200} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} error={fieldErrors(error).name} />
            <Field label="Servings" type="number" required min={1} max={100} value={f.servings} onChange={(e) => setF({ ...f, servings: e.target.value })} />
          </div>
          <Field label="Description (optional)" value={f.description} maxLength={5000} onChange={(e) => setF({ ...f, description: e.target.value })} />
        </section>
        <section className="card">
          <h2>Ingredients</h2>
          <p className="muted">Enter the values for the amount you use.</p>
          {rows.map((r, n) => (
            <div className="ingredient" key={r.key}>
              <Field label="Ingredient" maxLength={200} value={r.name} required={COLUMNS.some(([c]) => c !== 'unit' && r[c])} onChange={(e) => edit(r.key, 'name', e.target.value)} />
              {COLUMNS.map(([c, label]) => <Field key={c} label={label} {...(c === 'unit' ? { maxLength: 20 } : { inputMode: 'decimal' as const, pattern: '[0-9]*[.,]?[0-9]*', title: 'Use numbers only' })} value={r[c]} onChange={(e) => edit(r.key, c, e.target.value)} />)}
              <IconButton icon={Trash2} label={`Remove ingredient ${n + 1}`} disabled={rows.length === 1} onClick={() => setRows(rows.filter((x) => x.key !== r.key))} />
            </div>
          ))}
          <Button variant="quiet" icon={Plus} disabled={rows.length >= 100} onClick={() => setRows([...rows, blank()])}>Add an ingredient</Button>
        </section>
        <section className="card stack"><h2>Method</h2><LinesField label="How to make it (optional)" hint="One step on each line" value={f.instructions} onChange={(v) => setF({ ...f, instructions: v })} /></section>
      </div>
      <aside className="card stack">
        <PhotoField value={f.image} resource="recipe" onChange={(image) => setF((now) => ({ ...now, image }))} onBusy={setUploading} />
        <div><p className="tagline">One serving</p><h2>{f.name.trim() || 'Your recipe'}</h2><p className="big"><strong>{whole(per('calories'))}</strong> kcal</p></div>
        <MacroSplit macros={{ calories: per('calories'), protein: per('protein'), carbs: per('carbs'), fat: per('fat') }} />
        <Switch label="Share this recipe" hint="Other Macro users can see it" checked={f.isPublic} onChange={(isPublic) => setF({ ...f, isPublic })} />
        <FormError error={error} />
        <Button type="submit" className="wide" busy={creating.isLoading || updating.isLoading} disabled={uploading}>{recipe ? 'Save recipe' : 'Create recipe'}</Button>
      </aside>
    </form>
  );
}

export default function RecipeForm() {
  const { id } = useParams();
  const recipe = useRecipeQuery(id ?? '', { skip: !id });
  return (
    <>
      <PageHead title={id ? 'Edit recipe' : 'Create a recipe'} back={id ? { to: `/recipes/${id}`, label: 'the recipe' } : { to: '/recipes', label: 'recipes' }} />
      {id ? <Loaded query={{ ...recipe, data: recipe.currentData }}>{(r) => <Form key={r.id} recipe={r} />}</Loaded> : <Form />}
    </>
  );
}
