# 05 — Agent Tool Contracts

Status: **Proposed**. Schemas are JSON Schema draft 2020-12. In code they will be
generated from Zod schemas in `packages/contracts/src/ai-tools/`.

## 1. Rules shared by every tool

- The tool gateway injects `userId` from the authenticated session. **No tool
  schema contains `userId`**; any extra property is rejected
  (`additionalProperties: false`).
- Every input and output is validated. Validation failure returns
  `{ "ok": false, "error": { "code": "INVALID_ARGUMENTS" } }` to the model.
- Tools are either **read-only** or **propose-only**. No tool writes final state.
- Every call is logged to `ai_tool_calls` with latency, result code and a hash of
  the arguments (not raw health data).

| Tool | Kind | Scope | Rate limit (per user) |
| --- | --- | --- | --- |
| get_user_profile | read-only | profile:read | 30/min |
| get_daily_nutrition | read-only | nutrition:read | 30/min |
| search_foods | read-only | foods:read | 30/min |
| log_meal_draft | propose-only | meals:propose | 10/min |
| propose_calorie_target_change | propose-only | targets:propose | 3/day |
| get_workout_plan | read-only | workouts:read | 30/min |
| propose_workout_adjustment | propose-only | workouts:propose | 5/day |
| get_progress_summary | read-only | progress:read | 30/min |
| search_trainers | read-only | trainers:read | 20/min |

## 2. Common output envelope

```json
{
  "$id": "fitzen/tool-result",
  "type": "object",
  "oneOf": [
    {
      "properties": { "ok": { "const": true }, "data": {} },
      "required": ["ok", "data"]
    },
    {
      "properties": {
        "ok": { "const": false },
        "error": {
          "type": "object",
          "properties": {
            "code": { "enum": ["INVALID_ARGUMENTS", "NOT_FOUND", "RATE_LIMITED", "RULE_VIOLATION", "INTERNAL"] },
            "message": { "type": "string", "maxLength": 300 }
          },
          "required": ["code"]
        }
      },
      "required": ["ok", "error"]
    }
  ]
}
```

## 3. Tool schemas

### get_user_profile

```json
{
  "name": "get_user_profile",
  "input": { "type": "object", "properties": {}, "additionalProperties": false },
  "output": {
    "type": "object",
    "properties": {
      "displayName": { "type": "string" },
      "ageYears": { "type": "integer", "minimum": 13, "maximum": 100 },
      "gender": { "enum": ["male", "female", "not_defined"] },
      "heightCm": { "type": "number" },
      "weightKg": { "type": "number" },
      "targetWeightKg": { "type": "number" },
      "fitnessGoal": { "enum": ["lose_weight", "gain_weight", "build_muscle", "keep_fit"] },
      "activityLevel": { "enum": ["sedentary", "light", "moderate", "active", "very_active"] },
      "experienceLevel": { "enum": ["beginner", "intermediate", "advanced"] },
      "diet": { "enum": ["non_vegetarian", "eggetarian", "vegetarian", "vegan", "pescetarian"] },
      "allergies": { "type": "array", "items": { "type": "string" } },
      "hasHealthFlags": { "type": "boolean" },
      "isMinor": { "type": "boolean" },
      "unitSystem": { "enum": ["metric", "imperial"] },
      "language": { "type": "string" },
      "currentTarget": {
        "type": "object",
        "properties": {
          "calories": { "type": "integer" },
          "proteinG": { "type": "integer" },
          "carbsG": { "type": "integer" },
          "fatG": { "type": "integer" },
          "version": { "type": "integer" }
        }
      }
    },
    "additionalProperties": false
  }
}
```

### get_daily_nutrition

```json
{
  "name": "get_daily_nutrition",
  "input": {
    "type": "object",
    "properties": { "date": { "type": "string", "format": "date" } },
    "required": ["date"],
    "additionalProperties": false
  },
  "output": {
    "type": "object",
    "properties": {
      "date": { "type": "string", "format": "date" },
      "consumed": { "$ref": "#/$defs/macros" },
      "target": { "$ref": "#/$defs/macros" },
      "meals": {
        "type": "array",
        "maxItems": 20,
        "items": {
          "type": "object",
          "properties": {
            "mealType": { "enum": ["breakfast", "lunch", "dinner", "snack"] },
            "name": { "type": "string" },
            "calories": { "type": "integer" }
          }
        }
      }
    },
    "$defs": {
      "macros": {
        "type": "object",
        "properties": {
          "calories": { "type": "integer" },
          "proteinG": { "type": "number" },
          "carbsG": { "type": "number" },
          "fatG": { "type": "number" }
        }
      }
    }
  }
}
```

### search_foods

