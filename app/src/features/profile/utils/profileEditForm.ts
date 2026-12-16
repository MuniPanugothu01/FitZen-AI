import {
  ProfileUpdateSchema,
  goalTargetViolation,
  type ActivityLevel,
  type Diet,
  type ExperienceLevel,
  type FitnessGoal,
  type Profile,
  type ProfileUpdate,
  type SessionDuration,
  type WorkoutFrequency,
  type WorkoutLocation,
} from '@fitzen/contracts';
import { kgToLb, lbToKg } from './profileFormat';

export type ProfileEditForm = {
  displayName: string;
  /** cm (metric) or total inches (imperial). */
  height: string;
  /** kg (metric) or lb (imperial). */
  weight: string;
  targetWeight: string;
  fitnessGoal: FitnessGoal;
  activityLevel: ActivityLevel;
  experienceLevel: ExperienceLevel;
  workoutLocation: WorkoutLocation;
  workoutFrequency: WorkoutFrequency;
  sessionDurationMin: SessionDuration;
  diet: Diet;
};

export type FormField = keyof ProfileEditForm;
export type FormErrors = Partial<Record<FormField, string>>;

const CM_PER_IN = 2.54;
const round1 = (n: number) => Math.round(n * 10) / 10;

export function heightUnit(units: Profile['unitSystem']) {
  return units === 'imperial' ? 'in' : 'cm';
}
export function weightUnit(units: Profile['unitSystem']) {
  return units === 'imperial' ? 'lb' : 'kg';
}

export function toEditForm(profile: Profile): ProfileEditForm {
  const imperial = profile.unitSystem === 'imperial';
  const w = (kg: number) => String(imperial ? Math.round(kgToLb(kg)) : round1(kg));
  return {
    displayName: profile.displayName,
    height: String(imperial ? Math.round(profile.heightCm / CM_PER_IN) : Math.round(profile.heightCm)),
    weight: w(profile.weightKg),
    targetWeight: w(profile.targetWeightKg),
    fitnessGoal: profile.fitnessGoal,
    activityLevel: profile.activityLevel,
    experienceLevel: profile.experienceLevel,
    workoutLocation: profile.workoutLocation,
    workoutFrequency: profile.workoutFrequency,
    sessionDurationMin: profile.sessionDurationMin,
    diet: profile.diet,
  };
}

/** Server error paths -> form fields, so validation messages land next to the right input. */
const SERVER_PATH_TO_FIELD: Record<string, FormField> = {
  displayName: 'displayName',
  heightCm: 'height',
  weightKg: 'weight',
  targetWeightKg: 'targetWeight',
  fitnessGoal: 'fitnessGoal',
  activityLevel: 'activityLevel',
  experienceLevel: 'experienceLevel',
  workoutLocation: 'workoutLocation',
  workoutFrequency: 'workoutFrequency',
  sessionDurationMin: 'sessionDurationMin',
  diet: 'diet',
};

export function mapServerErrors(details: { path: string; message: string }[]): { fields: FormErrors; other: string | null } {
  const fields: FormErrors = {};
  let other: string | null = null;
  for (const d of details) {
    const field = SERVER_PATH_TO_FIELD[d.path];
    if (field && !fields[field]) fields[field] = d.message;
    else if (!field && !other) other = d.message;
  }
  return { fields, other };
}

const parseNumber = (text: string) => {
  const trimmed = text.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return null;
  return Number(trimmed);
};

export type BuildResult =
  | { ok: true; update: ProfileUpdate | null }
  | { ok: false; errors: FormErrors };

/**
 * Builds a PATCH body with only the fields the user changed. Client checks
 * mirror the contract for quick feedback; the server re-validates everything.
 */
export function buildProfileUpdate(form: ProfileEditForm, profile: Profile): BuildResult {
  const initial = toEditForm(profile);
  const imperial = profile.unitSystem === 'imperial';
  const errors: FormErrors = {};
  const update: Record<string, unknown> = {};

  const name = form.displayName.trim();
  if (name !== initial.displayName) {
    if (name.length < 1 || name.length > 60) errors.displayName = 'Enter a name between 1 and 60 characters.';
    else update.displayName = name;
  }

  const numeric = (field: 'height' | 'weight' | 'targetWeight', key: 'heightCm' | 'weightKg' | 'targetWeightKg') => {
    if (form[field].trim() === initial[field]) return;
    const value = parseNumber(form[field]);
    if (value === null) {
      errors[field] = 'Enter a number.';
      return;
    }
    update[key] = key === 'heightCm' ? round1(imperial ? value * CM_PER_IN : value) : round1(imperial ? lbToKg(value) : value);
  };
  numeric('height', 'heightCm');
  numeric('weight', 'weightKg');
  numeric('targetWeight', 'targetWeightKg');

  for (const key of [
    'fitnessGoal',
    'activityLevel',
    'experienceLevel',
    'workoutLocation',
    'workoutFrequency',
    'sessionDurationMin',
    'diet',
  ] as const) {
    if (form[key] !== initial[key]) update[key] = form[key];
  }

  if (Object.keys(errors).length) return { ok: false, errors };
  if (Object.keys(update).length === 0) return { ok: true, update: null };

  const parsed = ProfileUpdateSchema.safeParse(update);
  if (!parsed.success) {
    const mapped = mapServerErrors(
      parsed.error.issues.map((i) => ({ path: String(i.path[0] ?? ''), message: rangeMessage(String(i.path[0] ?? ''), imperial) ?? i.message })),
    );
    return { ok: false, errors: mapped.fields };
  }

  const goal = parsed.data.fitnessGoal ?? profile.fitnessGoal;
  const weightKg = parsed.data.weightKg ?? profile.weightKg;
  const targetKg = parsed.data.targetWeightKg ?? profile.targetWeightKg;
  const goalMessage = goalTargetViolation(goal, weightKg, targetKg);
  if (goalMessage) return { ok: false, errors: { targetWeight: goalMessage } };

  return { ok: true, update: parsed.data };
}

function rangeMessage(path: string, imperial: boolean): string | null {
  if (path === 'heightCm') return imperial ? 'Height must be between 40 and 98 in.' : 'Height must be between 100 and 250 cm.';
  if (path === 'weightKg' || path === 'targetWeightKg') {
    return imperial ? 'Weight must be between 67 and 661 lb.' : 'Weight must be between 30 and 300 kg.';
  }
  return null;
}
