import { ChevronLeft, ChevronRight, Droplets, Plus, Scale, X } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { useAddWaterMutation, useDayQuery, useDaySummaryQuery, useGoalsQuery, useProfileQuery, useRemoveEntryMutation, useResetWaterMutation, useWaterQuery, useWeeklyQuery, useWeightsQuery } from '../api/hooks';
import { CATEGORIES, type DiaryEntry, type DiarySummary } from '../api/types';
import { CalorieBars, Sparkline } from '../components/charts';
import { Thumb } from '../components/food';
import { Tape } from '../components/Tape';
import { Button, IconButton, Loaded, PageHead, useAction } from '../components/ui';
import { addDays, dayKey, isDay, longDay, oneDecimal, timeOf, whole } from '../lib/format';

function greeting(name: string | undefined): string {
  const hour = new Date().getHours();
  const time = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const first = name?.trim().split(/\s+/)[0];
  return first ? `${time}, ${first}` : time;
}

function DayStrip({ date, go }: { date: string; go: (day: string) => void }) {
  const today = dayKey();
  // Seven days ending today, or centred on an older day.
  const last = addDays(date, 3) > today ? today : addDays(date, 3);
  const days = Array.from({ length: 7 }, (_, i) => addDays(last, i - 6));
  return (
    <div className="strip">
      <IconButton icon={ChevronLeft} label="Previous day" onClick={() => go(addDays(date, -1))} />
      <div className="strip-days">
        {days.map((day) => {
          const at = new Date(`${day}T12:00:00`);
          return (
            <button key={day} type="button" aria-current={day === date ? 'date' : undefined} aria-label={longDay(day)} onClick={() => go(day)}>
              <span>{at.toLocaleDateString(undefined, { weekday: 'short' })}</span><strong>{at.getDate()}</strong>
            </button>
          );
        })}
      </div>
      <IconButton icon={ChevronRight} label="Next day" disabled={date === today} onClick={() => go(addDays(date, 1))} />
      <input type="date" aria-label="Go to a day" value={date} max={today} onChange={(e) => isDay(e.target.value) && go(e.target.value)} />
    </div>
  );
}

function Water() {
  const { data: water } = useWaterQuery();
  const { data: goals } = useGoalsQuery();
  const [add] = useAddWaterMutation();
  const [reset] = useResetWaterMutation();
  const act = useAction();
  if (!water || !goals) return <section className="card water" aria-busy="true" />;
  const share = Math.min(100, (water.amountMl / goals.waterGoalMl) * 100);
  return (
    <section className="card water" aria-labelledby="water">
      <div className="water-fill" style={{ height: `${share}%` }} aria-hidden="true" />
      <h2 id="water"><Droplets size={20} aria-hidden="true" />Water</h2>
      <p className="water-count" role="progressbar" aria-label="Water" aria-valuemin={0} aria-valuemax={goals.waterGoalMl} aria-valuenow={Math.min(water.amountMl, goals.waterGoalMl)}><strong>{whole(water.amountMl)}</strong><span>of {whole(goals.waterGoalMl)} ml</span></p>
      <div className="row">
        {[250, 500].map((ml) => <Button key={ml} variant="quiet" icon={Plus} aria-label={`Add ${ml} ml`} onClick={() => void act(add(ml).unwrap())}>{ml} ml</Button>)}
        {water.amountMl > 0 && <Button variant="text" onClick={() => void act(reset().unwrap(), 'Water set back to 0')}>Reset</Button>}
      </div>
    </section>
  );
}

function Calories({ summary, entries }: { summary: DiarySummary; entries: DiaryEntry[] }) {
  const { data: profile } = useProfileQuery();
  const { totals, goal } = summary;
  const left = goal - totals.calories;
  const goals = profile?.macroGoals;
  const macros = [['Protein', totals.protein, goals?.proteinG], ['Carbs', totals.carbs, goals?.carbsG], ['Fat', totals.fat, goals?.fatG]] as const;
  return (
    <section className="card calories" aria-label="Calories">
      <div className="calories-top">
        <p className="left"><strong>{whole(Math.abs(left))}</strong> kcal {left >= 0 ? 'left' : 'over your goal'}</p>
        <p className="eaten">{whole(totals.calories)} of {whole(goal)} kcal eaten</p>
      </div>
      <Tape items={entries.map((e) => ({ id: e.entryId, name: e.meal.name, calories: e.meal.calories, category: e.meal.category }))} goal={goal} />
      <dl className="meters">
        {macros.map(([label, grams, target]) => (
          <div key={label}>
            <dt>{label}</dt><dd><strong>{oneDecimal(grams)}</strong>{target ? ` of ${whole(target)} g` : ' g'}</dd>
            <div className="meter" aria-hidden="true"><span style={{ width: `${target ? Math.min(100, (grams / target) * 100) : 0}%` }} /></div>
          </div>
        ))}
      </dl>
    </section>
  );
}

