import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useCreatePlanMutation, usePlansQuery } from '../api/hooks';
import { Button, Empty, Field, FormError, Loaded, PageHead } from '../components/ui';
import { dayKey, longDay } from '../lib/format';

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
      <PageHead title="Meal plans" />
      <form className="inline-form" onSubmit={(e) => void submit(e)}>
        <Field label="Name" required maxLength={200} placeholder="This week" value={name} onChange={(e) => setName(e.target.value)} />
        <Field label="First day" type="date" required value={startDate} onChange={(e) => setStart(e.target.value)} />
        <Button type="submit" busy={isLoading}>Create plan</Button>
      </form>
      <FormError error={error} />
      <Loaded query={plans}>
        {(list) => list.length === 0 ? <Empty>A plan holds 7 days of meals and recipes, and makes the shopping list for you.</Empty> : (
          <ul className="list">{list.map((p) => <li key={p.id}><Link to={`/plans/${p.id}`}>{p.name}</Link><span className="muted">From {longDay(p.startDate.slice(0, 10))}</span><span className="num">{p.entries.length === 1 ? '1 meal' : `${p.entries.length} meals`}</span></li>)}</ul>
        )}
      </Loaded>
    </>
  );
}
