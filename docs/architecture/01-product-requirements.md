# 01 — Product Requirements

> Phase 0 document. Status labels used throughout these docs:
> **Implemented** (code exists in this repo), **Proposed** (designed, not built),
> **Tested** (automated tests exist and were run), **Untested** (built but no tests).
> At the time of writing, no backend exists and **no component is Tested**.

## 1. Product summary

FitZen AI is a mobile-first (Expo / React Native) fitness and nutrition app that
combines:

- Personalised calorie and macro targets derived from onboarding answers.
- Meal logging (manual, custom meals, food photo recognition).
- Workout plans, daily activity and progress tracking.
- An AI coach (chat) that explains, motivates and *proposes* plan changes.
- A trainer marketplace ("Get Coach") with trainer profiles and bookings.
- Notifications and reminders.

## 2. Personas

| Persona | Goal | Key needs |
| --- | --- | --- |
| Beginner loser | Lose 5–10 kg | Simple targets, meal logging, encouragement |
| Muscle builder | Gain lean mass | Protein targets, progressive workouts |
| Busy professional | Keep fit | Short sessions, reminders, quick logging (photo) |
| Coach seeker | Work with a human trainer | Discover, compare and book trainers |
| Trainer (later) | Get clients | Profile, availability, bookings |

## 3. Core user journeys

```mermaid
flowchart LR
  signUp[SignUp] --> onboarding[Onboarding]
  onboarding --> targets[CalorieTargets]
  targets --> home[HomeDashboard]
  home --> logMeal[LogMeal]
  home --> scanFood[FoodPhoto]
  home --> workout[WorkoutPlan]
  home --> chat[AiCoachChat]
  home --> coach[GetCoach]
  coach --> trainerProfile[TrainerProfile]
  trainerProfile --> booking[BookCoach]
  chat --> proposal[PlanChangeProposal]
  proposal --> consent[UserConsent]
  consent --> targets
```

| # | Journey | Frontend status | Backend status |
| --- | --- | --- | --- |
| J1 | Sign up / sign in / forgot password + OTP | Implemented (local validation only) | Proposed |
| J2 | Onboarding (18 steps, see doc 07 §5) | Implemented (saved on device) | Proposed |
| J3 | Calorie + macro target calculation | Not implemented (hardcoded 2200 kcal) | Proposed |
| J4 | Meal logging, custom meals | Implemented (seed data + local custom meals) | Proposed |
| J5 | Food photo recognition | Implemented UI with seeded results | Proposed |
| J6 | AI coach chat | Implemented UI with seeded chat | Proposed |
| J7 | Workout plan / daily activity / adaptive plan | Implemented UI with seed data | Proposed |
| J8 | Stats and progress gallery | Implemented UI with seed data | Proposed |
| J9 | Trainer discovery, profile, coach hub, booking | Implemented UI with seed data; booking shows an alert | Proposed |
| J10 | Notifications list, unread count, swipe delete | Implemented (local store) | Proposed |
| J11 | Profile edit, settings | Implemented UI; no save | Proposed |

## 4. Functional requirements

- **FR-1 Auth:** email + password, email OTP for password reset, refresh-token sessions, logout from all devices. Social login is Proposed for a later phase.
- **FR-2 Onboarding:** every field listed in doc 07 §5 must be captured in the app and stored by the backend with identical enum values.
- **FR-3 Targets:** deterministic calorie/macro engine (Mifflin-St Jeor + activity multiplier + goal adjustment) with safe floors. Targets are versioned; only the engine writes them.
- **FR-4 Meals:** log foods by search, custom meal, or photo; daily totals vs target.
- **FR-5 Food photo:** upload image, async recognition, user confirms items and portions before anything is logged.
- **FR-6 AI coach:** answers questions using read-only tools; plan changes are *proposals* that need validation and user consent.
- **FR-7 Workouts:** plan generation from experience, location, frequency, duration and activities; session logging.
- **FR-8 Progress:** weight entries, photos, charts.
- **FR-9 Marketplace:** list/search trainers, trainer profile, session type (in person / online), booking request.
- **FR-10 Notifications:** in-app list, push (later), read/delete.
- **FR-11 Privacy:** data export, account deletion, consent management.

## 5. Non-functional requirements

| Area | Requirement |
| --- | --- |
| Scale | Design target 10,000 registered users, ~3,000 DAU, peak ~60 req/s (doc 09) |
| Latency | p95 < 300 ms for non-AI reads; AI chat first token p95 < 3 s |
| Availability | 99.5% monthly for the API (doc 11) |
| Security | OWASP ASVS L2 baseline; health data treated as sensitive (doc 10) |
| Cost | AI spend capped per user per day; graceful degradation when the cap is hit |
| Mobile | Works offline for viewing cached data; onboarding resumes after app restart |

## 6. Non-goals (for Phases 0–9)

- Medical diagnosis or treatment advice.
- Payments inside the app (booking is a request; payment integration is a later decision).
- Wearable integrations (Proposed for after Phase 9).
- Web app beyond what Expo web gives for free.

## 7. Medical disclaimer (product requirement)

FitZen AI is not a medical device. The app must show a disclaimer during onboarding
(health conditions step) and in AI coach answers that touch on medical topics. Users
who report medical conditions, pregnancy, eating disorders, or who are under 18 get
conservative targets and are encouraged to consult a professional. The AI must never
change calorie targets or medical restrictions on its own (doc 04 §5).
