import { useState, type FormEvent } from 'react';
import { useAddWeightMutation, useDeleteWeightMutation, useWeightsQuery, useWeightStatsQuery } from '../api/hooks';
import { WeightLine } from '../components/charts';
import { num } from '../components/food';
import { Button, Empty, Field, Loaded, PageHead, useAction } from '../components/ui';
import { dayKey, longDay, oneDecimal } from '../lib/format';

const signed = (n: number): string => `${n > 0 ? '+' : ''}${oneDecimal(n)} kg`;

export default function Weight() {
  const weights = useWeightsQuery();
  const { data: stats } = useWeightStatsQuery();
  const [add, { isLoading }] = useAddWeightMutation();
  const [remove, removing] = useDeleteWeightMutation();
  const act = useAction();
  const [kg, setKg] = useState('');
  const [date, setDate] = useState(dayKey());

  async function submit(event: FormEvent) {
    event.preventDefault();
    const measuredAt = date === dayKey() ? undefined : new Date(`${date}T08:00:00`).toISOString();
    if (await act(add({ weightKg: num(kg), ...(measuredAt && { measuredAt }) }).unwrap(), 'Weight saved')) setKg('');
  }

  return (
    <>
      <PageHead title="Weight" />
      <form className="inline-form" onSubmit={(e) => void submit(e)}>
        <Field label="Weight" unit="kg" inputMode="decimal" pattern="[0-9]+([.,][0-9]+)?" title="Use numbers only, like 72.5" required value={kg} onChange={(e) => setKg(e.target.value)} />
        <Field label="Day" type="date" required max={dayKey()} value={date} onChange={(e) => setDate(e.target.value)} />
        <Button type="submit" busy={isLoading}>Save weight</Button>
      </form>
      <Loaded query={weights}>
        {(list) => {
          const ordered = [...list].sort((a, b) => a.measuredAt.localeCompare(b.measuredAt));
          const points = ordered.map((w) => ({ at: w.measuredAt, kg: w.weightKg }));
          if (!list.length) return <Empty>Save your weight a few times and the change shows up here.</Empty>;
          return (
            <>
              {stats && stats.latest !== null && (
                <dl className="macros">
                  <div><dt>Latest</dt><dd>{oneDecimal(stats.latest)} kg</dd></div>
                  {stats.change !== null && list.length > 1 && <div><dt>Since the start</dt><dd>{signed(stats.change)}</dd></div>}
                  {stats.average7d !== null && <div><dt>7-day average</dt><dd>{oneDecimal(stats.average7d)} kg</dd></div>}
                  {stats.bmi !== null && <div><dt>BMI</dt><dd>{oneDecimal(stats.bmi)}</dd></div>}
                </dl>
              )}
              {points.length > 1 && <WeightLine points={points} />}
              <h2>Entries</h2>
              <ul className="list">
                {[...ordered].reverse().map((entry) => (
                  <li key={entry.id}>
                    <span>{longDay(dayKey(new Date(entry.measuredAt)))}</span>
                    <span className="num">{oneDecimal(entry.weightKg)} kg</span>
                    <Button variant="text" disabled={removing.isLoading} aria-label={`Remove ${oneDecimal(entry.weightKg)} kg`} onClick={() => void act(remove(entry.id).unwrap(), 'Entry removed')}>Remove</Button>
                  </li>
                ))}
              </ul>
            </>
          );
        }}
      </Loaded>
    </>
  );
}
