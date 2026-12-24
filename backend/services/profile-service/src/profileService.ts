import { createHash } from 'node:crypto';
import type { z } from 'zod';
import { AppError, hasImageSignature, type Logger, type MediaManager } from '@fitzen/backend-shared';
import {
  AiContextPurposeSchema,
  type AiUserContext,
  ADULT_AGE_YEARS,
  AVATAR_MAX_BYTES,
  AvatarUploadSchema,
  avatarPath,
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
import { downloadGooglePhoto, googlePictureFromIdToken } from './googlePhoto';

export const CONSENT_POLICY_VERSION = '2026-12-v1';
const SUBMIT_ROUTE = 'PUT /v1/onboarding';

type HealthData = { healthConditions: HealthCondition[]; injuries: Injury[] };
type StoredProfile = ProfileDoc & { updatedAt: Date };

export type ProfileDeps = {
  models: ProfileModels;
  crypto: FieldCrypto;
  logger: Logger;
  /** Cloudinary media; null keeps photos in MongoDB (local development). */
  media?: MediaManager | null;
  now?: () => Date;
  googleWebClientId?: string;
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
  const media = deps.media ?? null;
  const now = deps.now ?? (() => new Date());
  const googleWebClientId = deps.googleWebClientId?.trim() ?? '';
  const { Profile, Draft, Idempotency, ConsentEvent, Avatar } = models;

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
      // A negative version means the photo was removed (the magnitude keeps URLs unique).
      avatarUrl: doc.avatarVersion > 0 ? avatarPath(doc.avatarVersion) : null,
    };
    return { profile, targets: doc.targets as ProfileResponse['targets'] };
  }

  async function bumpAvatarVersion(userId: string): Promise<StoredProfile> {
    const saved = (await Profile.findOneAndUpdate(
      { userId },
      [{ $set: { avatarVersion: { $add: [{ $abs: '$avatarVersion' }, 1] } } }],
      { returnDocument: 'after', updatePipeline: true },
    ).lean()) as StoredProfile | null;
    if (!saved) throw new AppError(404, 'PROFILE_NOT_FOUND', 'Profile not found.');
    return saved;
  }

  async function hasStoredAvatar(userId: string) {
    if (media && (await media.findActive({ ownerId: userId, kind: 'profile_avatar', entityId: userId }))) return true;
    return Boolean(await Avatar.exists({ userId }));
  }

  async function storeAvatarBytes(userId: string, mimeType: 'image/jpeg' | 'image/png', bytes: Buffer) {
    const saveLocal = () =>
      Avatar.updateOne({ userId }, { $set: { mimeType, bytes: bytes.length, data: bytes } }, { upsert: true, runValidators: true });
    if (!media) {
      await saveLocal();
      return;
    }
    try {
      await media.upload({
        ownerId: userId,
        kind: 'profile_avatar',
        entityId: userId,
        bytes,
        declaredMimeType: mimeType,
        maxBytes: AVATAR_MAX_BYTES,
      });
    } catch (err) {
      // ponytail: this Cloudinary key can reject create; Mongo already serves photos when no active asset exists. Remove the fallback once uploads are allowed.
      logger.warn({ event: 'profile.avatar.cloudinary_failed', errName: (err as Error).name }, 'avatar stored in MongoDB after Cloudinary upload failed');
      await saveLocal();
    }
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

  const service = {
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
        // First completion also records a plan request in the same atomic write.
        const planRequest = { profileVersion: 1, reason: 'onboarding_completed', status: 'pending', requestedAt: now(), enqueuedAt: null };
        const saved = (await Profile.findOneAndUpdate(
          { userId },
          previous
            ? { $set: { ...record, onboardingCompletedAt: completedAt }, $inc: { version: 1 } }
            : { $set: { ...record, onboardingCompletedAt: completedAt, version: 1, planRequest } },
          { upsert: true, returnDocument: 'after', runValidators: true },
        ).lean()) as StoredProfile;
        await recordConsentChange(userId, previous?.healthDataConsent ?? null, payload.healthDataConsent, 'onboarding');
        await Draft.deleteOne({ userId });
        const withPhoto = saved.avatarVersion === 0 && (await hasStoredAvatar(userId)) ? await bumpAvatarVersion(userId) : saved;
        const status = previous ? 200 : 201;
        await Idempotency.updateOne(filter, { $set: { status: 'completed', responseStatus: status } });
        logger.info({ userId, created: !previous }, 'onboarding submitted');
        return { replayed: false, status, body: toResponse(withPhoto) };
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

    /**
     * Replaces the caller's photo and returns the profile with its new
     * `avatarUrl`. With Cloudinary the file is stored first and discarded if
     * the profile update fails, so no orphan is left behind.
     */
    async setAvatar(userId: string, body: unknown) {
      const { mimeType, data } = parse(AvatarUploadSchema, body);
      const bytes = Buffer.from(data, 'base64');
      if (bytes.length > AVATAR_MAX_BYTES) {
        throw new AppError(413, 'PAYLOAD_TOO_LARGE', 'That photo is too large. Choose a smaller one.');
      }
      if (!hasImageSignature(bytes, mimeType)) {
        throw new AppError(400, 'VALIDATION_FAILED', 'Some fields are invalid.', [
          { path: 'data', message: 'Expected a JPEG or PNG image.' },
        ]);
      }
      if (!(await Profile.exists({ userId }))) throw new AppError(404, 'PROFILE_NOT_FOUND', 'Profile not found.');

      if (!media) {
        await Avatar.updateOne(
          { userId },
          { $set: { mimeType, bytes: bytes.length, data: bytes } },
          { upsert: true, runValidators: true },
        );
        const saved = await bumpAvatarVersion(userId);
        logger.info({ event: 'profile.avatar.updated', storage: 'mongo', bytes: bytes.length, avatarVersion: saved.avatarVersion }, 'avatar updated');
        return toResponse(saved);
      }

      const asset = await media.upload({
        ownerId: userId,
        kind: 'profile_avatar',
        entityId: userId,
        bytes,
        declaredMimeType: mimeType,
        maxBytes: AVATAR_MAX_BYTES,
      });
      let saved: StoredProfile;
      try {
        saved = await bumpAvatarVersion(userId);
      } catch (err) {
        await media.discard(asset);
        throw err;
      }
      // The new photo is live; older copies are cleanup and must not fail the request.
      await media.release({ ownerId: userId, kind: 'profile_avatar', entityId: userId, keepId: asset._id }).catch(() => {});
      await Avatar.deleteOne({ userId }).catch(() => {});
      logger.info({ event: 'profile.avatar.updated', storage: 'cloudinary', bytes: bytes.length, avatarVersion: saved.avatarVersion }, 'avatar updated');
      return toResponse(saved);
    },

    /** The caller's own photo bytes. Falls back to photos stored before Cloudinary. */
    /**
     * Saves the Google account photo when this user has never had a profile photo.
     * The bytes are kept even before onboarding creates the profile.
     */
    async importGoogleAvatar(userId: string, idToken: string) {
      if (!googleWebClientId) throw new AppError(503, 'UPSTREAM_UNAVAILABLE', 'Google sign-in is not available yet.');
      let pictureUrl: string | null;
      try {
        pictureUrl = await googlePictureFromIdToken(idToken, googleWebClientId);
      } catch {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Google sign-in could not be verified.');
      }
      const profile = (await Profile.findOne({ userId }, { avatarVersion: 1 }).lean()) as { avatarVersion: number } | null;
      if (profile && profile.avatarVersion !== 0) return;
      if (!profile && (await hasStoredAvatar(userId))) return;
      if (!pictureUrl) return;
      const photo = await downloadGooglePhoto(pictureUrl);
      if (!photo) return;
      await storeAvatarBytes(userId, photo.mimeType, photo.bytes);
      if (profile) await bumpAvatarVersion(userId);
    },

    async getAvatar(userId: string) {
      if (media) {
        const asset = await media.findActive({ ownerId: userId, kind: 'profile_avatar', entityId: userId });
        if (asset) {
          try {
            return await media.deliver(asset);
          } catch (err) {
            logger.warn({ event: 'profile.avatar.delivery_failed', errName: (err as Error).name }, 'avatar delivery failed');
            throw new AppError(503, 'UPSTREAM_UNAVAILABLE', 'Your photo is unavailable right now. Please try again.');
          }
        }
      }
      // Not lean, so `data` arrives as a Buffer.
      const doc = await Avatar.findOne({ userId });
      if (!doc) throw new AppError(404, 'NOT_FOUND', 'No profile photo.');
      return { mimeType: doc.mimeType, data: doc.data as Buffer };
    },

    /** Removes the caller's photo. The version keeps increasing so cached URLs never come back. */
    async removeAvatar(userId: string) {
      const current = (await Profile.findOne({ userId }, { avatarVersion: 1 }).lean()) as { avatarVersion: number } | null;
      if (!current) throw new AppError(404, 'PROFILE_NOT_FOUND', 'Profile not found.');
      if (media) await media.release({ ownerId: userId, kind: 'profile_avatar', entityId: userId });
      await Avatar.deleteOne({ userId });
      const saved = (await Profile.findOneAndUpdate(
        { userId },
        [{ $set: { avatarVersion: { $multiply: [{ $add: [{ $abs: '$avatarVersion' }, 1] }, -1] } } }],
        { returnDocument: 'after', updatePipeline: true },
      ).lean()) as StoredProfile | null;
      if (!saved) throw new AppError(404, 'PROFILE_NOT_FOUND', 'Profile not found.');
      logger.info({ event: 'profile.avatar.removed' }, 'avatar removed');
      return toResponse(saved);
    },

    async getStatus(userId: string) {
      const [profile, draft] = await Promise.all([
        Profile.findOne({ userId }, { onboardingCompletedAt: 1 }).lean(),
        Draft.findOne({ userId }, { updatedAt: 1 }).lean(),
      ]);
      const draftUpdatedAt = (draft as { updatedAt?: Date } | null)?.updatedAt ?? null;
      const completedAt = profile?.onboardingCompletedAt ?? null;
      return {
        completed: Boolean(completedAt),
        completedAt: completedAt?.toISOString() ?? null,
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

    /**
     * Minimal context for one AI workflow (orchestrator only). Coarse values
     * replace raw ones: an age band instead of the birth date, health flags
     * instead of conditions (and only with consent), no free-text allergy note.
     */
    async getAiContext(userId: string, purposeInput: unknown): Promise<AiUserContext> {
      const purpose = AiContextPurposeSchema.safeParse(purposeInput);
      if (!purpose.success) {
        throw new AppError(400, 'VALIDATION_FAILED', 'Unknown context purpose.', [{ path: 'purpose', message: 'Invalid value' }]);
      }
      const { profile, targets } = await service.getProfile(userId);
      const conditions = profile.healthDataConsent ? profile.healthConditions : [];
      const healthFlags = new Set<AiUserContext['healthFlags'][number]>();
      if (conditions.includes('pregnancy')) healthFlags.add('pregnancy');
      if (conditions.includes('eating_disorder_history')) healthFlags.add('eating_disorder_history');
      if (conditions.some((c) => c === 'diabetes' || c === 'hypertension' || c === 'heart_condition')) {
        healthFlags.add('cardiometabolic');
      }
      return {
        userId,
        profileVersion: profile.version,
        contextVersion: 1,
        purpose: purpose.data,
        isMinor: profile.isMinor,
        ageBand: ageBand(profile.ageYears),
        fitnessGoal: profile.fitnessGoal,
        experienceLevel: profile.experienceLevel,
        workoutLocation: profile.workoutLocation,
        workoutFrequency: profile.workoutFrequency,
        sessionDurationMin: profile.sessionDurationMin,
        activities: profile.activities,
        diet: profile.diet,
        allergies: profile.allergies.filter((a) => a !== 'none'),
        hasOtherAllergies: Boolean(profile.allergiesOther),
        injuries: profile.healthDataConsent ? profile.injuries.filter((i) => i !== 'none') : [],
        healthFlags: [...healthFlags],
        language: profile.language,
        unitSystem: profile.unitSystem,
        targets: {
          calories: targets.calories,
          proteinG: targets.proteinG,
          carbsG: targets.carbsG,
          fatG: targets.fatG,
          ...(targets.waterMl ? { waterMl: targets.waterMl } : {}),
          restrictions: targets.restrictions,
        },
      };
    },
  };
  return service;
}

function ageBand(age: number): AiUserContext['ageBand'] {
  if (age < 18) return '13-17';
  if (age < 30) return '18-29';
  if (age < 45) return '30-44';
  if (age < 60) return '45-59';
  return '60+';
}

export type ProfileService = ReturnType<typeof createProfileService>;
