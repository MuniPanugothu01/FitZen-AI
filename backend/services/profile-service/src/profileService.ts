import { createHash } from 'node:crypto';
import type { z } from 'zod';
import { AppError, type Logger } from '@fitzen/backend-shared';
import {
  ADULT_AGE_YEARS,
  MAX_AGE_YEARS,
  MIN_AGE_YEARS,
  ONBOARDING_SCHEMA_VERSION,
  OnboardingDraftSchema,
  OnboardingPayloadSchema,
  ProfileUpdateSchema,
  ageInYears,
  type HealthCondition,
  type Injury,
  type OnboardingDraft,
  type OnboardingPayload,
  type Profile,
  type ProfileResponse,
} from '@fitzen/contracts';
import type { FieldCrypto } from './fieldCrypto';
import type { ProfileDoc, ProfileModels } from './models';
import { METHOD_VERSION, calculateTargets } from './targets';

export const CONSENT_POLICY_VERSION = '2026-12-v1';
const SUBMIT_ROUTE = 'PUT /v1/onboarding';

type HealthData = { healthConditions: HealthCondition[]; injuries: Injury[] };
type StoredProfile = ProfileDoc & { updatedAt: Date };

export type ProfileDeps = {
  models: ProfileModels;
  crypto: FieldCrypto;
  logger: Logger;
  now?: () => Date;
};

/**
 * Parses a body. When the only problems are missing health-data consent the
 * dedicated HEALTH_CONSENT_REQUIRED code is returned so the app can ask for it.
 */
function parse<S extends z.ZodType>(schema: S, value: unknown): z.infer<S> {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const details = result.error.issues.map((issue) => ({
    path: issue.path.join('.') || '(body)',
    message: issue.message,
  }));
  const consentOnly = result.error.issues.every(
    (issue) => issue.code === 'custom' && issue.path.join('.') === 'healthDataConsent',
  );
  if (consentOnly) {
    throw new AppError(422, 'HEALTH_CONSENT_REQUIRED', 'Consent is required to store health information.', details);
  }
  throw new AppError(400, 'VALIDATION_FAILED', 'Some fields are invalid.', details);
}

function isKnownTimezone(tz: string) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Server-only checks that need the clock or the runtime (age policy, real timezone). */
function enforceServerRules(value: { birthDate: string; timezone: string }, now: Date) {
  if (!isKnownTimezone(value.timezone)) {
    throw new AppError(400, 'VALIDATION_FAILED', 'Some fields are invalid.', [
      { path: 'timezone', message: 'Unknown timezone' },
    ]);
  }
  const birth = new Date(`${value.birthDate}T00:00:00Z`);
  const age = ageInYears(value.birthDate, now);
  if (Number.isNaN(birth.getTime()) || birth.getTime() > now.getTime() || age > MAX_AGE_YEARS) {
    throw new AppError(400, 'VALIDATION_FAILED', 'Some fields are invalid.', [
      { path: 'birthDate', message: 'Enter a valid date of birth.' },
    ]);
  }
  if (age < MIN_AGE_YEARS) {
    throw new AppError(422, 'AGE_NOT_ALLOWED', `You must be at least ${MIN_AGE_YEARS} years old to use FitZen AI.`);
  }
  return { ageYears: age, isMinor: age < ADULT_AGE_YEARS };
}

