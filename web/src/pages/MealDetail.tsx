import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useDeleteMealMutation, useLogMealMutation, useMealQuery } from '../api/hooks';
import { MacroSplit, Steps, Thumb } from '../components/food';
import { Button, Confirm, Loaded, PageHead, useAction } from '../components/ui';
import { whole } from '../lib/format';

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
            {m.isCustom && <><Link className="btn btn-quiet" to={`/meals/${m.id}/edit`}><Pencil size={18} aria-hidden="true" />Edit</Link><Button variant="quiet" icon={Trash2} onClick={() => setAsking(true)}>Delete</Button></>}
          </PageHead>
          <div className="detail">
            <div className="detail-photo"><Thumb src={m.image} category={m.category} width={1200} /></div>
            <section className="card facts">
              <p className="tagline"><i className={`cat-${m.category}`} />{m.category}</p>
              <p className="big"><strong>{whole(m.calories)}</strong> kcal</p>
              <MacroSplit macros={m} />
              {m.description && <p className="prose">{m.description}</p>}
              <Button className="wide" icon={Plus} busy={logging.isLoading} onClick={() => void act(log({ mealId: m.id }).unwrap(), `${m.name} logged for today`)}>Log for today</Button>
            </section>
            {m.ingredients.length > 0 && <section className="card"><h2>Ingredients</h2><ul className="plain">{m.ingredients.map((x, i) => <li key={i}>{x}</li>)}</ul></section>}
            <Steps steps={m.instructions} />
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
