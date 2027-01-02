import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useDeleteRecipeMutation, useRecipeQuery } from '../api/hooks';
import { MacroList, Steps } from '../components/food';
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
            {r.isOwner && <><Link className="btn btn-quiet" to={`/recipes/${r.id}/edit`}>Edit</Link><Button variant="quiet" onClick={() => setAsking(true)}>Delete</Button></>}
          </PageHead>
          <div className="detail">
            {r.image && <img className="photo" src={r.image} alt={r.name} />}
            <div>
              <p className="muted">For one serving. The recipe makes {r.servings}.</p>
              <MacroList macros={r.nutrition.perServing} />
              {r.description && <p className="prose">{r.description}</p>}
              {r.ingredients.length > 0 && <><h2>Ingredients</h2><ul className="list">{r.ingredients.map((i, n) => <li key={i.id ?? n}><span>{i.name}</span><span className="muted">{oneDecimal(i.amount)} {i.unit}</span><span className="num">{whole(i.calories)} kcal</span></li>)}</ul></>}
              <Steps steps={r.instructions} />
            </div>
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
