# FitZen AI phases

This file lists every phase, what is already built, and what each later phase will implement.

Status labels:

- **Done** means the code for that phase is in the repo and wired.
- **Partial** means part of the phase is delivered and part is still open.
- **Next** means this is the phase to build now.
- **Later** means the phase waits until the ones before it are done.
- **Future** means the phase is planned and is not the current work.

Completed phases are wired. They are not all perfectly finished. Water drunk stays at 0, steps stay at 0, and the AI meal plan cannot be accepted yet. This status follows the current code. It is not a new phone check.

The older roadmap in [architecture/14-implementation-roadmap.md](architecture/14-implementation-roadmap.md) still says nutrition-service is next. Nutrition and social are already delivered. Use this file for the current order.

## User journey today

1. Sign in with phone OTP or Google.
2. Finish onboarding. The profile is saved in MongoDB.
3. Profile service calculates kcal, macros, and the water goal from those answers. The LLM does not calculate kcal.
4. The AI orchestrator uses those targets to propose meals and workouts.
5. Home shows the meal plan. Meal log saves food, and Home shows kcal eaten.
6. Home shows the water goal as glasses. Glasses drunk are not saved yet.

Twilio verification texts use the name Vybe.

## Completed phases

### Phase 0 — Architecture

**Status:** Done

The product, service, API, security, and roadmap documents are in [architecture/](architecture/).

### Phase 1 — Auth, onboarding, profile, and targets

**Status:** Done

- Gateway, auth-service, auth worker, and profile-service.
- Phone OTP and Google sign-in. Email auth remains on the backend. The app login screen uses phone and Google.
- Onboarding draft and submit. Home opens only after the server saves the profile.
- Profile, edit profile, and avatar.
- Daily kcal, macros, and water target from the onboarding fields.
- Twilio Verify SMS friendly name is Vybe.

**Still open on this phase**

- Production email sending needs a real mail provider.
- A session survives restart only when the native SecureStore module is in the build.

Report: [reports/PHASE_1_AUTH_ONBOARDING_REPORT.md](reports/PHASE_1_AUTH_ONBOARDING_REPORT.md)

### Phase 2 — Profile, Home, and AI plans

**Status:** Done

- Home and Profile read `GET /v1/profile`.
- Finishing onboarding queues a plan request.
- The orchestrator proposes a meal plan and a workout plan from the stored profile and targets.
- Home shows plan status, planned meals, and the daily routine from that proposal.
- Help chat uses the help agents.

**Still open on this phase**

- The plan is a proposal. The user cannot accept or reject it yet.
- Workout screens do not use the AI workout proposal. They still use sample plans.
- A live provider quality check is separate from this wiring.

Report: [reports/PHASE_2_PROFILE_HOME_AI_REPORT.md](reports/PHASE_2_PROFILE_HOME_AI_REPORT.md)

### Phase 3 — Nutrition, social, and help

**Status:** Partial

Delivered:

- nutrition-service: day log, recent, liked, history, favorites, and food search.
- Meal log saves and deletes food through the API. Home eaten kcal reads that log.
- AI food estimate, meal and recipe suggestions, and food photos.
- social-service: posts, likes, comments, and follow API.
- Profile feed uses the social API.

Still open, and moved to the phases below:

- Accepting the AI meal plan.
- Water glasses drunk.
- workout-service and saved workout sessions.

The follow API exists. The app has no follow button yet.

## Pending phases

### Phase 4 — Daily food and water loop

**Status:** Next

- Save water glasses for the local day in nutrition-service.
- Home water card shows glasses drunk against the profile target. One tap adds one glass.
- Let the user accept the current AI meal plan. The accepted plan stays after reload.
- Keep kcal and water targets in profile-service.

Join as Coach stays out of this phase.

### Phase 5 — Workout records

**Status:** Later

- Add workout-service.
- Save the accepted workout plan and completed sessions.
- Wire Workout, workout detail, exercise session, and Daily activity to that API.
- Home burned kcal can then use real sessions.

### Phase 6 — Stats and progress

**Status:** Later

- Weight log and progress photos.
- Streaks and charts from the nutrition and workout logs.
- Stats screen reads that data instead of sample stats.

### Phase 7 — AI Coach chat

**Status:** Later

- Replace the seed chat on the AI Coach tab.
- Router plus nutrition and fitness coach agents, with read-only tools for targets, food log, plan, and workouts.
- Plan changes stay proposals until the user accepts them.

### Phase 8 — Food scan

**Status:** Later

- Scanner photo goes to food recognition.
- The user confirms the foods and portions.
- Nothing is logged until that confirmation.

### Phase 9 — Join as Coach

**Status:** Future

- Replace the Coming soon screen with coach signup.
- Coach profile, marketplace listing, and booking request.
- Notifications for booking and reminders.
- No in-app payment in this phase.

### Phase 10 — Launch hardening

**Status:** Later

- Merge the Food tab into the meal log and remove leftover sample screens.
- Privacy export and account delete.
- Load and security checks, then store builds.

## Screens still on sample or local data

- Workout plan, workout detail, and exercise session.
- Daily activity.
- Food tab timeline and local custom meals. Meal log is the screen with real food data.
- Stats and progress gallery.
- AI Coach chat.
- Food scanner results.
- Get Coach, trainer profiles, and booking.
- Join as Coach, which shows Coming soon.
- Notifications.

## Phase order

```mermaid
flowchart LR
  p0[Phase0Architecture]
  p1[Phase1AuthOnboarding]
  p2[Phase2ProfileAiPlans]
  p3[Phase3NutritionSocial]
  p4[Phase4FoodAndWater]
  p5[Phase5Workouts]
  p6[Phase6Stats]
  p7[Phase7AiCoachChat]
  p8[Phase8FoodScan]
  p9[Phase9JoinAsCoach]
  p10[Phase10Launch]

  p0 --> p1 --> p2 --> p3 --> p4 --> p5 --> p6 --> p7 --> p8 --> p9 --> p10
```