const stableStringify = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableStringify((value as Record<string, unknown>)[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
};
const requestHash = (value: unknown) => createHash('sha256').update(stableStringify(value)).digest('hex');

export function createProfileService(deps: ProfileDeps) {
  const { models, crypto, logger } = deps;
  const now = deps.now ?? (() => new Date());
  const { Profile, Draft, Idempotency, ConsentEvent } = models;

  const healthFor = (payload: { healthDataConsent: boolean } & HealthData): HealthData =>
    payload.healthDataConsent
      ? { healthConditions: payload.healthConditions, injuries: payload.injuries }
      : { healthConditions: [], injuries: [] };

  function toResponse(doc: StoredProfile): ProfileResponse {
    const health = crypto.decrypt<HealthData>(doc.healthEnc, doc.userId);
    const age = ageInYears(doc.birthDate, now());
    const profile: Profile = {
      userId: doc.userId,
      displayName: doc.displayName,
      fitnessGoal: doc.fitnessGoal as Profile['fitnessGoal'],
      gender: doc.gender as Profile['gender'],
      birthDate: doc.birthDate,
      ageYears: age,
      isMinor: age < ADULT_AGE_YEARS,
      heightCm: doc.heightCm,
      weightKg: doc.weightKg,
      targetWeightKg: doc.targetWeightKg,
      activityLevel: doc.activityLevel as Profile['activityLevel'],
      experienceLevel: doc.experienceLevel as Profile['experienceLevel'],
      workoutLocation: doc.workoutLocation as Profile['workoutLocation'],
      workoutFrequency: doc.workoutFrequency as Profile['workoutFrequency'],
      sessionDurationMin: doc.sessionDurationMin as Profile['sessionDurationMin'],
      activities: doc.activities as Profile['activities'],
      diet: doc.diet as Profile['diet'],
      allergies: doc.allergies as Profile['allergies'],
      allergiesOther: doc.allergiesOther ?? null,
      healthConditions: doc.healthDataConsent ? health.healthConditions : [],
      injuries: doc.healthDataConsent ? health.injuries : [],
      healthDataConsent: doc.healthDataConsent,
      country: doc.country,
      timezone: doc.timezone,
      language: doc.language as Profile['language'],
      unitSystem: doc.unitSystem as Profile['unitSystem'],
      onboardingCompletedAt: doc.onboardingCompletedAt.toISOString(),
      updatedAt: doc.updatedAt.toISOString(),
      version: doc.version,
    };
    return { profile, targets: doc.targets as ProfileResponse['targets'] };
  }

  /** Builds the persisted fields (minus bookkeeping) from a validated payload. */
  function buildRecord(userId: string, payload: Omit<OnboardingPayload, 'schemaVersion'>) {
    const at = now();
    const { ageYears, isMinor } = enforceServerRules(payload, at);
    const health = healthFor(payload);
    const targets = calculateTargets(
      {
        gender: payload.gender,
        ageYears,
        heightCm: payload.heightCm,
        weightKg: payload.weightKg,
        activityLevel: payload.activityLevel,
        fitnessGoal: payload.fitnessGoal,
        healthConditions: payload.healthDataConsent ? health.healthConditions : null,
        isMinor,
      },
      at,
    );
    const { healthConditions: _hc, injuries: _inj, ...plain } = payload;
    return { ...plain, userId, healthEnc: crypto.encrypt(health, userId), targets };
  }

  async function recordConsentChange(
    userId: string,
    previous: boolean | null,
    next: boolean,
    source: 'onboarding' | 'profile_update',
  ) {
    if (previous === next) return;
    await ConsentEvent.create({ userId, kind: 'health_data', granted: next, source, policyVersion: CONSENT_POLICY_VERSION });
  }

  async function findProfile(userId: string) {
    return (await Profile.findOne({ userId }).lean()) as StoredProfile | null;
  }

  return {
    /**
     * Completes onboarding. Requires an Idempotency-Key: a retry with the same
     * key and body returns the saved profile without writing again; the same
     * key with a different body is rejected.
     */
    async submitOnboarding(userId: string, idempotencyKey: string, body: unknown) {
      const payload = parse(OnboardingPayloadSchema, body);
      const hash = requestHash(payload);
      const filter = { userId, route: SUBMIT_ROUTE, key: idempotencyKey };

      const existing = await Idempotency.findOne(filter).lean();
      if (existing) {
        if (existing.requestHash !== hash) {
          throw new AppError(409, 'IDEMPOTENCY_KEY_REUSED', 'This request key was already used with different data.');
        }
        if (existing.status === 'in_progress') {
          throw new AppError(409, 'CONFLICT', 'This request is still being processed. Try again shortly.');
        }
        const saved = await findProfile(userId);
        if (!saved) throw new AppError(404, 'PROFILE_NOT_FOUND', 'Profile not found.');
        return { replayed: true, status: existing.responseStatus ?? 200, body: toResponse(saved) };
      }

      try {
        await Idempotency.create({ ...filter, requestHash: hash, status: 'in_progress' });
      } catch (err) {
        if ((err as { code?: number }).code === 11000) {
          throw new AppError(409, 'CONFLICT', 'This request is still being processed. Try again shortly.');
        }
        throw err;
      }

      try {
        const { schemaVersion: _v, ...fields } = payload;
        const record = buildRecord(userId, fields);
        const previous = await findProfile(userId);
        const completedAt = previous?.onboardingCompletedAt ?? now();
        const saved = (await Profile.findOneAndUpdate(
          { userId },
          previous
            ? { $set: { ...record, onboardingCompletedAt: completedAt }, $inc: { version: 1 } }
            : { $set: { ...record, onboardingCompletedAt: completedAt, version: 1 } },
          { upsert: true, returnDocument: 'after', runValidators: true },
        ).lean()) as StoredProfile;
        await recordConsentChange(userId, previous?.healthDataConsent ?? null, payload.healthDataConsent, 'onboarding');
        await Draft.deleteOne({ userId });
        const status = previous ? 200 : 201;
        await Idempotency.updateOne(filter, { $set: { status: 'completed', responseStatus: status } });
        logger.info({ userId, created: !previous }, 'onboarding submitted');
        return { replayed: false, status, body: toResponse(saved) };
      } catch (err) {
        // Let the client retry with the same key after a failure.
        await Idempotency.deleteOne({ ...filter, status: 'in_progress' });
        throw err;
      }
    },

    /**
     * Targets depend on age, so they are recalculated (and saved) when the
     * user has had a birthday since, the method version changed, or they
     * predate the stored input snapshot.
     */
    async getProfile(userId: string) {
      const saved = await findProfile(userId);
      if (!saved) throw new AppError(404, 'PROFILE_NOT_FOUND', 'Profile not found.');
      const view = toResponse(saved);
      const stored = view.targets;
      const stale =
        stored.methodVersion !== METHOD_VERSION ||
        !stored.inputs ||
        stored.inputs.ageYears !== view.profile.ageYears;
      if (!stale) return view;

      const targets = calculateTargets(
        {
          gender: view.profile.gender,
          ageYears: view.profile.ageYears,
          heightCm: view.profile.heightCm,
          weightKg: view.profile.weightKg,
          activityLevel: view.profile.activityLevel,
          fitnessGoal: view.profile.fitnessGoal,
          healthConditions: view.profile.healthDataConsent ? view.profile.healthConditions : null,
          isMinor: view.profile.isMinor,
        },
        now(),
      );
      const updated = (await Profile.findOneAndUpdate(
        { userId, version: saved.version },
        { $set: { targets } },
        { returnDocument: 'after' },
      ).lean()) as StoredProfile | null;
      // A concurrent edit already wrote fresh targets; return what is stored now.
      const latest = updated ?? (await findProfile(userId));
      if (!latest) throw new AppError(404, 'PROFILE_NOT_FOUND', 'Profile not found.');
      logger.info({ userId, methodVersion: METHOD_VERSION }, 'targets recalculated');
      return toResponse(latest);
    },

    /**
     * Partial update. The merged result is re-validated with the full
     * onboarding rules and targets are recalculated. Withdrawing consent
     * erases stored health conditions and injuries.
     */
    async updateProfile(userId: string, body: unknown, expectedVersion?: number) {
      const update = parse(ProfileUpdateSchema, body);
      const current = await findProfile(userId);
      if (!current) throw new AppError(404, 'PROFILE_NOT_FOUND', 'Profile not found.');
      if (expectedVersion !== undefined && expectedVersion !== current.version) {
        throw new AppError(409, 'CONFLICT', 'Your profile changed on another device. Reload and try again.');
      }
      const currentView = toResponse(current).profile;

      const consent = update.healthDataConsent ?? currentView.healthDataConsent;
      const merged = {
        schemaVersion: ONBOARDING_SCHEMA_VERSION,
        displayName: currentView.displayName,
        fitnessGoal: currentView.fitnessGoal,
        gender: currentView.gender,
        birthDate: currentView.birthDate,
        heightCm: currentView.heightCm,
        weightKg: currentView.weightKg,
        targetWeightKg: currentView.targetWeightKg,
        activityLevel: currentView.activityLevel,
        experienceLevel: currentView.experienceLevel,
        workoutLocation: currentView.workoutLocation,
        workoutFrequency: currentView.workoutFrequency,
        sessionDurationMin: currentView.sessionDurationMin,
        activities: currentView.activities,
        diet: currentView.diet,
        allergies: currentView.allergies,
        allergiesOther: currentView.allergiesOther,
        healthConditions: consent && currentView.healthConditions.length ? currentView.healthConditions : ['none'],
        injuries: consent && currentView.injuries.length ? currentView.injuries : ['none'],
        healthDataConsent: currentView.healthDataConsent,
        country: currentView.country,
        timezone: currentView.timezone,
        language: currentView.language,
        unitSystem: currentView.unitSystem,
        ...update,
      };
      if (update.allergies?.includes('none') && update.allergiesOther === undefined) merged.allergiesOther = null;

      const validated = parse(OnboardingPayloadSchema, merged);
      const { schemaVersion: _v, ...fields } = validated;
      const record = buildRecord(userId, fields);

      const saved = (await Profile.findOneAndUpdate(
        { userId, version: current.version },
        { $set: record, $inc: { version: 1 } },
        { returnDocument: 'after', runValidators: true },
      ).lean()) as StoredProfile | null;
      if (!saved) throw new AppError(409, 'CONFLICT', 'Your profile changed on another device. Reload and try again.');
      await recordConsentChange(userId, current.healthDataConsent, validated.healthDataConsent, 'profile_update');
      return toResponse(saved);
    },

    async getStatus(userId: string) {
      const [profile, draft] = await Promise.all([
        Profile.findOne({ userId }, { onboardingCompletedAt: 1 }).lean(),
        Draft.findOne({ userId }, { updatedAt: 1 }).lean(),
      ]);
      const draftUpdatedAt = (draft as { updatedAt?: Date } | null)?.updatedAt ?? null;
      return {
        completed: Boolean(profile),
        completedAt: profile?.onboardingCompletedAt?.toISOString() ?? null,
        hasDraft: Boolean(draft),
        draftUpdatedAt: draftUpdatedAt ? draftUpdatedAt.toISOString() : null,
      };
    },

    async getDraft(userId: string) {
      const draft = await Draft.findOne({ userId }).lean();
      if (!draft) return { draft: null, updatedAt: null };
      return {
        draft: crypto.decrypt<OnboardingDraft>(draft.dataEnc, userId),
        updatedAt: (draft as unknown as { updatedAt: Date }).updatedAt.toISOString(),
      };
    },

    /** Health fields are dropped from drafts unless consent is given. */
    async saveDraft(userId: string, body: unknown) {
      const draft = parse(OnboardingDraftSchema, body);
      if (await Profile.exists({ userId })) {
        throw new AppError(409, 'CONFLICT', 'Onboarding is already complete.');
      }
      const stored: OnboardingDraft = { ...draft };
      if (stored.healthDataConsent !== true) {
        delete stored.healthConditions;
        delete stored.injuries;
      }
      const saved = await Draft.findOneAndUpdate(
        { userId },
        { $set: { dataEnc: crypto.encrypt(stored, userId) } },
        { upsert: true, returnDocument: 'after' },
      ).lean();
      return { draft: stored, updatedAt: (saved as unknown as { updatedAt: Date }).updatedAt.toISOString() };
    },
  };
}

export type ProfileService = ReturnType<typeof createProfileService>;