```json
{
  "name": "search_foods",
  "input": {
    "type": "object",
    "properties": {
      "query": { "type": "string", "minLength": 2, "maxLength": 80 },
      "limit": { "type": "integer", "minimum": 1, "maximum": 10, "default": 5 }
    },
    "required": ["query"],
    "additionalProperties": false
  },
  "output": {
    "type": "array",
    "items": {
      "type": "object",
      "properties": {
        "foodId": { "type": "string" },
        "name": { "type": "string" },
        "servingG": { "type": "number" },
        "caloriesPerServing": { "type": "number" },
        "dietTags": { "type": "array", "items": { "type": "string" } },
        "allergens": { "type": "array", "items": { "type": "string" } }
      }
    }
  }
}
```

### log_meal_draft (propose-only)

```json
{
  "name": "log_meal_draft",
  "input": {
    "type": "object",
    "properties": {
      "mealType": { "enum": ["breakfast", "lunch", "dinner", "snack"] },
      "date": { "type": "string", "format": "date" },
      "items": {
        "type": "array",
        "minItems": 1,
        "maxItems": 15,
        "items": {
          "type": "object",
          "properties": {
            "foodId": { "type": "string" },
            "quantityG": { "type": "number", "exclusiveMinimum": 0, "maximum": 2000 }
          },
          "required": ["foodId", "quantityG"],
          "additionalProperties": false
        }
      }
    },
    "required": ["mealType", "date", "items"],
    "additionalProperties": false
  },
  "output": {
    "type": "object",
    "properties": {
      "draftId": { "type": "string" },
      "status": { "const": "pending_user_confirmation" },
      "totalCalories": { "type": "integer" },
      "allergenWarnings": { "type": "array", "items": { "type": "string" } }
    }
  }
}
```

### propose_calorie_target_change (propose-only)

```json
{
  "name": "propose_calorie_target_change",
  "input": {
    "type": "object",
    "properties": {
      "newGoal": { "enum": ["lose_weight", "gain_weight", "build_muscle", "keep_fit"] },
      "newTargetWeightKg": { "type": "number", "minimum": 30, "maximum": 250 },
      "reason": { "type": "string", "minLength": 5, "maxLength": 300 }
    },
    "required": ["reason"],
    "additionalProperties": false
  },
  "output": {
    "type": "object",
    "properties": {
      "proposalId": { "type": "string" },
      "status": { "enum": ["pending_user_consent", "rejected_by_rules"] },
      "current": { "type": "object", "properties": { "calories": { "type": "integer" } } },
      "proposed": {
        "type": "object",
        "properties": {
          "calories": { "type": "integer" },
          "proteinG": { "type": "integer" },
          "carbsG": { "type": "integer" },
          "fatG": { "type": "integer" }
        }
      },
      "ruleViolations": { "type": "array", "items": { "type": "string" } },
      "expiresAt": { "type": "string", "format": "date-time" }
    }
  }
}
```

The model never supplies calorie numbers. The nutrition engine computes them.

### get_workout_plan

```json
{
  "name": "get_workout_plan",
  "input": {
    "type": "object",
    "properties": { "weekStart": { "type": "string", "format": "date" } },
    "additionalProperties": false
  },
  "output": {
    "type": "object",
    "properties": {
      "planId": { "type": "string" },
      "days": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "date": { "type": "string", "format": "date" },
            "title": { "type": "string" },
            "durationMin": { "type": "integer" },
            "completed": { "type": "boolean" }
          }
        }
      }
    }
  }
}
```

### propose_workout_adjustment (propose-only)

```json
{
  "name": "propose_workout_adjustment",
  "input": {
    "type": "object",
    "properties": {
      "change": { "enum": ["easier", "harder", "shorter", "longer", "swap_activity", "rest_day"] },
      "date": { "type": "string", "format": "date" },
      "swapTo": { "type": "string", "maxLength": 40 },
      "reason": { "type": "string", "minLength": 5, "maxLength": 300 }
    },
    "required": ["change", "reason"],
    "additionalProperties": false
  },
  "output": {
    "type": "object",
    "properties": {
      "proposalId": { "type": "string" },
      "status": { "enum": ["pending_user_consent", "rejected_by_rules"] },
      "summary": { "type": "string" }
    }
  }
}
```

### get_progress_summary

```json
{
  "name": "get_progress_summary",
  "input": {
    "type": "object",
    "properties": { "rangeDays": { "enum": [7, 30, 90] } },
    "required": ["rangeDays"],
    "additionalProperties": false
  },
  "output": {
    "type": "object",
    "properties": {
      "startWeightKg": { "type": "number" },
      "currentWeightKg": { "type": "number" },
      "avgDailyCalories": { "type": "integer" },
      "workoutsCompleted": { "type": "integer" },
      "adherencePct": { "type": "number", "minimum": 0, "maximum": 100 }
    }
  }
}
```

