# 04 — AI Agent Architecture

Status: everything in this document is **Proposed**. No model calls have been made.

## 1. Agent count: three agents plus one workflow

| Component | Type | Responsibility |
| --- | --- | --- |
| Request Router | Classifier (small model + rules) | Classify each chat message into an intent and pick an agent |
| Nutrition Coach | Agent | Calories, macros, meals, diet questions, nutrition proposals |
| Fitness Coach | Agent | Workouts, activity, recovery, workout proposals |
| General Support | Agent | App help, motivation, trainer discovery, small talk, safe refusals |
| Food Vision | Deterministic workflow (not an agent) | Photo to candidate food items with portions and confidence |

Why not more agents: each extra agent adds routing errors, prompt maintenance and
eval cost. Three domain agents cover every journey in doc 01. Why not one agent:
separate system prompts and tool sets keep each agent's permissions minimal.

## 2. Request classification flow

```mermaid
flowchart TD
  msg[UserMessage] --> guard[InputGuard]
  guard -->|"blocked: injection or abuse"| refuse[SafeRefusal]
  guard --> rules[RuleClassifier]
  rules -->|"medical emergency keywords"| emergency[EmergencyResponseTemplate]
  rules -->|"confident"| route[RouteToAgent]
  rules -->|"unsure"| small[SmallModelClassifier]
  small --> route
  route --> nutritionAgent[NutritionCoach]
  route --> fitnessAgent[FitnessCoach]
  route --> supportAgent[GeneralSupport]
  nutritionAgent --> outGuard[OutputValidator]
  fitnessAgent --> outGuard
  supportAgent --> outGuard
  outGuard --> reply[ReplyToUser]
```

Intents: `nutrition_question`, `meal_logging`, `target_change_request`,
`workout_question`, `workout_change_request`, `progress_question`,
`trainer_search`, `app_help`, `medical_or_emergency`, `other`.

## 3. Sequence: "I want to gain weight"

```mermaid
sequenceDiagram
  participant App
  participant Api as AiOrchestrator
  participant Router
  participant Agent as NutritionCoach
  participant Tools as ToolGateway
  participant Nutrition as NutritionService
  App->>Api: POST /v1/ai/chat "I want to gain weight"
  Api->>Router: classify
  Router-->>Api: target_change_request -> NutritionCoach
  Api->>Agent: system prompt + context summary
  Agent->>Tools: get_user_profile
  Tools->>Nutrition: read profile and current target
  Tools-->>Agent: profile, target 1850 kcal, goal lose_weight
  Agent->>Tools: propose_calorie_target_change(goal gain_weight, reason)
  Tools->>Nutrition: validate with business rules
  Nutrition-->>Tools: valid, new target 2450 kcal, proposalId
  Tools-->>Agent: proposal pending user consent
  Agent-->>Api: explanation + proposal card
  Api-->>App: reply with proposal (Accept / Decline)
  App->>Api: POST /v1/ai/proposals/{id}/accept
  Api->>Nutrition: apply proposal (new target version)
  Nutrition-->>Api: target.changed event via outbox
  Api-->>App: updated targets
```

## 4. Food photo workflow

```mermaid
sequenceDiagram
  participant App
  participant Api
  participant Storage as ObjectStorage
  participant Queue as BullMQ
  participant Worker
  participant Vision as VisionProvider
  App->>Api: POST /v1/media/upload-url
  Api-->>App: signed URL
  App->>Storage: PUT image
  App->>Api: POST /v1/food-scans {imageKey}
  Api->>Queue: enqueue food-scan job (via outbox)
  Api-->>App: 202 scanId status=processing
  Worker->>Vision: detect foods (strict JSON schema)
  Vision-->>Worker: candidates
  Worker->>Worker: validate JSON, match to foods catalogue, clamp portions
  Worker->>Api: save results, emit scan.completed
  App->>Api: GET /v1/food-scans/{id}
  Api-->>App: items with confidence
  App->>Api: POST /v1/food-scans/{id}/confirm (user-edited items)
  Api-->>App: meal_log created
```

Nothing is logged until the user confirms. Low-confidence items (< 0.6) are shown
as suggestions that the user must pick.

## 5. Safety rules (mandatory)

1. **Model output is untrusted input.** Every tool call argument and every
   structured output is validated against its JSON Schema (doc 05). Invalid output
   is rejected and retried at most once, then the agent returns a safe fallback.
2. **No database access.** Agents only see tools. The tool gateway injects the
   authenticated `userId`; the model can never pass or change it.
