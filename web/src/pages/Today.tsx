import { Link, useSearchParams } from 'react-router';
import { useAddWaterMutation, useDayQuery, useDaySummaryQuery, useGoalsQuery, useRemoveEntryMutation, useResetWaterMutation, useWaterQuery } from '../api/hooks';
import { CATEGORIES, type DiaryEntry, type DiarySummary } from '../api/types';
import { Tape } from '../components/Tape';
import { Button, Empty, Loaded, PageHead, useAction } from '../components/ui';
import { addDays, dayKey, isDay, longDay, oneDecimal, timeOf, whole } from '../lib/format';

function Water() {
  const { data: water } = useWaterQuery();
  const { data: goals } = useGoalsQuery();
  const [add] = useAddWaterMutation();
  const [reset] = useResetWaterMutation();
  const act = useAction();
  if (!water || !goals) return null;
  const share = Math.min(100, (water.amountMl / goals.waterGoalMl) * 100);
  return (
    <section className="water" aria-labelledby="water">
      <h2 id="water">Water</h2>
      <p className="water-count"><strong>{whole(water.amountMl)}</strong> of {whole(goals.waterGoalMl)} ml</p>
      <div className="water-track" role="progressbar" aria-label="Water" aria-valuemin={0} aria-valuemax={goals.waterGoalMl} aria-valuenow={Math.min(water.amountMl, goals.waterGoalMl)}><div style={{ width: `${share}%` }} /></div>
      <div className="row">
        {[250, 500].map((ml) => <Button key={ml} variant="quiet" onClick={() => void act(add(ml).unwrap())}>Add {ml} ml</Button>)}
        {water.amountMl > 0 && <Button variant="text" onClick={() => void act(reset().unwrap(), 'Water set back to 0')}>Reset</Button>}
      </div>
    </section>
  );
}

function Day({ entries, summary, date }: { entries: DiaryEntry[]; summary: DiarySummary; date: string }) {
  const [remove, { isLoading }] = useRemoveEntryMutation();
  const act = useAction();
  const { totals, goal } = summary;
  const left = goal - totals.calories;
  const ordered = [...entries].sort((a, b) => CATEGORIES.indexOf(a.meal.category) - CATEGORIES.indexOf(b.meal.category) || a.addedAt.localeCompare(b.addedAt));
  return (
    <>
      <section className="day-sum" aria-label="Calories">
        <p className="left"><strong>{whole(Math.abs(left))}</strong> kcal {left >= 0 ? 'left' : 'over your goal'}</p>
        <Tape items={ordered.map((e) => ({ id: e.entryId, name: e.meal.name, calories: e.meal.calories, category: e.meal.category }))} goal={goal} />
        <dl className="macros">
          <div><dt>Eaten</dt><dd>{whole(totals.calories)} of {whole(goal)} kcal</dd></div>
          <div><dt>Protein</dt><dd>{oneDecimal(totals.protein)} g</dd></div>
          <div><dt>Carbs</dt><dd>{oneDecimal(totals.carbs)} g</dd></div>
          <div><dt>Fat</dt><dd>{oneDecimal(totals.fat)} g</dd></div>
        </dl>
      </section>
      <div className={date === dayKey() ? 'day-body' : ''}>
        <div>
          {entries.length === 0 && <Empty action={<Link className="btn btn-primary" to={`/meals?date=${date}`}>Choose a meal</Link>}>Nothing logged {date === dayKey() ? 'yet today' : 'on this day'}.</Empty>}
          {CATEGORIES.map((category) => {
            const list = ordered.filter((e) => e.meal.category === category);
            if (!list.length) return null;
            return (
              <section key={category} className="group">
                <h2><i className={`cat-${category}`} />{category}<span>{whole(list.reduce((s, e) => s + e.meal.calories, 0))} kcal</span></h2>
                <ul className="list">
                  {list.map((e) => (
                    <li key={e.entryId}>
                      <Link to={`/meals/${e.meal.id}`}>{e.meal.name}</Link>
                      <span className="muted">{timeOf(e.addedAt)}</span>
                      <span className="num">{whole(e.meal.calories)}</span>
                      <Button variant="text" disabled={isLoading} aria-label={`Remove ${e.meal.name}`} onClick={() => void act(remove(e.entryId).unwrap(), `${e.meal.name} removed`)}>Remove</Button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
        {date === dayKey() && <Water />}
      </div>
    </>
  );
}

export default function Today() {
  const [params, setParams] = useSearchParams();
  const today = dayKey();
  const asked = params.get('date');
  const date = isDay(asked) && asked < today ? asked : today;
  const day = useDayQuery(date, { refetchOnMountOrArgChange: 30, refetchOnFocus: true });
  const summary = useDaySummaryQuery(date, { refetchOnMountOrArgChange: 30 });
  const go = (to: string) => setParams(to >= today ? {} : { date: to });
  return (
    <>
      <PageHead title={longDay(date)}>
        <div className="day-nav">
          <Button variant="quiet" onClick={() => go(addDays(date, -1))}>Previous day</Button>
          <input type="date" aria-label="Go to a day" value={date} max={today} onChange={(e) => isDay(e.target.value) && go(e.target.value)} />
          <Button variant="quiet" disabled={date === today} onClick={() => go(addDays(date, 1))}>Next day</Button>
        </div>
        <Link className="btn btn-primary" to={date === today ? '/meals' : `/meals?date=${date}`}>Log a meal</Link>
      </PageHead>
      <Loaded query={{ ...day, data: day.currentData }}>
        {(entries) => <Loaded query={{ ...summary, data: summary.currentData }}>{(s) => <Day entries={entries} summary={s} date={date} />}</Loaded>}
      </Loaded>
    </>
  );
}
