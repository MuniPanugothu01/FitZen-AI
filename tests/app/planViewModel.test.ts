/// <reference types="node" />
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PlanStatusResponseSchema, type PlanStatusResponse } from '@fitzen/contracts';
import { mealSlotView, routineItems, shouldPollPlan } from '../../src/features/home/utils/planViewModel';

const base: PlanStatusResponse = {
  status: 'none',
  profileVersion: null,
  updatedAt: null,
  provider: null,
  message: null,
  plan: null,
  canRegenerate: true,
};

const ready: PlanStatusResponse = PlanStatusResponseSchema.parse({
  status: 'ready',
  profileVersion: 1,
  updatedAt: '2026-12-10T08:00:00.000Z',
  provider: 'mock',
  message: null,
  canRegenerate: true,
  plan: {
    notices: ['This plan is general wellness guidance, not medical advice.'],
    imageStatus: 'disabled',
    mealImages: [],
    nutrition: {
      summary: 'Balanced day.',
      meals: [
        { slot: 'breakfast', title: 'Oat porridge', description: 'Oats.', keyIngredients: ['oats'] },
        { slot: 'lunch', title: 'Rajma rice', description: 'Beans.', keyIngredients: ['beans'] },
        { slot: 'dinner', title: 'Quinoa skillet', description: 'Quinoa.', keyIngredients: ['quinoa'] },
        { slot: 'snack', title: 'Fruit', description: 'Fruit.', keyIngredients: ['apple'] },
      ],
      tips: [],
      mealBudgets: [
        { slot: 'breakfast', kcal: 460 },
        { slot: 'lunch', kcal: 650 },
        { slot: 'dinner', kcal: 560 },
        { slot: 'snack', kcal: 180 },
      ],
      dailyCalories: 1850,
      splitVersion: 'meal-split-v1',
    },
    workout: {
      summary: 'Starter week.',
      sessions: [{ day: 1, title: 'Full body A', focus: 'strength', exercises: [{ name: 'Glute bridge', prescription: '3 x 12' }, { name: 'Bird dog', prescription: '3 x 8' }], notes: '' }],
      safetyNotes: [],
      sessionsPerWeek: 3,
      sessionDurationMin: 45,
    },
  },
});

const withImages = (imageStatus: 'pending' | 'ready', slots: ('breakfast' | 'lunch')[] = []): PlanStatusResponse => ({
  ...ready,
  plan: { ...ready.plan!, imageStatus, mealImages: slots.map((slot) => ({ slot, url: `/v1/ai/plan/images/${slot}-id` })) },
});

describe('meal cards', () => {
  it('shows the planned meal and its server budget once a plan is ready', () => {
    assert.deepEqual(mealSlotView('breakfast', ready, 2000), { subtitle: 'Oat porridge · 460 kcal', imagePath: null });
    assert.equal(mealSlotView('dinner', ready, 2000).subtitle, 'Quinoa skillet · 560 kcal');
  });

  it('uses the AI photo for slots that have one, and the default photo otherwise', () => {
    const plan = withImages('pending', ['breakfast']);
    assert.equal(mealSlotView('breakfast', plan, 2000).imagePath, '/v1/ai/plan/images/breakfast-id');
    assert.equal(mealSlotView('lunch', plan, 2000).imagePath, null);
  });

  it('shows the recommended budget from the calorie target before a plan exists', () => {
    // 2131 kcal with the 25/35/30/10 split: 530 / 750 / 210, dinner takes the rest (641).
    assert.deepEqual(mealSlotView('breakfast', base, 2131), { subtitle: 'Recommended: 530 kcal', imagePath: null });
    assert.equal(mealSlotView('dinner', { ...base, status: 'generating' }, 2131).subtitle, 'Recommended: 641 kcal');
    assert.equal(mealSlotView('snack', null, null).subtitle, 'Recommended: — kcal');
  });

  it('falls back to the recommended budget when no meal plan was created', () => {
    const noMeals = { ...ready, plan: { ...ready.plan!, nutrition: null } };
    assert.equal(mealSlotView('lunch', noMeals, 2131).subtitle, 'Recommended: 750 kcal');
  });
});

describe('daily routine', () => {
  it('lists workout sessions from the plan, then the water habit', () => {
    const items = routineItems(ready);
    assert.deepEqual(items?.[0], { id: 'session-1', title: 'Full body A', streak: 'Mon · Strength · 2 exercises', duration: '45 Min', kind: 'workout' });
    assert.equal(items?.at(-1)?.kind, 'habit');
  });

  it("turns the plan's water target into the water habit", () => {
    const withWater = { ...ready, plan: { ...ready.plan!, nutrition: { ...ready.plan!.nutrition!, waterMl: 2600 } } };
    assert.deepEqual(routineItems(withWater)?.at(-1), {
      id: 'water',
      title: 'Drink 2.6 L of water',
      streak: 'Daily habit · 11 glasses',
      duration: 'All day',
      kind: 'habit',
    });
  });

  it('keeps the default routine until a workout plan exists', () => {
    assert.equal(routineItems(base), null);
    assert.equal(routineItems({ ...base, status: 'generating' }), null);
  });
});

describe('plan polling', () => {
  it('polls only while a plan or its photos are pending', () => {
    assert.equal(shouldPollPlan(null, true), false);
    assert.equal(shouldPollPlan({ ...base, status: 'queued' }, false), true);
    assert.equal(shouldPollPlan({ ...base, status: 'generating' }, false), true);
    assert.equal(shouldPollPlan(base, true), true);
    assert.equal(shouldPollPlan(base, false), false);
    assert.equal(shouldPollPlan(ready, true), false);
    assert.equal(shouldPollPlan(withImages('pending'), false), true);
    assert.equal(shouldPollPlan(withImages('ready', ['breakfast', 'lunch']), false), false);
    assert.equal(shouldPollPlan({ ...base, status: 'failed' }, true), false);
  });
});
