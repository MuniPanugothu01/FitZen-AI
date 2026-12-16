# 06 — Database Design (MongoDB)

Status: **Proposed**. MongoDB 7 replica set (transactions required for the outbox
pattern). Mongoose models in `backend/src/modules/<module>/models`, with
`$jsonSchema` validators applied by migration scripts.

## 1. Conventions

- `_id`: ObjectId. Public ids are the hex string.
- All documents have `createdAt`, `updatedAt` (UTC). User-owned documents have
  `userId` and every query filters by it.
- Enum values are **identical** to `packages/contracts` and to the frontend types
  in `app/src/types/onboarding.ts` (see §4 and doc 07 §5).
- Canonical units: kilograms, centimetres, grams, kcal. Display units are a
  user preference only.
- Soft delete (`deletedAt`) for user content; hard delete by the privacy job
  after 30 days.

## 2. Entity relationships

```mermaid
erDiagram
  users ||--|| user_profiles : has
  users ||--o{ onboarding_responses : submits
  users ||--o{ nutrition_targets : has_versions
  users ||--o{ meal_logs : logs
  users ||--o{ custom_meals : owns
  users ||--o{ food_scans : uploads
  users ||--o{ workout_plans : follows
  users ||--o{ workout_sessions : completes
  users ||--o{ body_metrics : records
  users ||--o{ progress_photos : uploads
  users ||--o{ ai_conversations : chats
  ai_conversations ||--o{ ai_messages : contains
  ai_messages ||--o{ ai_tool_calls : triggers
  users ||--o{ ai_proposals : decides
  users ||--o{ bookings : requests
  trainers ||--o{ bookings : receives
  users ||--o{ notifications : receives
  users ||--o{ consents : grants
  foods ||--o{ meal_logs : referenced_by
```

## 3. Collections

