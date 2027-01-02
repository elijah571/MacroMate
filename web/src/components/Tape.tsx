import type { Category } from '../api/types';
import { whole } from '../lib/format';

export interface TapeItem { id: string; name: string; calories: number; category: Category }

/**
 * The day as one tape. Each meal takes its share of the calorie goal, so the
 * empty part is what is left to eat.
 */
export function Tape({ items, goal, size = 'large' }: { items: TapeItem[]; goal: number; size?: 'large' | 'small' }) {
  const total = items.reduce((sum, i) => sum + i.calories, 0);
  const scale = Math.max(goal, total, 1);
  const label = items.length
    ? `${whole(total)} of ${whole(goal)} kcal: ${items.map((i) => `${i.name} ${whole(i.calories)}`).join(', ')}`
    : `Nothing logged yet. Goal ${whole(goal)} kcal`;
  return (
    <div className={`tape tape-${size}`} role="img" aria-label={label}>
      <div className="tape-track">
        {items.map((i) => {
          const share = (i.calories / scale) * 100;
          return (
            <div key={i.id} className={`tape-part cat-${i.category}`} style={{ width: `${share}%` }} title={`${i.name}: ${whole(i.calories)} kcal`}>
              {size === 'large' && share > 13 && <span>{i.name}</span>}
            </div>
          );
        })}
        {total > goal && <div className="tape-goal" style={{ left: `${(goal / scale) * 100}%` }}><span>Goal</span></div>}
      </div>
    </div>
  );
}
