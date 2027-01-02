import { CalendarDays } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useCreatePlanMutation, usePlansQuery } from '../api/hooks';
import { Button, Empty, Field, FormError, Loaded, PageHead } from '../components/ui';
import { addDays, dayKey, shortDay } from '../lib/format';

export default function Plans() {
  const plans = usePlansQuery();
  const [create, { isLoading, error }] = useCreatePlanMutation();
  const [name, setName] = useState('');
  const [startDate, setStart] = useState(dayKey());
  const navigate = useNavigate();
  async function submit(event: FormEvent) {
    event.preventDefault();
    const { data } = await create({ name: name.trim(), startDate });
    if (data) void navigate(`/plans/${data.id}`);
  }
  return (
    <>
      <PageHead title="Meal plans" intro="Decide the week once, and shop from one list." />
      <div className="dash-side">
        <div>
          <Loaded query={plans}>
            {(list) => list.length === 0 ? <Empty icon={CalendarDays}>A plan holds 7 days of meals and recipes, and makes the shopping list for you.</Empty> : (
              <ul className="cards cards-wide">
                {list.map((p) => {
                  const start = p.startDate.slice(0, 10);
                  const week = Array.from({ length: 7 }, (_, i) => addDays(start, i));
                  return (
                    <li key={p.id} className="card plan-card">
                      <h2><Link to={`/plans/${p.id}`}>{p.name}</Link></h2>
                      <p className="muted">{shortDay(start)} to {shortDay(week[6]!)}, {p.entries.length === 1 ? '1 meal' : `${p.entries.length} meals`}</p>
                      <div className="plan-days" aria-hidden="true">{week.map((d) => <span key={d} className={p.entries.some((e) => e.date.slice(0, 10) === d) ? 'on' : ''}>{new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: 'narrow' })}</span>)}</div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Loaded>
        </div>
        <form className="card stack" onSubmit={(e) => void submit(e)}>
          <h2>New plan</h2>
          <Field label="Name" required maxLength={200} placeholder="This week" value={name} onChange={(e) => setName(e.target.value)} />
          <Field label="First day" type="date" required value={startDate} onChange={(e) => setStart(e.target.value)} />
          <FormError error={error} />
          <Button type="submit" className="wide" busy={isLoading}>Create plan</Button>
        </form>
      </div>
    </>
  );
}