| Collection | Owner module | Key fields | Indexes | Retention / TTL | Est. size @10k users |
| --- | --- | --- | --- | --- | --- |
| users | auth/users | email (unique, lowercased), passwordHash (argon2id), status, roles, displayName, phone, username | `email` unique, `username` unique sparse | until deletion | 10k docs, ~10 MB |
| sessions | auth | userId, refreshTokenHash, deviceId, expiresAt, revokedAt | `userId`, `expiresAt` TTL | TTL at expiry | ~30k, 10 MB |
| otp_codes | auth | email, codeHash, purpose, attempts, expiresAt | `email+purpose`, `expiresAt` TTL | 10 min TTL | tiny |
| user_profiles | users | userId, all current onboarding fields (§4), unitSystem, language, country, timezone, isMinor | `userId` unique | until deletion | 10k, 20 MB |
| onboarding_responses | onboarding | userId, schemaVersion, answers (§4), completedAt, source app version | `userId+createdAt` | keep last 5 | 15k, 20 MB |
| nutrition_targets | nutrition | userId, version, calories, proteinG, carbsG, fatG, formula, inputsSnapshot, reason (`onboarding`, `ai_proposal`, `manual`, `weight_update`), proposalId, effectiveFrom | `userId+version` unique, `userId+effectiveFrom` | keep all versions | 50k, 25 MB |
| foods | meals | name, brand, servingG, per100g macros, dietTags, allergens, source, searchTokens | text index on name, `dietTags` | permanent | 50k, 100 MB |
| meal_logs | meals | userId, date (YYYY-MM-DD in user timezone), mealType, items[{foodId, name, quantityG, macros}], totals, source (`manual`, `custom`, `scan`, `ai_draft`) | `userId+date`, `userId+createdAt` | until deletion | ~3 M/yr, 3 GB/yr |
| custom_meals | meals | userId, name, items, totals | `userId` | until deletion | 50k, 50 MB |
| food_scans | food-vision | userId, imageKey, status (`processing`,`done`,`failed`,`confirmed`), candidates, modelInfo, mealLogId | `userId+createdAt`, `status` | images 90 days, metadata 1 year | 300k/yr, 300 MB/yr + images |
| workout_plans | workouts | userId, weekStart, days[], generatorVersion, active | `userId+active` | keep 12 months | 50k, 100 MB |
| workout_sessions | workouts | userId, planId, date, exercises, durationMin, kcalBurned | `userId+date` | until deletion | 1 M/yr, 1 GB/yr |
| body_metrics | progress | userId, date, weightKg, bodyFatPct | `userId+date` | until deletion | 500k/yr, 50 MB |
| progress_photos | progress | userId, imageKey, takenAt, pose | `userId+takenAt` | until deletion | 100k, metadata 20 MB |
| ai_conversations | ai-orchestrator | userId, title, summary, lastMessageAt | `userId+lastMessageAt` | 12 months | 100k, 50 MB |
| ai_messages | ai-orchestrator | conversationId, userId, role, content, agent, intent, tokensIn, tokensOut | `conversationId+createdAt` | 12 months | 5 M/yr, 5 GB/yr |
| ai_tool_calls | ai-tools | messageId, userId, tool, argsHash, resultCode, latencyMs | `userId+createdAt`, TTL | 90 days TTL | 10 M/yr rolling |
| ai_proposals | ai-tools | userId, kind, payload, validation, status (`pending`,`accepted`,`declined`,`expired`,`rejected_by_rules`), expiresAt, decidedAt | `userId+status`, `expiresAt` | keep (audit) | 100k/yr |
| trainers | coach-marketplace | name, category, rating, reviewsCount, pricePerHour, sessionTypes, location (GeoJSON Point), bio, specialties, links | `category`, `location` 2dsphere, text on name | permanent | < 5k |
| bookings | booking | userId, trainerId, sessionType, requestedSlot, status (`requested`,`accepted`,`declined`,`cancelled`,`completed`) | `userId+createdAt`, `trainerId+requestedSlot` | 3 years | 50k/yr |
| notifications | notifications | userId, type, title, body, readAt, data | `userId+createdAt`, TTL | 90 days TTL | 2 M rolling |
| push_tokens | notifications | userId, token, platform, lastSeenAt | `token` unique | remove when invalid | 15k |
| outbox_events | platform | type, aggregateId, payload, status, attempts, availableAt | `status+availableAt` | 7 days TTL after publish | rolling |
| audit_logs | admin-audit | actorId, actorType (`user`,`ai`,`admin`,`system`), action, target, metadata, ip | `actorId+createdAt`, `target` | 2 years | 10 M/yr |
| consents | admin-audit | userId, kind (`terms`,`privacy`,`health_data`,`marketing`), version, granted, at | `userId+kind` | permanent | 40k |
| data_requests | admin-audit | userId, kind (`export`,`delete`), status | `userId` | 1 year | small |

## 4. Onboarding document shape (canonical)

Stored in `onboarding_responses.answers` and copied to `user_profiles`. Field names
and enums match the frontend `OnboardingPayload` built by
`app/src/features/onboarding/utils/onboardingPayload.ts` (Implemented).

```json
{
  "schemaVersion": 1,
  "displayName": "Asha",
  "fitnessGoal": "lose_weight",
  "gender": "female",
  "birthDate": "2004-03-16",
  "heightCm": 165,
  "weightKg": 70,
  "targetWeightKg": 62,
  "activityLevel": "moderate",
  "experienceLevel": "beginner",
  "workoutLocation": "home",
  "workoutFrequency": "3_4_days",
  "sessionDurationMin": 30,
  "activities": ["running", "yoga"],
  "diet": "eggetarian",
  "allergies": ["peanuts"],
  "allergiesOther": null,
  "healthConditions": ["none"],
  "injuries": ["none"],
  "healthDataConsent": true,
  "country": "IN",
  "timezone": "Asia/Kolkata",
  "language": "en",
  "unitSystem": "metric"
}
```

`$jsonSchema` validation mirrors doc 07 §5 (ranges: heightCm 100–250, weightKg
30–300, targetWeightKg 30–300, age 13–100). Health fields require
`healthDataConsent: true`; otherwise they are stored as `[]`.

## 5. Capacity notes

- Total hot data after year 1 is estimated at under 15 GB, which fits a single
  M30-class Atlas cluster or a 3-node self-hosted replica set.
- `meal_logs`, `ai_messages` and `workout_sessions` are the growth collections;
  they are partition-ready by `userId` if sharding is ever needed (not expected
  under 100k users).
