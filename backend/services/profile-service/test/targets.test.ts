import { describe, expect, it } from 'vitest';
import { calculateTargets, type TargetInputs } from '../src/targets';
import { createFieldCrypto } from '../src/fieldCrypto';
import { randomBytes } from 'node:crypto';

const base: TargetInputs = {
  gender: 'male',
  ageYears: 30,
  heightCm: 180,
  weightKg: 80,
  activityLevel: 'moderate',
  fitnessGoal: 'keep_fit',
  healthConditions: ['none'],
  isMinor: false,
};
const NOW = new Date('2026-12-10T00:00:00Z');

describe('calculateTargets (Mifflin-St Jeor v1)', () => {
  it('matches a hand-calculated reference', () => {
    // BMR = 10*80 + 6.25*180 - 5*30 + 5 = 1780; TDEE = 1780 * 1.55 = 2759
    const t = calculateTargets(base, NOW);
    expect(t.bmrKcal).toBe(1780);
    expect(t.tdeeKcal).toBe(2759);
    expect(t.calories).toBe(2759);
    expect(t.proteinG).toBe(112); // 1.4 g/kg
    expect(t.fatG).toBe(Math.round((2759 * 0.25) / 9));
    expect(t.carbsG).toBe(Math.round((2759 - 112 * 4 - t.fatG * 9) / 4));
    expect(t.method).toBe('mifflin_st_jeor');
    expect(t.methodVersion).toBe(2);
    expect(t.calculatedAt).toBe(NOW.toISOString());
  });

  it('sets a daily water target from weight and activity', () => {
    // 80 kg * 35 = 2800 + 500 (moderate) = 3300 ml
    expect(calculateTargets(base, NOW).waterMl).toBe(3300);
    expect(calculateTargets({ ...base, activityLevel: 'sedentary' }, NOW).waterMl).toBe(2800);
    expect(calculateTargets({ ...base, weightKg: 35, activityLevel: 'sedentary' }, NOW).waterMl).toBe(1500);
    expect(calculateTargets({ ...base, weightKg: 140, activityLevel: 'very_active' }, NOW).waterMl).toBe(4000);
    const heart = calculateTargets({ ...base, healthConditions: ['heart_condition'] }, NOW);
    expect(heart.restrictions).toContain('fluid_guidance_clinician');
  });

  it('is deterministic', () => {
    expect(calculateTargets(base, NOW)).toEqual(calculateTargets(base, NOW));
  });

  it('applies goal adjustments', () => {
    expect(calculateTargets({ ...base, fitnessGoal: 'lose_weight' }, NOW).goalAdjustmentKcal).toBe(-500);
    expect(calculateTargets({ ...base, fitnessGoal: 'gain_weight' }, NOW).goalAdjustmentKcal).toBe(300);
    expect(calculateTargets({ ...base, fitnessGoal: 'build_muscle' }, NOW).goalAdjustmentKcal).toBe(250);
  });

  it('applies the calorie floor', () => {
    const t = calculateTargets(
      { ...base, gender: 'female', weightKg: 40, heightCm: 150, ageYears: 60, activityLevel: 'sedentary', fitnessGoal: 'lose_weight' },
      NOW,
    );
    expect(t.calories).toBe(1200);
    expect(t.floorApplied).toBe(true);
    expect(t.restrictions).toContain('calorie_floor_applied');
  });

  it('limits deficits for minors to 10%', () => {
    const t = calculateTargets({ ...base, ageYears: 15, isMinor: true, fitnessGoal: 'lose_weight', weightKg: 60, heightCm: 165 }, NOW);
    expect(t.goalAdjustmentKcal).toBe(-Math.round(t.tdeeKcal * 0.1));
    expect(t.restrictions).toContain('minor_deficit_limited');
  });

  it('uses maintenance for pregnancy and eating-disorder history', () => {
    const pregnant = calculateTargets({ ...base, gender: 'female', fitnessGoal: 'lose_weight', healthConditions: ['pregnancy'] }, NOW);
    expect(pregnant.goalAdjustmentKcal).toBe(0);
    expect(pregnant.restrictions).toContain('pregnancy_maintenance_only');
    const ed = calculateTargets({ ...base, fitnessGoal: 'gain_weight', healthConditions: ['eating_disorder_history'] }, NOW);
    expect(ed.goalAdjustmentKcal).toBe(0);
  });

  it('records assumptions for unspecified gender and unshared health data', () => {
    const t = calculateTargets({ ...base, gender: 'not_defined', healthConditions: null }, NOW);
    expect(t.assumptions.join(' ')).toContain('midpoint');
    expect(t.assumptions.join(' ')).toContain('not shared');
  });
});

describe('field encryption', () => {
  const crypto = createFieldCrypto(randomBytes(32).toString('base64'));

  it('round-trips values', () => {
    const enc = crypto.encrypt({ healthConditions: ['thyroid'] }, 'user-a');
    expect(enc).not.toContain('thyroid');
    expect(crypto.decrypt(enc, 'user-a')).toEqual({ healthConditions: ['thyroid'] });
  });

  it("cannot decrypt a ciphertext moved to another user's record", () => {
    const enc = crypto.encrypt({ healthConditions: ['thyroid'] }, 'user-a');
    expect(() => crypto.decrypt(enc, 'user-b')).toThrow();
  });

  it('detects tampering', () => {
    const enc = crypto.encrypt({ a: 1 }, 'user-a');
    const parts = enc.split(':');
    parts[3] = Buffer.from('tampered').toString('base64');
    expect(() => crypto.decrypt(parts.join(':'), 'user-a')).toThrow();
  });
});
