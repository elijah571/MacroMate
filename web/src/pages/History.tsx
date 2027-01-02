import { useState } from 'react';
import { Link } from 'react-router';
import { useGoalsQuery, useHistoryQuery } from '../api/hooks';
import { CATEGORIES, type DiaryEntry } from '../api/types';
import { Tape } from '../components/Tape';
import { Button, Empty, Loaded, PageHead } from '../components/ui';
import { dayKey, longDay, whole } from '../lib/format';

function byDay(entries: DiaryEntry[]): [string, DiaryEntry[]][] {
  const days = new Map<string, DiaryEntry[]>();
  for (const entry of entries) {
    const day = entry.localDate ?? dayKey(new Date(entry.addedAt));
    days.set(day, [...(days.get(day) ?? []), entry]);
  }
  return [...days];
}

export default function History() {
  const [page, setPage] = useState(1);
  const history = useHistoryQuery(page);
  const goal = useGoalsQuery().data?.dailyCalorieGoal ?? 2000;
  return (
    <>
      <PageHead title="History" />
      <Loaded query={{ ...history, data: history.currentData }}>
        {({ items, total, pageSize }) => items.length === 0
          ? <Empty action={<Link className="btn btn-primary" to="/meals">Choose a meal</Link>}>Meals you log show up here, day by day.</Empty>
          : (
            <>
              <ul className="history">
                {byDay(items).map(([day, entries]) => {
                  const sorted = [...entries].sort((a, b) => CATEGORIES.indexOf(a.meal.category) - CATEGORIES.indexOf(b.meal.category));
                  return (
                    <li key={day}>
                      <Link to={`/?date=${day}`}>{longDay(day)}</Link>
                      <span className="num">{whole(entries.reduce((s, e) => s + e.meal.calories, 0))} kcal</span>
                      <Tape size="small" goal={goal} items={sorted.map((e) => ({ id: e.entryId, name: e.meal.name, calories: e.meal.calories, category: e.meal.category }))} />
                      <span className="muted">{sorted.map((e) => e.meal.name).join(', ')}</span>
                    </li>
                  );
                })}
              </ul>
              {total > pageSize && (
                <div className="row between pager">
                  <Button variant="quiet" disabled={page === 1} onClick={() => setPage(page - 1)}>Newer</Button>
                  <span className="muted">Page {page} of {Math.ceil(total / pageSize)}</span>
                  <Button variant="quiet" disabled={page * pageSize >= total} onClick={() => setPage(page + 1)}>Older</Button>
                </div>
              )}
            </>
          )}
      </Loaded>
    </>
  );
}
