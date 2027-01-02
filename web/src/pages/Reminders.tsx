import { useState } from 'react';
import { useRemindersQuery, useUpdateRemindersMutation } from '../api/hooks';
import type { ReminderSettings } from '../api/types';
import { Loaded, PageHead, useAction } from '../components/ui';

type TimeKey = 'breakfastTime' | 'lunchTime' | 'dinnerTime' | 'waterTime' | 'weightTime';
type SwitchKey = 'mealReminders' | 'waterReminders' | 'weightReminders';
const GROUPS: { key: SwitchKey; label: string; times: [TimeKey, string][] }[] = [
  { key: 'mealReminders', label: 'Remind me to log meals', times: [['breakfastTime', 'Breakfast'], ['lunchTime', 'Lunch'], ['dinnerTime', 'Dinner']] },
  { key: 'waterReminders', label: 'Remind me to drink water', times: [['waterTime', 'Time']] },
  { key: 'weightReminders', label: 'Remind me to weigh myself', times: [['weightTime', 'Time']] },
];

function TimeField({ label, value, disabled, onSave }: { label: string; value: string; disabled: boolean; onSave: (v: string) => void }) {
  const [draft, setDraft] = useState(value);
  return <label className="time"><span>{label}</span><input type="time" value={draft} disabled={disabled} onChange={(e) => setDraft(e.target.value)} onBlur={() => { if (!draft) setDraft(value); else if (draft !== value) onSave(draft); }} /></label>;
}

export default function Reminders() {
  const settings = useRemindersQuery();
  const [update] = useUpdateRemindersMutation();
  const act = useAction();
  const save = (change: Partial<ReminderSettings>) => void act(update(change).unwrap(), 'Reminders saved');
  return (
    <>
      <PageHead title="Reminders" />
      <p className="muted">Reminders arrive on your phone, in the Macro app. Set them here or there.</p>
      <Loaded query={settings}>
        {(s) => <>{GROUPS.map((g) => (
          <section key={g.key} className="reminder">
            <label className="check"><input type="checkbox" checked={s[g.key]} onChange={(e) => save({ [g.key]: e.target.checked })} />{g.label}</label>
            <div className="row">{g.times.map(([key, label]) => <TimeField key={`${key}-${s[key]}`} label={label} value={s[key]} disabled={!s[g.key]} onSave={(v) => save({ [key]: v })} />)}</div>
          </section>
        ))}</>}
      </Loaded>
    </>
  );
}