function MealColumns({ entries, date }: { entries: DiaryEntry[]; date: string }) {
  const [remove, { isLoading }] = useRemoveEntryMutation();
  const act = useAction();
  const day = date === dayKey() ? '' : `&date=${date}`;
  return (
    <div className="columns">
      {CATEGORIES.map((category) => {
        const list = entries.filter((e) => e.meal.category === category);
        return (
          <section key={category} className="card group">
            <h2><i className={`cat-${category}`} />{category}<span className="num">{whole(list.reduce((s, e) => s + e.meal.calories, 0))} kcal</span></h2>
            <ul>
              {list.map((e) => (
                <li key={e.entryId}>
                  <Thumb src={e.meal.image} category={category} width={120} />
                  <div><Link to={`/meals/${e.meal.id}`}>{e.meal.name}</Link><small className="num">{whole(e.meal.calories)} kcal, {timeOf(e.addedAt)}</small></div>
                  <IconButton icon={X} label={`Remove ${e.meal.name}`} disabled={isLoading} onClick={() => void act(remove(e.entryId).unwrap(), `${e.meal.name} removed`)} />
                </li>
              ))}
            </ul>
            <Link className="add" to={`/meals?category=${category}${day}`}><Plus size={18} aria-hidden="true" />Add {category.toLowerCase()}</Link>
          </section>
        );
      })}
    </div>
  );
}

function Week({ goal }: { goal: number }) {
  const { data } = useWeeklyQuery();
  return (
    <section className="card">
      <h2>Last 7 days<Link className="more" to="/stats">See statistics</Link></h2>
      {data ? <CalorieBars days={data.perDay} goal={goal} table={false} /> : <div className="chart-wait" />}
    </section>
  );
}

function WeightCard() {
  const { data = [] } = useWeightsQuery();
  const ordered = [...data].sort((a, b) => a.measuredAt.localeCompare(b.measuredAt)).slice(-20);
  const latest = ordered[ordered.length - 1];
  return (
    <section className="card weight-card">
      <h2><Scale size={20} aria-hidden="true" />Weight<Link className="more" to="/weight">{latest ? 'Update' : 'Add'}</Link></h2>
      {latest ? <p className="big"><strong>{oneDecimal(latest.weightKg)}</strong> kg</p> : <p className="muted">Save your weight and follow the change here.</p>}
      <Sparkline values={ordered.map((w) => w.weightKg)} label="Recent weight" />
    </section>
  );
}

export default function Today() {
  const [params, setParams] = useSearchParams();
  const { data: profile } = useProfileQuery();
  const today = dayKey();
  const asked = params.get('date');
  const date = isDay(asked) && asked < today ? asked : today;
  const isToday = date === today;
  const day = useDayQuery(date, { refetchOnMountOrArgChange: 30, refetchOnFocus: true });
  const summary = useDaySummaryQuery(date, { refetchOnMountOrArgChange: 30 });
  const go = (to: string) => setParams(to >= today ? {} : { date: to });
  return (
    <>
      <PageHead title={isToday ? greeting(profile?.name) : longDay(date)} intro={isToday ? new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }) : 'A past day. You can still add or remove meals.'}>
        <DayStrip date={date} go={go} />
      </PageHead>
      <Loaded query={{ ...day, data: day.currentData }}>
        {(entries) => (
          <Loaded query={{ ...summary, data: summary.currentData }}>
            {(s) => {
              const ordered = [...entries].sort((a, b) => CATEGORIES.indexOf(a.meal.category) - CATEGORIES.indexOf(b.meal.category) || a.addedAt.localeCompare(b.addedAt));
              return (
                <div className="dash">
                  <div className={isToday ? 'dash-top' : ''}><Calories summary={s} entries={ordered} />{isToday && <Water />}</div>
                  <MealColumns entries={ordered} date={date} />
                  {isToday && <div className="dash-top"><Week goal={s.goal} /><WeightCard /></div>}
                </div>
              );
            }}
          </Loaded>
        )}
      </Loaded>
    </>
  );
}
