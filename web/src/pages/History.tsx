import { ChevronLeft, ChevronRight, History as HistoryIcon } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useGoalsQuery, useHistoryQuery } from '../api/hooks';
import { CATEGORIES, type DiaryEntry } from '../api/types';
import { Thumb } from '../components/food';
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
      <PageHead title="History" intro="Open a day to see it, or to add something you forgot." />
      <Loaded query={{ ...history, data: history.currentData }}>
        {({ items, total, pageSize }) => items.length === 0
          ? <Empty icon={HistoryIcon} action={<Link className="btn btn-primary" to="/meals">Choose a meal</Link>}>Meals you log show up here, day by day.</Empty>
          : (
            <>
              <ul className="cards cards-wide">
                {byDay(items).map(([day, entries]) => {
                  const sorted = [...entries].sort((a, b) => CATEGORIES.indexOf(a.meal.category) - CATEGORIES.indexOf(b.meal.category));
                  const kcal = entries.reduce((s, e) => s + e.meal.calories, 0);
                  return (
                    <li key={day} className="card day-card">
                      <h2><Link to={`/?date=${day}`}>{longDay(day)}</Link><span className="num">{whole(kcal)} kcal</span></h2>
                      <Tape size="small" goal={goal} items={sorted.map((e) => ({ id: e.entryId, name: e.meal.name, calories: e.meal.calories, category: e.meal.category }))} />
                      <ul>{sorted.slice(0, 4).map((e) => <li key={e.entryId}><Thumb src={e.meal.image} category={e.meal.category} width={100} /><span>{e.meal.name}</span><span className="num">{whole(e.meal.calories)}</span></li>)}</ul>
                      {sorted.length > 4 && <p className="muted">And {sorted.length - 4} more</p>}
                    </li>
                  );
                })}
              </ul>
              {total > pageSize && (
                <div className="row pager">
                  <Button variant="quiet" icon={ChevronLeft} disabled={page === 1} onClick={() => setPage(page - 1)}>Newer</Button>
                  <span className="muted">Page {page} of {Math.ceil(total / pageSize)}</span>
                  <Button variant="quiet" icon={ChevronRight} disabled={page * pageSize >= total} onClick={() => setPage(page + 1)}>Older</Button>
                </div>
              )}
            </>
          )}
      </Loaded>
    </>
  );
}
