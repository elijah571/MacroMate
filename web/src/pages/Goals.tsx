import { Sparkles } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useApplyTargetsMutation, useGoalsQuery, useProfileQuery, useTargetsQuery, useUpdateGoalsMutation, useUpdateProfileMutation } from '../api/hooks';
import type { Goals as GoalsData, Profile, ProfileUpdate } from '../api/types';
import { num } from '../components/food';
import { Button, Field, FormError, Loaded, PageHead, Select, useAction } from '../components/ui';
import { fieldErrors } from '../lib/errors';
import { dayKey, whole } from '../lib/format';

function GoalForm({ goals }: { goals: GoalsData }) {
  const [save, { isLoading, error }] = useUpdateGoalsMutation();
  const [calories, setCalories] = useState(String(goals.dailyCalorieGoal));
  const [water, setWater] = useState(String(goals.waterGoalMl));
  const act = useAction();
  const fields = fieldErrors(error);
  return (
    <form className="card stack" onSubmit={(e: FormEvent) => { e.preventDefault(); void act(save({ dailyCalorieGoal: Math.round(num(calories)), waterGoalMl: Math.round(num(water)) }).unwrap(), 'Goals saved'); }}>
      <h2>Your daily goals</h2>
      <Field label="Calories each day" unit="kcal" type="number" min={500} max={10000} required value={calories} onChange={(e) => setCalories(e.target.value)} error={fields.dailyCalorieGoal} />
      <Field label="Water each day" unit="ml" type="number" min={250} max={10000} required value={water} onChange={(e) => setWater(e.target.value)} error={fields.waterGoalMl} />
      <Button type="submit" className="wide" busy={isLoading}>Save goals</Button>
    </form>
  );
}

function Suggestion({ ready }: { ready: boolean }) {
  const { data: targets } = useTargetsQuery(undefined, { skip: !ready });
  const [apply, { isLoading }] = useApplyTargetsMutation();
  const act = useAction();
  if (!ready || !targets) {
    return <section className="card suggestion"><h2><Sparkles size={20} aria-hidden="true" />A goal made for you</h2><p>Fill in the details below. Macro then works out how many calories fit your body, your activity and what you want.</p></section>;
  }
  return (
    <section className="card suggestion">
      <h2><Sparkles size={20} aria-hidden="true" />A goal made for you</h2>
      <p className="big"><strong>{whole(targets.calories)}</strong> kcal a day</p>
      <p>About {whole(targets.macros.proteinG)} g protein, {whole(targets.macros.carbsG)} g carbs and {whole(targets.macros.fatG)} g fat. This is an estimate from your details.</p>
      <Button variant="gold" busy={isLoading} onClick={() => void act(apply().unwrap(), 'Goal updated')}>Use this goal</Button>
    </section>
  );
}

const choose = ['', 'Choose one'] as const;
function DetailsForm({ profile }: { profile: Profile }) {
  const [save, { isLoading, error }] = useUpdateProfileMutation();
  const fields = fieldErrors(error);
  const act = useAction();
  const [f, setF] = useState({
    dateOfBirth: profile.dateOfBirth?.slice(0, 10) ?? '', gender: profile.gender ?? '', height: profile.measurements.height ? String(profile.measurements.height.cm) : '',
    weight: profile.measurements.weight ? String(profile.measurements.weight.kg) : '', activityLevel: profile.activityLevel ?? '', fitnessGoal: profile.fitnessGoal ?? '',
  });
  const put = (key: keyof typeof f) => (v: string) => setF({ ...f, [key]: v });
  function submit(event: FormEvent) {
    event.preventDefault();
    const body: ProfileUpdate = {
      ...(f.dateOfBirth && { dateOfBirth: f.dateOfBirth }), ...(f.gender && { gender: f.gender }), ...(f.height && { heightCm: num(f.height) }),
      ...(f.weight && { weightKg: num(f.weight) }), ...(f.activityLevel && { activityLevel: f.activityLevel }), ...(f.fitnessGoal && { fitnessGoal: f.fitnessGoal }),
    };
    void act(save(body).unwrap(), 'Details saved');
  }
  return (
    <form className="card stack" onSubmit={submit}>
      <h2>About you</h2>
      <div className="three">
        <Field label="Date of birth" type="date" max={dayKey()} value={f.dateOfBirth} onChange={(e) => put('dateOfBirth')(e.target.value)} error={fields.dateOfBirth} />
        <Select label="Gender" value={f.gender} onChange={put('gender')} options={[choose, ['female', 'Female'], ['male', 'Male'], ['non_binary', 'Non-binary'], ['prefer_not_to_say', 'Prefer not to say']]} />
        <Field label="Height" unit="cm" type="number" step="any" min={50} max={300} value={f.height} onChange={(e) => put('height')(e.target.value)} error={fields.heightCm} />
        <Field label="Weight" unit="kg" type="number" step="any" min={1} max={500} value={f.weight} onChange={(e) => put('weight')(e.target.value)} error={fields.weightKg} />
        <Select label="How active are you?" value={f.activityLevel} onChange={put('activityLevel')} options={[choose, ['sedentary', 'Mostly sitting'], ['light', 'Exercise 1 to 3 days a week'], ['moderate', 'Exercise 3 to 5 days a week'], ['active', 'Exercise 6 to 7 days a week'], ['very_active', 'Hard exercise or physical work']]} />
        <Select label="What do you want?" value={f.fitnessGoal} onChange={put('fitnessGoal')} options={[choose, ['lose', 'Lose weight'], ['maintain', 'Keep my weight'], ['gain', 'Gain weight']]} />
      </div>
      <FormError error={error} />
      <Button type="submit" busy={isLoading}>Save details</Button>
    </form>
  );
}

export default function Goals() {
  const goals = useGoalsQuery();
  const profile = useProfileQuery();
  return (
    <>
      <PageHead title="Goals" intro="Set your own numbers, or let Macro suggest them." />
      <div className="dash">
        <div className="halves">
          <Loaded query={goals}>{(g) => <GoalForm key={`${g.dailyCalorieGoal}-${g.waterGoalMl}`} goals={g} />}</Loaded>
          <Suggestion ready={profile.data?.completion.complete ?? false} />
        </div>
        <Loaded query={profile}>{(p) => <DetailsForm profile={p} />}</Loaded>
      </div>
    </>
  );
}
