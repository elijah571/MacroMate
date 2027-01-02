import { CalendarCheck, ChartColumn, Flame, Gauge, Sigma } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useGoalsQuery, useMonthlyQuery, useWeeklyQuery } from '../api/hooks';
import type { Macros } from '../api/types';
import { CalorieBars } from '../components/charts';
import { MacroSplit } from '../components/food';
import { Empty, Loaded, PageHead, Stat } from '../components/ui';
import { shortDay, whole } from '../lib/format';

export default function Stats() {
  const [range, setRange] = useState<'week' | 'month'>('week');
  const week = useWeeklyQuery(undefined, { skip: range !== 'week' });
  const month = useMonthlyQuery(undefined, { skip: range !== 'month' });
  const goal = useGoalsQuery().data?.dailyCalorieGoal ?? 2000;
  return (
    <>
      <PageHead title="Statistics" intro="How your days compare with your goal.">
        <div className="segment" role="group" aria-label="Time range">
          <button type="button" aria-pressed={range === 'week'} onClick={() => setRange('week')}>7 days</button>
          <button type="button" aria-pressed={range === 'month'} onClick={() => setRange('month')}>30 days</button>
        </div>
      </PageHead>
      <Loaded query={range === 'week' ? week : month}>
        {(s) => {
          const logged = s.perDay.filter((d) => d.calories > 0);
          if (!logged.length) return <Empty icon={ChartColumn} action={<Link className="btn btn-primary" to="/meals">Choose a meal</Link>}>Log meals for a few days and your pattern shows up here.</Empty>;
          const highest = logged.reduce((a, b) => (b.calories > a.calories ? b : a));
          const mean = (key: keyof Macros) => logged.reduce((sum, d) => sum + d[key], 0) / logged.length;
          return (
            <div className="dash">
              <dl className="stats">
                <Stat icon={Gauge} label="Daily average" value={whole(s.averageCalories)} unit="kcal" note="On days you logged" />
                <Stat icon={CalendarCheck} label="Days on target" value={`${s.daysOnTarget} of ${logged.length}`} />
                <Stat icon={Flame} label="Highest day" value={whole(highest.calories)} unit="kcal" note={shortDay(highest.date)} />
                <Stat icon={Sigma} label="Total" value={whole(s.totalCalories)} unit="kcal" />
              </dl>
              <div className="dash-top">
                <section className="card"><h2>Calories each day</h2><CalorieBars days={s.perDay} goal={goal} /></section>
                <section className="card"><h2>Where the calories come from</h2><p className="muted">An average day.</p><MacroSplit macros={{ calories: mean('calories'), protein: mean('protein'), carbs: mean('carbs'), fat: mean('fat') }} /></section>
              </div>
            </div>
          );
        }}
      </Loaded>
    </>
  );
}
