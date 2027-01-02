import { useState } from 'react';
import { useGoalsQuery, useMonthlyQuery, useWeeklyQuery } from '../api/hooks';
import { CalorieBars } from '../components/charts';
import { Button, Empty, Loaded, PageHead } from '../components/ui';
import { whole } from '../lib/format';

export default function Stats() {
  const [range, setRange] = useState<'week' | 'month'>('week');
  const week = useWeeklyQuery(undefined, { skip: range !== 'week' });
  const month = useMonthlyQuery(undefined, { skip: range !== 'month' });
  const goal = useGoalsQuery().data?.dailyCalorieGoal ?? 2000;
  return (
    <>
      <PageHead title="Statistics">
        <div className="switcher" role="group" aria-label="Time range">
          <Button variant="quiet" aria-pressed={range === 'week'} onClick={() => setRange('week')}>7 days</Button>
          <Button variant="quiet" aria-pressed={range === 'month'} onClick={() => setRange('month')}>30 days</Button>
        </div>
      </PageHead>
      <Loaded query={range === 'week' ? week : month}>
        {(s) => s.totalCalories === 0 ? <Empty>Log meals for a few days and your pattern shows up here.</Empty> : (
          <>
            <dl className="macros">
              <div><dt>Average on days you logged</dt><dd>{whole(s.averageCalories)} kcal</dd></div>
              <div><dt>Days on target</dt><dd>{s.daysOnTarget} of {s.perDay.filter((d) => d.calories > 0).length}</dd></div>
              <div><dt>Total</dt><dd>{whole(s.totalCalories)} kcal</dd></div>
            </dl>
            <h2>Calories each day</h2>
            <CalorieBars days={s.perDay} goal={goal} />
          </>
        )}
      </Loaded>
    </>
  );
}