### search_trainers

```json
{
  "name": "search_trainers",
  "input": {
    "type": "object",
    "properties": {
      "category": { "enum": ["Yoga", "HIIT", "Strength", "Boxing", "Pilates", "Running"] },
      "sessionType": { "enum": ["in_person", "online"] },
      "maxPricePerHour": { "type": "number", "minimum": 0 },
      "limit": { "type": "integer", "minimum": 1, "maximum": 5, "default": 3 }
    },
    "additionalProperties": false
  },
  "output": {
    "type": "array",
    "items": {
      "type": "object",
      "properties": {
        "trainerId": { "type": "string" },
        "name": { "type": "string" },
        "category": { "type": "string" },
        "rating": { "type": "number" },
        "pricePerHour": { "type": "number" }
      }
    }
  }
}
```

## 4. Food vision structured output (workflow, not a tool)

```json
{
  "$id": "fitzen/food-vision-result",
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "maxItems": 10,
      "items": {
        "type": "object",
        "properties": {
          "label": { "type": "string", "maxLength": 60 },
          "estimatedGrams": { "type": "number", "minimum": 1, "maximum": 1500 },
          "confidence": { "type": "number", "minimum": 0, "maximum": 1 }
        },
        "required": ["label", "estimatedGrams", "confidence"],
        "additionalProperties": false
      }
    },
    "isFood": { "type": "boolean" }
  },
  "required": ["items", "isFood"],
  "additionalProperties": false
}
```

The worker maps labels to `foods` catalogue entries; calories always come from the
catalogue, never from the model.

## 5. Implemented in Phase 2: plan generation contracts

Source of truth: `packages/contracts/src/ai.ts`. No agent tools exist yet;
plan agents receive prepared input and return structured output only.

### 5.1 User context (profile-service → orchestrator)

`GET /internal/v1/users/:userId/ai-context?purpose=plan_generation`, header
`x-service-auth` (ADR-013). Response `AiUserContextSchema`, `contextVersion: 1`:
`profileVersion`, `isMinor`, `ageBand` (13-17, 18-29, 30-44, 45-59, 60+), goal,
experience, location, frequency, session length, activities, diet, allergies
(enum values only), `hasOtherAllergies` (the free-text note is withheld),
injuries, `healthFlags` (pregnancy, eating_disorder_history, cardiometabolic;
empty without consent), language, unit system, and the server-calculated
targets. Never included: name, email, birth date, height, weight, country,
timezone, raw health conditions.

### 5.2 Agent outputs (strict structured output)

- `NutritionAgentOutputSchema`: summary, exactly 4 meals (breakfast, lunch,
  dinner, snack) with title, description, key ingredients; up to 3 tips.
- `WorkoutAgentOutputSchema`: summary; 1–7 sessions (day 1–7, title, focus,
  2–8 exercises with name + prescription, notes); up to 3 safety notes.

The provider receives a JSON schema derived from these Zod schemas with every
property required and `additionalProperties: false`; length limits are checked
by Zod afterwards.

### 5.3 Stored plan and status API

Plans add code-calculated fields: `mealBudgets`, `dailyCalories`,
`splitVersion` (nutrition) and `sessionsPerWeek`, `sessionDurationMin`
(workout). `GET /v1/ai/plan` returns `PlanStatusResponseSchema`
(`status`: none, queued, generating, ready, failed, not_eligible, unavailable;
`provider`: groq, mock or null; `canRegenerate`). `POST /v1/ai/plan/regenerate`
returns 202 with the same shape; 409 while a request is active, 429 after the
daily limit, 404 `PROFILE_NOT_FOUND` before onboarding, 503 `AI_UNAVAILABLE`
when disabled.

### 5.4 Plan ownership (contract for future services)

`plan_runs` in `fitzen_ai` holds **proposals**. When the owning services are
built:

| Service | Will own | Accepts from orchestrator | User action |
| --- | --- | --- | --- |
| nutrition-service | accepted meal plans, meal logs | `POST /internal/v1/users/:userId/meal-plan-proposals` (NutritionPlan + runId + rulesVersion) | accept / reject (ADR-007) |
| workout-service | accepted workout plans, sessions | `POST /internal/v1/users/:userId/workout-plan-proposals` (WorkoutPlan + runId + rulesVersion) | accept / reject |

Both endpoints must be idempotent on `runId`, re-run their own deterministic
validation, and use per-user service tokens like ADR-013. These services do
not exist yet; nothing calls these endpoints today.