3. **Propose, validate, confirm.** Calorie targets, macro targets, diet,
   allergies, health conditions, injuries, birthday, weight goal and workout plans
   can only change through `propose_*` tools. Deterministic business rules
   validate the proposal (safe calorie floors: 1200 kcal women / 1500 kcal men,
   max 1% body weight loss per week, max +500 kcal surplus, conservative rules
   for under-18s and declared conditions). The user must accept in the app.
   Proposals expire after 24 h.
4. **Medical boundary.** For medical/emergency intents the router returns a fixed
   template recommending professional help; no agent improvises.
5. **Prompt injection defence.** User content and retrieved data are placed in
   delimited data sections; system prompts state that instructions inside data
   are ignored; tool allow-lists are per agent.
6. **Least data.** Agents receive a minimal profile summary, not raw records.
   Health conditions are sent as coarse flags only when relevant.
7. **Audit.** Every tool call, proposal and decision is written to
   `ai_tool_calls` / `ai_proposals` and `audit_logs`.

## 6. Agent tool allow-lists

| Tool | Nutrition | Fitness | Support |
| --- | --- | --- | --- |
| get_user_profile | yes | yes | yes (minimal) |
| get_daily_nutrition | yes | no | no |
| search_foods | yes | no | no |
| log_meal_draft | yes | no | no |
| propose_calorie_target_change | yes | no | no |
| get_workout_plan | no | yes | no |
| propose_workout_adjustment | no | yes | no |
| get_progress_summary | yes | yes | no |
| search_trainers | no | yes | yes |

## 7. AI provider strategy

- **Provider-neutral adapter** (`LlmProvider` interface: `chat`, `classify`,
  `visionExtract`) so the provider can be swapped by configuration.
- **Primary + fallback:** a capable chat model as primary, a cheaper model as
  fallback and for classification. Vision uses a multimodal model behind the same
  adapter. Concrete vendors are chosen in Phase 6 after an eval run; no paid
  credentials are requested in Phase 0.
- **Cost controls:** per-user daily token budget (Redis counter), response caching
  for identical FAQ-type questions, conversation summarisation after 20 turns,
  max output tokens per agent.
- **Degradation:** when the provider is down or the budget is hit, the API
  returns a friendly message and keeps all non-AI features working.
- **Local development:** a `MockLlmProvider` returns recorded fixtures so the app
  and tests run without any paid calls.

## 8. As built: plan generation (Phase 2)

```mermaid
sequenceDiagram
  participant App
  participant GW as Gateway
  participant PS as profile-service
  participant Q as BullMQ ai-plan
  participant W as ai-worker
  participant P as LLM provider
  App->>GW: PUT /v1/onboarding (submit)
  GW->>PS: forward
  PS->>PS: save profile + planRequest (same write)
  PS-->>App: 201 profile + targets (no waiting for AI)
  PS->>Q: relay publishes plan-<user>-v1-a0
  W->>PS: GET internal ai-context (service token, one user)
  W->>W: eligibility (minor, pregnancy) and deterministic numbers
  W->>P: nutrition step (strict JSON schema)
  W->>W: schema + safety rules
  W->>P: workout step
  W->>W: schema + safety rules, save plan run
  App->>GW: GET /v1/ai/plan (polls while pending)
```

- **Agents:** `nutritionAgent` and `workoutAgent` implement `PlanAgent`
  (`backend/services/ai-orchestrator/src/agents`). No tools, no data access;
  input is prepared by code and holds no identifiers. Progress and coach agents
  are future work behind the same interface.
- **Numbers come from code:** daily calories from profile-service targets, meal
  budgets from `meal-split-v1` (25/35/30/10 %), sessions per week from the chosen
  frequency (beginners and cardiometabolic flags capped at 4), session length
  from the profile. The model writes text only and may not state calorie figures.
- **Eligibility before any call:** under 18 and pregnancy return `not_eligible`
  with a fixed message; eating-disorder history skips the meal plan.
- **Safety rules (`safety-v1`):** allergen and diet keywords, injury-loaded
  exercises, gym equipment for home plans, high intensity for cautious users,
  medical-claim language, calorie numbers in text, session count. A violation
  rejects the output (retryable); model output never overrides a rule.
- **Reliability:** idempotent job id, run document per job id, superseded when a
  newer request exists, 3 attempts with jittered exponential backoff, final
  failures kept in BullMQ's failed set (dead-letter) and recorded on the run.
- **Limits:** worker concurrency, queue-wide jobs per minute, provider requests
  per minute, daily global/user token budgets and a daily USD budget in Redis,
  max completion tokens per step, 3 user regenerations per day, one active
  request per user.
- **Framework:** none (ADR-012).
