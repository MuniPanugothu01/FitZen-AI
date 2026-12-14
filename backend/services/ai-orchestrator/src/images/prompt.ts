import type { NutritionAgentOutput } from '@fitzen/contracts';

/** Stored with each image so a prompt change can be traced to the images it produced. */
export const IMAGE_PROMPT_VERSION = 'food-photo-v1';

type Meal = Pick<NutritionAgentOutput['meals'][number], 'title' | 'description' | 'keyIngredients'>;

const clean = (value: string, max: number) =>
  value
    .replace(/[^\p{L}\p{N}\s,.'&()-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

/** Image-search query for the dish, e.g. "Greek yogurt bowl food photo". */
export function mealSearchQuery(meal: Pick<Meal, 'title'>): string {
  return `${clean(meal.title, 80)} food photo`;
}

/**
 * Food-photo prompt from the meal's own text (title, description, ingredients).
 * Model output is treated as untrusted: punctuation that could carry
 * instructions is stripped and every field is length-capped.
 */
export function mealImagePrompt(meal: Meal): string {
  const ingredients = meal.keyIngredients.map((i) => clean(i, 40)).filter(Boolean).slice(0, 8).join(', ');
  return [
    `Realistic overhead food photograph of a single serving of ${clean(meal.title, 80)}.`,
    `Dish: ${clean(meal.description, 200)}.`,
    ingredients ? `Visible ingredients: ${ingredients}.` : '',
    'One plate or bowl centered on a plain light background, soft natural light, appetizing, true-to-life portion.',
    'No people, no hands, no text, no labels, no logos, no packaging, no brand names.',
  ]
    .filter(Boolean)
    .join(' ');
}
