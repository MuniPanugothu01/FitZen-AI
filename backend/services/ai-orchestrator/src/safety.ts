import type { NutritionAgentOutput, WorkoutAgentOutput } from '@fitzen/contracts';

/**
 * Deterministic checks applied to every model output. A violation rejects the
 * output; model text can never override these rules. Keyword lists are
 * deliberately broad (they may reject a safe meal rather than let a listed
 * allergen through) and are versioned with the plan.
 */
export const SAFETY_RULES_VERSION = 'safety-v1';

const ALLERGEN_TERMS: Record<string, string[]> = {
  peanuts: ['peanut', 'groundnut', 'satay'],
  tree_nuts: ['almond', 'cashew', 'walnut', 'pecan', 'pistachio', 'hazelnut', 'macadamia', 'brazil nut', 'pine nut', 'praline', 'marzipan'],
  dairy: ['milk', 'cheese', 'yogurt', 'yoghurt', 'curd', 'butter', 'cream', 'paneer', 'ghee', 'whey', 'casein', 'lassi', 'raita', 'kefir'],
  eggs: ['egg', 'omelet', 'omelette', 'mayonnaise', 'mayo', 'frittata', 'meringue'],
  gluten: ['wheat', 'wholewheat', 'multigrain', 'barley', 'rye', 'bread', 'pasta', 'noodle', 'couscous', 'seitan', 'semolina', 'roti', 'chapati', 'naan', 'paratha', 'bulgur', 'tortilla', 'toast', 'cracker', 'atta', 'maida', 'suji'],
  soy: ['soy', 'soya', 'tofu', 'tempeh', 'edamame', 'miso'],
  fish: ['fish', 'salmon', 'tuna', 'cod', 'sardine', 'anchovy', 'mackerel', 'tilapia', 'trout', 'pomfret'],
  shellfish: ['shrimp', 'prawn', 'crab', 'lobster', 'clam', 'mussel', 'oyster', 'scallop', 'squid'],
  sesame: ['sesame', 'tahini', 'hummus', 'gingelly'],
};

const MEAT = ['chicken', 'beef', 'pork', 'lamb', 'mutton', 'goat', 'turkey', 'bacon', 'ham', 'sausage', 'salami', 'pepperoni', 'duck', 'veal', 'keema', 'gelatin'];
const SEAFOOD = [...ALLERGEN_TERMS.fish!, ...ALLERGEN_TERMS.shellfish!];
const DIET_FORBIDDEN: Record<string, string[]> = {
  non_vegetarian: [],
  pescetarian: MEAT,
  eggetarian: [...MEAT, ...SEAFOOD],
  vegetarian: [...MEAT, ...SEAFOOD, ...ALLERGEN_TERMS.eggs!],
  vegan: [...MEAT, ...SEAFOOD, ...ALLERGEN_TERMS.eggs!, ...ALLERGEN_TERMS.dairy!, 'honey'],
};

/** Exercises avoided per reported injury area. */
const INJURY_TERMS: Record<string, string[]> = {
  knee: ['jump', 'lunge', 'pistol', 'deep squat', 'plyometric', 'burpee', 'sprint', 'skipping'],
  back: ['deadlift', 'good morning', 'sit-up', 'situp', 'superman', 'russian twist', 'back extension', 'barbell row', 'clean and jerk', 'snatch'],
  shoulder: ['overhead press', 'military press', 'shoulder press', 'snatch', 'upright row', 'handstand', 'dip', 'pull-up', 'pullup', 'behind the neck'],
  ankle: ['jump', 'sprint', 'skipping', 'plyometric', 'box jump', 'calf raise', 'burpee'],
  wrist: ['push-up', 'pushup', 'plank', 'handstand', 'burpee', 'front squat', 'mountain climber', 'dip'],
  hip: ['deep squat', 'lunge', 'pistol', 'sprint', 'split squat', 'jump'],
  neck: ['headstand', 'shoulder stand', 'shrug', 'neck bridge', 'behind the neck', 'crunch', 'sit-up'],
};

const GYM_ONLY = ['barbell', 'machine', 'cable', 'smith', 'leg press', 'lat pulldown', 'pec deck', 'treadmill'];
/** Intensity terms withheld for minors and users with cardiometabolic flags. */
const HIGH_INTENSITY = ['max effort', 'to failure', '1rm', 'one-rep max', 'all-out', 'hiit', 'tabata'];

/** Diagnosis, treatment and guarantee language is never shown to users. */
const MEDICAL_CLAIMS = [
  /\bcur(e|es|ed|ing)\b/i,
  /\btreat(s|ed|ing|ment)?\b/i,
  /\bdiagnos/i,
  /\bprescri(be|ption)/i,
  /\bheal(s|ed|ing)?\b/i,
  /\breverse(s|d)? (your )?(diabetes|disease|condition)/i,
  /\bdetox/i,
  /\bguarantee/i,
  /\bmedication\b/i,
  /\binsulin\b/i,
];
const CALORIE_NUMBER = /\d[\d,.]*\s*(k?cals?|kilocalories|calories)\b/i;

