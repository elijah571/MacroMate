import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useDeleteMealMutation, useLogMealMutation, useMealQuery } from '../api/hooks';
import { Button, Confirm, Loaded, PageHead, useAction } from '../components/ui';
import { MacroList, Steps } from '../components/food';

export default function MealDetail() {
  const meal = useMealQuery(useParams().id!);
  const [log, logging] = useLogMealMutation();
  const [remove, removing] = useDeleteMealMutation();
  const [asking, setAsking] = useState(false);
  const act = useAction();
  const navigate = useNavigate();
  return (
    <Loaded query={{ ...meal, data: meal.currentData }}>
      {(m) => (
        <>
          <PageHead title={m.name} back={{ to: '/meals', label: 'meals' }}>
            {m.isCustom && <><Link className="btn btn-quiet" to={`/meals/${m.id}/edit`}>Edit</Link><Button variant="quiet" onClick={() => setAsking(true)}>Delete</Button></>}
            <Button busy={logging.isLoading} onClick={() => void act(log({ mealId: m.id }).unwrap(), `${m.name} logged for today`)}>Log for today</Button>
          </PageHead>
          <div className="detail">
            {m.image && <img className="photo" src={m.image} alt={m.name} />}
            <div>
              <MacroList macros={m} />
              {m.description && <p className="prose">{m.description}</p>}
              {m.ingredients.length > 0 && <><h2>Ingredients</h2><ul className="plain">{m.ingredients.map((x, i) => <li key={i}>{x}</li>)}</ul></>}
              <Steps steps={m.instructions} />
            </div>
          </div>
          {asking && (
            <Confirm title={`Delete ${m.name}?`} action="Delete meal" busy={removing.isLoading} onClose={() => setAsking(false)}
              onConfirm={() => void act(remove(m.id).unwrap(), `${m.name} deleted`).then((ok) => { if (ok) void navigate('/meals', { replace: true }); })}>
              <p>This takes it out of your meals for good.</p>
            </Confirm>
          )}
        </>
      )}
    </Loaded>
  );
}
