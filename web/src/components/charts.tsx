import { useState } from 'react';
import { oneDecimal, shortDay, whole } from '../lib/format';

const W = 720; const H = 240; const PAD = { top: 16, right: 12, bottom: 28, left: 44 };
const innerW = W - PAD.left - PAD.right; const innerH = H - PAD.top - PAD.bottom;

function niceMax(value: number): number {
  const step = 10 ** Math.floor(Math.log10(Math.max(value, 1)));
  return Math.ceil(value / (step / 2)) * (step / 2);
}

/** Calories per day, with the goal as a line. */
export function CalorieBars({ days, goal, table = true }: { days: { date: string; calories: number }[]; goal: number; table?: boolean }) {
  const [active, setActive] = useState<number | null>(null);
  const max = niceMax(Math.max(goal, ...days.map((d) => d.calories)) * 1.05);
  const slot = innerW / days.length;
  const bar = Math.min(28, slot - 2);
  const y = (v: number) => PAD.top + innerH - (v / max) * innerH;
  const every = Math.ceil(days.length / 8);
  const shown = active === null ? null : days[active];
  return (
    <figure className="chart">
      <div className="chart-plot">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Calories for the last ${days.length} days, goal ${whole(goal)}`}>
          {[0, 0.5, 1].map((t) => <g key={t}><line className="grid" x1={PAD.left} x2={W - PAD.right} y1={y(max * t)} y2={y(max * t)} /><text className="tick" x={PAD.left - 8} y={y(max * t) + 4} textAnchor="end">{whole(max * t)}</text></g>)}
          {days.map((d, i) => {
            const x = PAD.left + slot * i + (slot - bar) / 2; const top = y(d.calories); const h = PAD.top + innerH - top; const r = Math.min(4, h);
            return (
              <g key={d.date} onPointerEnter={() => setActive(i)} onPointerLeave={() => setActive(null)}>
                <rect x={PAD.left + slot * i} y={PAD.top} width={slot} height={innerH} fill="transparent" />
                {h > 0 && <path className={active === i ? 'bar bar-on' : 'bar'} d={`M${x},${top + h}V${top + r}Q${x},${top} ${x + r},${top}H${x + bar - r}Q${x + bar},${top} ${x + bar},${top + r}V${top + h}Z`} />}
                {i % every === 0 && <text className="tick" x={x + bar / 2} y={H - 8} textAnchor="middle">{shortDay(d.date)}</text>}
              </g>
            );
          })}
          <line className="goal-line" x1={PAD.left} x2={W - PAD.right} y1={y(goal)} y2={y(goal)} />
          <text className="goal-text" x={W - PAD.right} y={y(goal) - 6} textAnchor="end">Goal {whole(goal)}</text>
        </svg>
        {shown && active !== null && <div className="tip" style={{ left: `${((PAD.left + slot * (active + 0.5)) / W) * 100}%` }}><strong>{whole(shown.calories)} kcal</strong> {shortDay(shown.date)}</div>}
      </div>
      {table && <details><summary>Show as a table</summary>
        <table><thead><tr><th>Day</th><th>Calories</th></tr></thead><tbody>{days.map((d) => <tr key={d.date}><td>{shortDay(d.date)}</td><td>{whole(d.calories)}</td></tr>)}</tbody></table>
      </details>}
    </figure>
  );
}

/** Weight over time. Needs at least two points. The list below it is the table view. */
export function WeightLine({ points }: { points: { at: string; kg: number }[] }) {
  const [active, setActive] = useState<number | null>(null);
  const times = points.map((p) => new Date(p.at).getTime());
  const kgs = points.map((p) => p.kg);
  const lo = Math.floor(Math.min(...kgs) - 1); const hi = Math.ceil(Math.max(...kgs) + 1);
  const first = times[0]!; const span = Math.max(times[times.length - 1]! - first, 1);
  const x = (i: number) => PAD.left + ((times[i]! - first) / span) * innerW;
  const y = (kg: number) => PAD.top + innerH - ((kg - lo) / (hi - lo)) * innerH;
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.kg)}`).join('');
  const shown = active === null ? null : points[active];
  function track(event: React.PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const at = ((event.clientX - box.left) / box.width) * W;
    let best = 0;
    points.forEach((_, i) => { if (Math.abs(x(i) - at) < Math.abs(x(best) - at)) best = i; });
    setActive(best);
  }
  return (
    <figure className="chart">
      <div className="chart-plot">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Weight from ${oneDecimal(kgs[0]!)} to ${oneDecimal(kgs[kgs.length - 1]!)} kg`} onPointerMove={track} onPointerLeave={() => setActive(null)}>
          {[lo, (lo + hi) / 2, hi].map((v) => <g key={v}><line className="grid" x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} /><text className="tick" x={PAD.left - 8} y={y(v) + 4} textAnchor="end">{oneDecimal(v)}</text></g>)}
          <text className="tick" x={PAD.left} y={H - 8}>{shortDay(points[0]!.at.slice(0, 10))}</text>
          <text className="tick" x={W - PAD.right} y={H - 8} textAnchor="end">{shortDay(points[points.length - 1]!.at.slice(0, 10))}</text>
          {active !== null && <line className="crosshair" x1={x(active)} x2={x(active)} y1={PAD.top} y2={PAD.top + innerH} />}
          <path className="line" d={path} />
          <circle className="dot" cx={x(active ?? points.length - 1)} cy={y(points[active ?? points.length - 1]!.kg)} r="5" />
        </svg>
        {shown && active !== null && <div className="tip" style={{ left: `${(x(active) / W) * 100}%` }}><strong>{oneDecimal(shown.kg)} kg</strong> {shortDay(shown.at.slice(0, 10))}</div>}
      </div>
    </figure>
  );
}

/** A small line with no axes, for showing direction only. */
export function Sparkline({ values, label }: { values: number[]; label: string }) {
  if (values.length < 2) return null;
  const lo = Math.min(...values); const span = Math.max(...values) - lo || 1;
  const at = values.map((v, i) => [4 + (i / (values.length - 1)) * 232, 8 + (1 - (v - lo) / span) * 48] as const);
  const end = at[at.length - 1]!;
  return (
    <svg className="spark" viewBox="0 0 240 64" role="img" aria-label={label}>
      <path d={`M${at.map((p) => p.join(',')).join('L')}L${end[0]},64L4,64Z`} className="spark-fill" />
      <path d={`M${at.map((p) => p.join(',')).join('L')}`} className="line" />
      <circle className="dot" cx={end[0]} cy={end[1]} r="5" />
    </svg>
  );
}
