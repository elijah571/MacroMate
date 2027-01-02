import { CalendarPlus, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useDeleteRecipeMutation, useRecipeQuery } from '../api/hooks';
import { MacroSplit, Steps, Thumb } from '../components/food';
import { Button, Confirm, Loaded, PageHead, useAction } from '../components/ui';
import { oneDecimal, whole } from '../lib/format';

export default function RecipeDetail() {
  const recipe = useRecipeQuery(useParams().id!);
  const [remove, removing] = useDeleteRecipeMutation();
  const [asking, setAsking] = useState(false);
  const act = useAction();
  const navigate = useNavigate();
  return (
    <Loaded query={{ ...recipe, data: recipe.currentData }}>
      {(r) => (
        <>
          <PageHead title={r.name} back={{ to: '/recipes', label: 'recipes' }}>
            {r.isOwner && <><Link className="btn btn-quiet" to={`/recipes/${r.id}/edit`}><Pencil size={18} aria-hidden="true" />Edit</Link><Button variant="quiet" icon={Trash2} onClick={() => setAsking(true)}>Delete</Button></>}
          </PageHead>
          <div className="detail">
            <div className="detail-photo"><Thumb src={r.image} width={1200} /></div>
            <section className="card facts">
              <p className="tagline">One serving. The recipe makes {r.servings}.</p>
              <p className="big"><strong>{whole(r.nutrition.perServing.calories)}</strong> kcal</p>
              <MacroSplit macros={r.nutrition.perServing} />
              {r.description && <p className="prose">{r.description}</p>}
              <Link className="btn btn-primary wide" to="/plans"><CalendarPlus size={18} aria-hidden="true" />Add to a meal plan</Link>
            </section>
            {r.ingredients.length > 0 && <section className="card"><h2>Ingredients</h2><ul className="list">{r.ingredients.map((i, n) => <li key={i.id ?? n}><span>{i.name}</span><span className="muted">{oneDecimal(i.amount)} {i.unit}</span><span className="num">{whole(i.calories)} kcal</span></li>)}</ul></section>}
            <Steps steps={r.instructions} />
          </div>
          {asking && (
            <Confirm title={`Delete ${r.name}?`} action="Delete recipe" busy={removing.isLoading} onClose={() => setAsking(false)}
              onConfirm={() => void act(remove(r.id).unwrap(), `${r.name} deleted`).then((ok) => { if (ok) void navigate('/recipes', { replace: true }); })}>
              <p>This takes it out of your recipes for good.</p>
            </Confirm>
          )}
        </>
      )}
    </Loaded>
  );
}
