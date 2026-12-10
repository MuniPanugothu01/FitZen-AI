/// <reference types="node" />
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildProfileUpdate, mapServerErrors, toEditForm } from '@/src/features/profile/utils/profileEditForm';
import { profileDetailSections } from '@/src/features/profile/utils/profileFormat';
import { profileResponse } from './fixtures';

describe('buildProfileUpdate', () => {
  const { profile } = profileResponse();

  it('returns no update when nothing changed', () => {
    assert.deepEqual(buildProfileUpdate(toEditForm(profile), profile), { ok: true, update: null });
  });

  it('sends only the fields that changed', () => {
    const form = { ...toEditForm(profile), weight: '78.5', activityLevel: 'active' as const };
    assert.deepEqual(buildProfileUpdate(form, profile), { ok: true, update: { weightKg: 78.5, activityLevel: 'active' } });
  });

  it('converts imperial input to metric', () => {
    const imperial = { ...profile, unitSystem: 'imperial' as const };
    const form = { ...toEditForm(imperial), weight: '170', height: '70' };
    const result = buildProfileUpdate(form, imperial);
    if (!result.ok || !result.update) throw new Error('expected an update');
    assert.equal(result.update.weightKg, 77.1);
    assert.equal(result.update.heightCm, 177.8);
  });

  it('rejects non-numbers, out-of-range values and goal contradictions', () => {
    const base = toEditForm(profile);
    assert.deepEqual(buildProfileUpdate({ ...base, weight: 'abc' }, profile), { ok: false, errors: { weight: 'Enter a number.' } });
    const range = buildProfileUpdate({ ...base, height: '20' }, profile);
    assert.equal(range.ok, false);
    const goal = buildProfileUpdate({ ...base, targetWeight: '90' }, profile);
    assert.ok(!goal.ok && goal.errors.targetWeight);
    assert.equal(buildProfileUpdate({ ...base, displayName: '   ' }, profile).ok, false);
  });

  it('maps server validation paths to form fields', () => {
    const mapped = mapServerErrors([
      { path: 'targetWeightKg', message: 'too high' },
      { path: 'birthDate', message: 'bad date' },
    ]);
    assert.deepEqual(mapped, { fields: { targetWeight: 'too high' }, other: 'bad date' });
  });
});

describe('profileDetailSections', () => {
  const health = (sections: ReturnType<typeof profileDetailSections>) =>
    sections.find((s) => s.title === 'Health')!.rows;

  it('shows health details only with consent and only from the server', () => {
    assert.deepEqual(health(profileDetailSections(profileResponse())), [
      { label: 'Conditions', value: 'Diabetes' },
      { label: 'Injuries', value: 'Knee' },
    ]);
    assert.equal(health(profileDetailSections(profileResponse(), { fromCache: true }))[0].value, 'Available when online');
    assert.equal(
      health(profileDetailSections(profileResponse({ healthDataConsent: false, healthConditions: [], injuries: [] })))[0].value,
      'Not shared',
    );
  });

  it('shows the server-calculated targets', () => {
    const targets = profileDetailSections(profileResponse()).find((s) => s.title === 'Daily targets')!;
    assert.equal(targets.rows[0].value, '2131 kcal');
  });
});
