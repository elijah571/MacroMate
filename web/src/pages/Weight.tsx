import { Activity, CalendarRange, Scale, Trash2, TrendingDown, TrendingUp } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useAddWeightMutation, useDeleteWeightMutation, useWeightsQuery, useWeightStatsQuery } from '../api/hooks';
import { WeightLine } from '../components/charts';
import { num } from '../components/food';
import { Button, Field, IconButton, Loaded, PageHead, Stat, useAction } from '../components/ui';
import { dayKey, longDay, oneDecimal } from '../lib/format';

const signed = (n: number): string => `${n > 0 ? '+' : ''}${oneDecimal(n)}`;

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
      <PageHead title="Weight" intro="Weigh yourself at the same time of day. Small changes up and down are normal." />
      <Loaded query={weights}>
        {(list) => {
          const ordered = [...list].sort((a, b) => a.measuredAt.localeCompare(b.measuredAt));
          const points = ordered.map((w) => ({ at: w.measuredAt, kg: w.weightKg }));
          return (
            <div className="dash">
              {stats && stats.latest !== null && (
                <dl className="stats">
                  <Stat icon={Scale} label="Latest" value={oneDecimal(stats.latest)} unit="kg" />
                  {stats.change !== null && list.length > 1 && <Stat icon={stats.change > 0 ? TrendingUp : TrendingDown} label="Since the start" value={signed(stats.change)} unit="kg" />}
                  {stats.average7d !== null && <Stat icon={CalendarRange} label="7-day average" value={oneDecimal(stats.average7d)} unit="kg" />}
                  {stats.bmi !== null && <Stat icon={Activity} label="BMI" value={oneDecimal(stats.bmi)} />}
                </dl>
              )}
              <div className="dash-top">
                <section className="card">
                  <h2>Your weight over time</h2>
                  {points.length > 1 ? <WeightLine points={points} /> : <p className="muted">Save your weight on two different days and the line starts here.</p>}
                </section>
                <form className="card stack" onSubmit={(e) => void submit(e)}>
                  <h2>Save your weight</h2>
                  <Field label="Weight" unit="kg" inputMode="decimal" pattern="[0-9]+([.,][0-9]+)?" title="Use numbers only, like 72.5" required value={kg} onChange={(e) => setKg(e.target.value)} />
                  <Field label="Day" type="date" required max={dayKey()} value={date} onChange={(e) => setDate(e.target.value)} />
                  <Button type="submit" className="wide" busy={isLoading}>Save weight</Button>
                </form>
              </div>
              {list.length > 0 && (
                <section className="card">
                  <h2>Entries</h2>
                  <ul className="list">
                    {[...ordered].reverse().map((entry) => (
                      <li key={entry.id}>
                        <span>{longDay(dayKey(new Date(entry.measuredAt)))}</span>
                        <span className="num">{oneDecimal(entry.weightKg)} kg</span>
                        <IconButton icon={Trash2} label={`Remove ${oneDecimal(entry.weightKg)} kg`} disabled={removing.isLoading} onClick={() => void act(remove(entry.id).unwrap(), 'Entry removed')} />
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          );
        }}
      </Loaded>
    </>
  );
}
