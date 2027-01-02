import { Droplets, Scale, UtensilsCrossed, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { useRemindersQuery, useUpdateRemindersMutation } from '../api/hooks';
import type { ReminderSettings } from '../api/types';
import { Loaded, PageHead, Switch, useAction } from '../components/ui';

type TimeKey = 'breakfastTime' | 'lunchTime' | 'dinnerTime' | 'waterTime' | 'weightTime';
type SwitchKey = 'mealReminders' | 'waterReminders' | 'weightReminders';
const GROUPS: { key: SwitchKey; label: string; hint: string; icon: LucideIcon; times: [TimeKey, string][] }[] = [
  { key: 'mealReminders', label: 'Meals', hint: 'Log what you eat', icon: UtensilsCrossed, times: [['breakfastTime', 'Breakfast'], ['lunchTime', 'Lunch'], ['dinnerTime', 'Dinner']] },
  { key: 'waterReminders', label: 'Water', hint: 'Drink enough today', icon: Droplets, times: [['waterTime', 'Time']] },
  { key: 'weightReminders', label: 'Weight', hint: 'Step on the scale', icon: Scale, times: [['weightTime', 'Time']] },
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
      <PageHead title="Reminders" intro="Reminders arrive on your phone, in the Macro app. Set them here or there." />
      <Loaded query={settings}>
        {(s) => (
          <div className="thirds">{GROUPS.map(({ key, label, hint, icon: Icon, times }) => (
            <section key={key} className="card stack">
              <span className="badge"><Icon size={24} aria-hidden="true" /></span>
              <Switch label={label} hint={hint} checked={s[key]} onChange={(on) => save({ [key]: on })} />
              <div className="times">{times.map(([time, name]) => <TimeField key={`${time}-${s[time]}`} label={name} value={s[time]} disabled={!s[key]} onSave={(v) => save({ [time]: v })} />)}</div>
            </section>
          ))}</div>
        )}
      </Loaded>
    </>
  );
}