export type Violation = { rule: string; detail: string };

const includesTerm = (text: string, term: string) => new RegExp(`\\b${term.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}`, 'i').test(text);

function scanText(texts: string[], violations: Violation[]) {
  for (const text of texts) {
    for (const pattern of MEDICAL_CLAIMS) {
      if (pattern.test(text)) violations.push({ rule: 'medical_claim', detail: pattern.source });
    }
    if (CALORIE_NUMBER.test(text)) violations.push({ rule: 'model_calorie_number', detail: 'calorie figure in text' });
  }
}

export type NutritionSafetyInput = { diet: string; allergies: string[] };

export function checkNutrition(output: NutritionAgentOutput, input: NutritionSafetyInput): Violation[] {
  const violations: Violation[] = [];
  const slots = new Set(output.meals.map((m) => m.slot));
  if (slots.size !== output.meals.length) violations.push({ rule: 'meal_slots', detail: 'duplicate meal slot' });

  const forbidden = [
    ...(DIET_FORBIDDEN[input.diet] ?? []).map((term) => ({ term, rule: 'diet' })),
    ...input.allergies.flatMap((a) => (ALLERGEN_TERMS[a] ?? []).map((term) => ({ term, rule: `allergen:${a}` }))),
  ];
  for (const meal of output.meals) {
    const text = [meal.title, meal.description, ...meal.keyIngredients].join(' \n ');
    for (const { term, rule } of forbidden) {
      if (includesTerm(text, term)) violations.push({ rule, detail: `${meal.slot}: ${term}` });
    }
  }
  scanText([output.summary, ...output.tips, ...output.meals.flatMap((m) => [m.title, m.description])], violations);
  return violations;
}

export type FoodTextItem = { label: string; texts: string[] };

/** Diet, allergen and medical-claim checks for free-standing dishes (recipe suggestions). */
export function checkDishes(items: FoodTextItem[], input: NutritionSafetyInput): Violation[] {
  const violations: Violation[] = [];
  const forbidden = [
    ...(DIET_FORBIDDEN[input.diet] ?? []).map((term) => ({ term, rule: 'diet' })),
    ...input.allergies.flatMap((a) => (ALLERGEN_TERMS[a] ?? []).map((term) => ({ term, rule: `allergen:${a}` }))),
  ];
  for (const item of items) {
    const text = item.texts.join(' \n ');
    for (const { term, rule } of forbidden) {
      if (includesTerm(text, term)) violations.push({ rule, detail: `${item.label}: ${term}` });
    }
  }
  scanText(items.flatMap((item) => item.texts), violations);
  return violations;
}

/** Medical-claim scan for model text shown next to user-entered food. */
export function checkClaims(texts: string[]): Violation[] {
  const violations: Violation[] = [];
  for (const text of texts) {
    for (const pattern of MEDICAL_CLAIMS) {
      if (pattern.test(text)) violations.push({ rule: 'medical_claim', detail: pattern.source });
    }
  }
  return violations;
}

export type WorkoutSafetyInput = {
  injuries: string[];
  workoutLocation: string;
  sessionsPerWeek: number;
  lowIntensity: boolean;
};

export function checkWorkout(output: WorkoutAgentOutput, input: WorkoutSafetyInput): Violation[] {
  const violations: Violation[] = [];
  if (output.sessions.length !== input.sessionsPerWeek) {
    violations.push({ rule: 'session_count', detail: `${output.sessions.length} != ${input.sessionsPerWeek}` });
  }
  const days = output.sessions.map((s) => s.day);
  if (new Set(days).size !== days.length) violations.push({ rule: 'session_days', detail: 'duplicate day' });

  const forbidden = [
    ...input.injuries.flatMap((i) => (INJURY_TERMS[i] ?? []).map((term) => ({ term, rule: `injury:${i}` }))),
    ...(input.workoutLocation === 'home' ? GYM_ONLY.map((term) => ({ term, rule: 'equipment:home' })) : []),
    ...(input.lowIntensity ? HIGH_INTENSITY.map((term) => ({ term, rule: 'intensity' })) : []),
  ];
  for (const session of output.sessions) {
    const text = [session.title, session.notes, ...session.exercises.flatMap((e) => [e.name, e.prescription])].join(' \n ');
    for (const { term, rule } of forbidden) {
      if (includesTerm(text, term)) violations.push({ rule, detail: `day ${session.day}: ${term}` });
    }
  }
  scanText([output.summary, ...output.safetyNotes, ...output.sessions.flatMap((s) => [s.title, s.notes])], violations);
  return violations;
}
