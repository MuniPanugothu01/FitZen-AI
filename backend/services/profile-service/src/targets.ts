import {
  TARGET_METHOD,
  type ActivityLevel,
  type FitnessGoal,
  type FitnessTargets,
  type Gender,
  type HealthCondition,
} from '@fitzen/contracts';

/**
 * Deterministic daily targets (no LLM). Version 1 uses Mifflin-St Jeor BMR,
 * an activity multiplier and a fixed goal adjustment, with safety floors.
 * Bump METHOD_VERSION whenever any constant below changes; stored targets
 * record the version and assumptions they were computed with.
 */
export const METHOD_VERSION = 2;

const GENDER_CONSTANT: Record<Gender, number> = { male: 5, female: -161, not_defined: -78 };

export const ACTIVITY_MULTIPLIER: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

const GOAL_ADJUSTMENT_KCAL: Record<FitnessGoal, number> = {
  lose_weight: -500,
  gain_weight: 300,
  build_muscle: 250,
  keep_fit: 0,
};

const PROTEIN_G_PER_KG: Record<FitnessGoal, number> = {
  lose_weight: 1.8,
  build_muscle: 2.0,
  gain_weight: 1.6,
  keep_fit: 1.4,
};

const CALORIE_FLOOR: Record<Gender, number> = { female: 1200, male: 1500, not_defined: 1350 };

/** v2 water: 35 ml/kg plus an activity allowance, clamped and rounded to 50 ml. */
const WATER_ML_PER_KG = 35;
const WATER_ACTIVITY_EXTRA_ML: Record<ActivityLevel, number> = {
  sedentary: 0,
  light: 250,
  moderate: 500,
  active: 750,
  very_active: 1000,
};
const WATER_MIN_ML = 1500;
const WATER_MAX_ML = 4000;
const PREGNANCY_WATER_EXTRA_ML = 300;
const FAT_SHARE = 0.25;
const MINOR_MAX_DEFICIT_SHARE = 0.1;

export type TargetInputs = {
  gender: Gender;
  ageYears: number;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  fitnessGoal: FitnessGoal;
  /** null when the user has not consented to share health data. */
  healthConditions: readonly HealthCondition[] | null;
  isMinor: boolean;
};

export function calculateTargets(input: TargetInputs, now: Date = new Date()): FitnessTargets {
  const assumptions: string[] = [
    'BMR from the Mifflin-St Jeor equation using current weight, height, age and gender.',
    `Activity multiplier ${ACTIVITY_MULTIPLIER[input.activityLevel]} from self-reported activity level "${input.activityLevel}".`,
  ];
  const restrictions: string[] = [];

  if (input.gender === 'not_defined') {
    assumptions.push('Gender not specified: BMR uses the midpoint of the male and female constants (-78).');
  }
  if (input.healthConditions === null) {
    assumptions.push('Health conditions were not shared, so targets do not account for medical conditions.');
  }

  const bmr = 10 * input.weightKg + 6.25 * input.heightCm - 5 * input.ageYears + GENDER_CONSTANT[input.gender];
  const multiplier = ACTIVITY_MULTIPLIER[input.activityLevel];
  const tdee = bmr * multiplier;

  let adjustment = GOAL_ADJUSTMENT_KCAL[input.fitnessGoal];
  const conditions = input.healthConditions ?? [];
  const maintenanceOnly = conditions.includes('pregnancy') || conditions.includes('eating_disorder_history');

  if (maintenanceOnly && adjustment !== 0) {
    adjustment = 0;
    if (conditions.includes('pregnancy')) restrictions.push('pregnancy_maintenance_only');
    if (conditions.includes('eating_disorder_history')) restrictions.push('eating_disorder_history_maintenance_only');
    assumptions.push('Goal adjustment removed because of a reported health condition; consult a clinician for targets.');
  } else if (input.isMinor && adjustment < 0) {
    const limit = -Math.round(tdee * MINOR_MAX_DEFICIT_SHARE);
    if (adjustment < limit) {
      adjustment = limit;
      restrictions.push('minor_deficit_limited');
      assumptions.push('Under 18: calorie deficit limited to 10% of estimated energy needs.');
    }
  }

  let calories = Math.round(tdee + adjustment);
  const floor = CALORIE_FLOOR[input.gender];
  const floorApplied = calories < floor;
  if (floorApplied) {
    calories = floor;
    restrictions.push('calorie_floor_applied');
    assumptions.push(`Calories raised to the minimum of ${floor} kcal/day.`);
  }

  const proteinG = Math.round(PROTEIN_G_PER_KG[input.fitnessGoal] * input.weightKg);
  const fatG = Math.round((calories * FAT_SHARE) / 9);
  const carbsG = Math.max(0, Math.round((calories - proteinG * 4 - fatG * 9) / 4));
  assumptions.push(
    `Protein ${PROTEIN_G_PER_KG[input.fitnessGoal]} g/kg of current weight; fat ${FAT_SHARE * 100}% of calories; carbohydrates fill the remainder.`,
  );

  let water = input.weightKg * WATER_ML_PER_KG + WATER_ACTIVITY_EXTRA_ML[input.activityLevel];
  if (conditions.includes('pregnancy')) water += PREGNANCY_WATER_EXTRA_ML;
  const waterMl = Math.round(Math.min(WATER_MAX_ML, Math.max(WATER_MIN_ML, water)) / 50) * 50;
  assumptions.push(
    `Water ${WATER_ML_PER_KG} ml/kg plus ${WATER_ACTIVITY_EXTRA_ML[input.activityLevel]} ml for activity, kept between ${WATER_MIN_ML} and ${WATER_MAX_ML} ml.`,
  );
  if (conditions.includes('heart_condition')) {
    restrictions.push('fluid_guidance_clinician');
    assumptions.push('Heart conditions can require a fluid limit; follow your clinician’s advice over this water target.');
  }

  return {
    method: TARGET_METHOD,
    methodVersion: METHOD_VERSION,
    calories,
    proteinG,
    carbsG,
    fatG,
    waterMl,
    bmrKcal: Math.round(bmr),
    tdeeKcal: Math.round(tdee),
    activityMultiplier: multiplier,
    goalAdjustmentKcal: adjustment,
    floorApplied,
    restrictions,
    assumptions,
    calculatedAt: now.toISOString(),
    inputs: {
      gender: input.gender,
      ageYears: input.ageYears,
      heightCm: input.heightCm,
      weightKg: input.weightKg,
      activityLevel: input.activityLevel,
      fitnessGoal: input.fitnessGoal,
      isMinor: input.isMinor,
      healthConditionsConsidered: input.healthConditions !== null,
    },
  };
}
