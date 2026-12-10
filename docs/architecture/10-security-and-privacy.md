# 10 — Security and Privacy

Status: **Proposed**. Baseline: OWASP ASVS Level 2 and OWASP Mobile Top 10.

## 1. Authentication and sessions

- Passwords hashed with **argon2id**; minimum 8 characters, breached-password
  check (k-anonymity API) in a later phase.
- Access token: JWT (EdDSA or RS256), 15 min, claims `sub`, `roles`, `sid`.
- Refresh token: opaque random 256-bit, stored hashed in `sessions`, 30 days,
  **rotated on every use** with reuse detection (reuse revokes the whole session
  family).
- OTP: 4-digit (matches current UI), 10 min expiry, 5 attempts, hashed, rate
  limited per email and IP. Moving to 6 digits is recommended (risk R-7).
- On device: tokens in `expo-secure-store` (Keychain / Keystore). Never in
  AsyncStorage.

## 2. Authorisation

- Roles: `user`, `trainer`, `admin`, `support`.
- Every repository method takes `userId` from the request context; there is no
  "get by id" without ownership check.
- Admin endpoints on a separate router with mandatory MFA and IP allow-list.

## 3. Input and output handling

- Every request body, query and param validated with Zod (`packages/contracts`).
- Mongo operators stripped from user input (`sanitize-filter`), no `$where`.
- Upload URLs are pre-signed, size limited (5 MB), content-type checked, images
  re-encoded server-side to strip EXIF/GPS data.
- Security headers via `helmet`; CORS limited to known origins (web only).

## 4. AI-specific security

| Threat | Control |
| --- | --- |
| Prompt injection via chat or food names | Delimited data sections, instruction hierarchy, tool allow-lists per agent (doc 04 §6) |
| Model tries to access other users' data | `userId` injected by the gateway; not in tool schemas |
| Model output used unsafely | JSON Schema validation, numeric clamping, calories computed by the engine only |
| Unauthorised profile/target changes | Propose → validate → user consent (doc 04 §5) |
| Data exfiltration through the provider | Minimal context, no email/phone in prompts, provider with no-training data terms |
| Cost abuse | Per-user token budget and rate limits |
| Harmful advice | Medical intent templates, safe calorie floors, eval suite (doc 12) |

## 5. Data classification

| Class | Examples | Controls |
| --- | --- | --- |
| Sensitive health | health conditions, injuries, pregnancy, weight history, progress photos | Explicit consent (`healthDataConsent`), field-level encryption (MongoDB CSFLE or app-level AES-GCM) for conditions/injuries, excluded from logs |
| Personal | name, email, phone, birth date, location | Encrypted at rest (storage-level), masked in logs |
| Behavioural | meals, workouts, chats | Encrypted at rest, retention limits (doc 06) |
| Public | trainer profiles | — |

## 6. Privacy rights (GDPR and India DPDP Act 2023)

- **Consent records** in `consents` with version and timestamp; health data needs
  its own consent; withdrawal deletes the health fields.
- **Export:** `POST /privacy/export` builds a JSON + images archive within 7 days
  (target 24 h).
- **Deletion:** `POST /privacy/delete-account` disables the account immediately,
  hard-deletes all user data after a 30-day grace period, including object
  storage and AI conversations; audit logs keep a pseudonymous id only.
- **Data minimisation:** AI tool outputs contain coarse flags, not raw records.
- **Residency:** choose a hosting region close to the main user base (India
  region if most users are in India); documented in ADR-010.

## 7. Minors

- Under 13: onboarding is blocked (**Implemented** in the birthday screen).
- 13–17: `isMinor = true`; the app shows a notice (**Implemented**); the backend
  (**Proposed**) applies conservative rules: no calorie deficit beyond
  maintenance −10%, no weight-loss goal proposals by the AI, no marketing,
  trainer bookings require guardian confirmation.

## 8. Secrets and supply chain

- Secrets in the hosting provider's secret manager; never in the repo or in
  `app.json`. The app only receives public config (`EXPO_PUBLIC_API_URL`).
- Dependabot/Renovate, `npm audit` in CI, lockfile enforced.
- Logs never contain tokens, passwords, OTPs or health fields (redaction list in
  the logger).
