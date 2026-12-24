# Innova Launchpad: Complete Website Flow and Code Map

This is the repository-wide handoff for the current implementation. It describes the live source flow from browser entry through React routes, services, Supabase, Edge Functions, and back to the UI. Paths in this document are relative to `InternsOnboarding/`.

For the assessment subsystem in greater depth, see `src/AI-Interview-Implementation.md`.

This is an explanatory map, not a copy of the source code. It is intended to give an AI or developer a working mental model of the product and where responsibilities live. For questions about exact behavior, errors, or code changes, use the named files as navigation and verify the current implementation before answering. Runtime configuration, database policies, deployed Edge Function versions, and secrets cannot be fully inferred from this document alone.

### How to use this guide when answering code questions

1. Identify which user journey or administrative task the question concerns.
2. Follow that journey through its page/component, service, Edge Function or direct Supabase call, and persisted data described below.
3. Read the relevant source files before asserting exact behavior or proposing a code edit. This document describes responsibilities and relationships, not every branch or implementation detail.
4. Keep browser presentation, browser-side orchestration, service/API transport, server authorization, and database persistence as separate responsibilities. A UI check is not a replacement for a backend authorization or validation check.
5. If source and this guide disagree, current source is the authority. Update the guide after meaningful behavior or architecture changes.

## System mental model

Think of the website as three connected experiences over shared Supabase identity and data:

- **Candidate registration:** Google OAuth identifies the candidate; the onboarding form gathers identity, contact, education, domain interests, and resume; registration is saved against that Auth user.
- **Administrator operations:** an administrator signs in, then uses protected server operations to browse and update intern records, resumes, and assessment assignments/results.
- **Assessment:** an admin assigns a server-stored assessment; the candidate answers one question at a time; server logic owns the deadline and score; admins can inspect and adjust the overall score.

The main architectural boundary is:

```text
React pages/components = presentation and interaction
src/services          = browser-to-Supabase request boundary and payload shaping
Supabase Edge Functions = trusted server-side authorization and privileged operations
Supabase Auth/Postgres/Storage = identity and persistent state
Azure OpenAI/Resend    = external AI generation and email delivery
```

Not every operation follows the same backend path. Candidate intern reads/writes in `internService.js` use the Supabase client directly subject to database policies; admin operations go through `admin-api`; assessment operations go through `assessment-api`; new-registration email goes through `notify-registration`.

### Key concepts and IDs

- **Auth user:** Supabase identity returned by authentication. It is not the same identifier as an intern table row.
- **Intern row:** a candidate's application/profile in `intern.interns`; its `id` is used by admin and assessment assignment operations. Its `user_id` links back to the Auth user.
- **Assessment row:** one candidate's stored test attempt in `intern.assessments`; its `intern_id` points at the intern row, not directly at the Auth user.
- **Resume path:** a Storage object key persisted on the intern row. Browser display, admin signed download, and assessment text extraction are separate uses of that object.
- **Candidate vs admin authority:** a browser route decides what to show; backend identity and role checks decide what data/actions are allowed.
- **Router state:** short-lived navigation context (such as fresh registration or success details), not durable application data. Refreshing/directly opening a route may lose it.

### State ownership

- The onboarding page owns the multi-screen registration form and derives whether the user is creating or editing a profile.
- The assessment page owns only the current interaction state (selected option IDs, current one-at-a-time option, timer display, and recent browser events). The persisted question set, accepted answer order, expiry timestamp, and score are server-side.
- The admin dashboard owns the currently displayed table/analytics and invokes service operations for durable changes.
- Supabase persists cross-session records. React component state and router state do not.

## 1. Application overview

### Stack and boundaries

- React 19, React Router DOM 7, Vite, Tailwind CSS.
- Supabase Auth provides candidate Google OAuth and administrator password sessions.
- Supabase Postgres stores intern, administrator, and assessment records in schema `intern`.
- Supabase Storage stores candidate resumes in bucket `intern-resumes`.
- Supabase Edge Functions provide privileged admin operations, assessment operations, and registration email notifications.
- Azure OpenAI generates assessment questions; Resend sends new-registration notifications.
- The browser uses the Supabase anon key only. The service-role key and third-party API keys belong in Edge Function secrets, never in Vite variables.

### Main flow

```mermaid
flowchart TD
  Browser[Browser] --> Main[src/main.jsx]
  Main --> App[src/App.jsx and React Router]
  App --> Layout[src/layouts/MainLayout.jsx]
  Layout --> Landing[/ landing /]
  Landing --> OAuth[/onboarding and Google OAuth/]
  OAuth --> Verify[Identity verification]
  Verify --> Details[Personal details and resume]
  Details --> InternService[src/services/internService.js]
  InternService --> DB[(intern.interns)]
  InternService --> Storage[(intern-resumes Storage)]
  InternService --> Notify[notify-registration Edge Function]
  Details --> AssessmentEntry[/assessment when assigned/]
  Admin[Admin login and dashboard] --> AdminService[src/services/adminService.js]
  Admin --> AssessmentService[src/services/assessmentService.js]
  AdminService --> AdminAPI[admin-api Edge Function]
  AssessmentService --> AssessmentAPI[assessment-api Edge Function]
  AssessmentAPI --> Azure[Azure OpenAI question generation]
  AdminAPI --> DB
  AssessmentAPI --> DB
  AssessmentAPI --> Storage
  Notify --> Resend[Resend]
```

## 2. Startup, routing, and shared layout

### `src/main.jsx`

- Imports global CSS and the date-picker stylesheet.
- Mounts `<App />` inside React `StrictMode`.
- Mounts Sonner's global toast `<Toaster />`.

### `src/App.jsx`

`App()` creates the `BrowserRouter` and route table, placing the application routes under `MainLayout`:

| Route | Page | Purpose |
| --- | --- | --- |
| `/` | `src/pages/LandingPage.jsx` | Public start/register/login choices |
| `/onboarding` | `src/pages/Onboarding/OnboardingPage.jsx` | OAuth state, verification, registration/edit form |
| `/registration-success` | `src/pages/Onboarding/RegistrationSuccessPage.jsx` | Registration confirmation screen |
| `/assessment` | `src/pages/Onboarding/AssessmentPage.jsx` | Candidate MCQ assessment |
| `/admin/login` | `src/pages/Admin/AdminLoginPage.jsx` | Admin sign-in page |
| `/admin/dashboard` | `src/pages/Admin/AdminDashboard.jsx` | Admin registration and assessment dashboard |
| `/admin/intern/:userId` | `src/pages/Admin/AdminInternPage.jsx` | Admin intern detail/edit page |
| `*` | `LandingPage` | Unknown route fallback |

The dashboard and intern detail routes are nested inside `AdminRoute`. Candidate and assessment routes are not blocked by a React route guard; their backend requests require a valid Supabase access token and resolve the candidate by its authenticated user ID.

### `src/layouts/MainLayout.jsx`

Renders the shared `HeroBackground`, sticky `NavBar`, and React Router `<Outlet />`. The outlet is the route content area. Modal layers inside route content may need a portal to escape its stacking/overflow context.

### Shared presentation and helpers

- `src/index.css`: global theme and Tailwind/import styling.
- `src/lib/utils.js`: shared `cn` class-name helper.
- `src/components/NavBar.jsx`: global home/register navigation.
- `src/components/HeroBackground.jsx`: shared background layer.
- `src/components/HeroIllustration.jsx` and `src/assets/hero-onboarding.png`: landing visual.
- `src/components/ui/`: shared button, calendar, card, command, dialog, input, label, popover, select, separator, and textarea primitives.
- `src/components/FloatingInput.jsx`, `DatePickerField.jsx`, and `StudentIdInput.jsx`: shared onboarding controls.
- `src/data/sections.js`: verification/sidebar step metadata.
- `src/utils/validations.js`: field validators consumed by candidate and admin forms.

## 3. Candidate entry and onboarding

### Landing page

`src/pages/LandingPage.jsx` exports `LandingPage()`:

- `handleStartRegistration()` attempts to sign out any previous Supabase session and navigates to `/onboarding` with router state `{ freshRegistration: true }`.
- `handleLogin()` signs out the previous session and navigates with `{ forceGoogleLogin: true }`.
- The admin link navigates to `/admin/login`.

The sign-out before either candidate flow prevents a previous account from silently being reused.

### Onboarding state owner

`src/pages/Onboarding/OnboardingPage.jsx` exports `OnboardingPage()` and owns form state, auth synchronization, validation, loading, and edit mode. It composes the three screen components:

1. `EmailVerificationPage` for Google account connection.
2. `VerificationPage` for Student ID, DOB, first name, and last name.
3. `PersonalDetailsPage` for contact, education, domain interests, and resume.

The step state currently initializes to `2`, while the screen labels represent the full four-stage journey (landing is treated as stage one). The screens rendered are the three components above.

Key handlers/state transitions:

- `updateFormData(data)`: merges new fields into the current form object.
- `handleChange(field, value)`: updates one field, marks it touched, and runs its validator when present.
- `handleResumeChange(file, error)`: stores a selected resume and its validation error.
- `loadExistingRegistration()`: calls `getInternByUser()`. If a row exists it sets edit mode, loads stored fields, and gets an existing resume URL.
- `validateVerificationPage()`: validates student ID, DOB, first and last name.
- `validatePersonalDetails()`: validates contact, education, domain, email, and resume. The form requires a new resume for first-time registration; edit mode does not require replacement.
- `handleContinue()`: validates identity fields before moving to the personal-details screen.
- `handleRegister()`: requires a verified email, validates the personal form, normalizes selected domains, calls `createIntern(payload)`, and navigates to `/registration-success` with email/time/action state.
- Auth synchronization reads the current Supabase user and subscribes to `onAuthStateChange`; `SIGNED_IN` and `TOKEN_REFRESHED` populate email and mark it verified.
- When `emailVerified` becomes true, an effect calls `loadExistingRegistration()` to select new-registration versus edit mode.
- Fresh-registration router state clears email/verification state and signs out any prior session.

### Google OAuth

`src/pages/Onboarding/EmailVerificationPage.jsx`:

- `handleGoogleSignIn()` calls `supabase.auth.signInWithOAuth({ provider: "google" })`.
- `redirectTo` is `${window.location.origin}/onboarding`; local and deployed origins share this code.
- On return, the Supabase client detects the auth URL session (`detectSessionInUrl: true` in `src/lib/supabase.js`). `OnboardingPage` reads the user and auth-state event, updates verification state, and the page offers Continue.

Local Vite is configured for port `3000` in `vite.config.js`. Supabase Auth must allow the exact local callback origin/path and the production callback path. Google's provider callback remains the Supabase Auth callback URL, not the application URL.

### Verification and personal details screens

- `src/pages/Onboarding/VerificationPage.jsx`: identity fields, edit-mode disabled fields, sidebar, and Continue/Back controls. The parent performs validation.
- `src/pages/Onboarding/PersonalDetailsPage.jsx`: normalizes old singular-domain values to `domains[]`, renders form sections, and delegates save to the parent. In edit mode it checks for an assessment and can expose the assessment link.
- `src/components/SidebarNav.jsx`: onboarding navigation/assessment card.
- `src/components/personal-details/PersonalInfoSection.jsx`: candidate name fields.
- `src/components/personal-details/ContactSection.jsx`: phone and LinkedIn.
- `src/components/personal-details/EducationSection.jsx`: institution, degree, graduation year, and domain interests.
- `src/components/personal-details/ResumeSection.jsx` and `ResumeUploadCard.jsx`: resume selection and existing-resume display.
- `src/components/personal-details/FooterActions.jsx`: Back and Register/Update actions.

`src/utils/validations.js` exports `validators`, a field-keyed validator object. It covers required identity/contact/education values, phone and LinkedIn format, allowed domain values, email format, and resume validation.

## 4. Registration persistence and notification

### Browser client

`src/lib/supabase.js` creates and exports the singleton Supabase client using:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Auth persistence, token refresh, and URL-session detection are enabled. Never place a service-role key in `VITE_*` configuration.

### `src/services/internService.js`

Exports:

- `createIntern(formData)`: requires the current Auth user; loads an existing row; normalizes domain interests; validates resume extension/size; uploads a new resume when selected; upserts `intern.interns` on `user_id`; preserves existing `resume_path` if no replacement is uploaded; invokes notification only on a new registration; returns the saved row.
- `getInternByUser()`: fetches the authenticated user's row from `intern.interns`.
- `getResumePublicUrl(resumePath)`: asks Storage for the public URL used to display an existing resume.

Upload key format is `<auth-user-id>/<uuid>-<sanitized-file-name>`. Allowed extensions in this service are PDF, DOC, and DOCX, with a 10 MB maximum. Compare this with the UI validator: `src/utils/validations.js` currently checks a 5 MB maximum despite its error text saying 10 MB. This is a source-level mismatch.

### Database and storage writes

The candidate save path is:

```text
PersonalDetailsPage submit
  -> OnboardingPage.handleRegister()
  -> internService.createIntern(formData)
  -> supabase.auth.getUser()
  -> optional resume upload to Storage/intern-resumes
  -> upsert intern.interns by user_id
  -> for a new row only: invoke notify-registration
  -> navigate to /registration-success
```

The main tables referred to by current source are:

- `intern.interns`: candidate identity, contact, education, domains, status, comment, resume path, ownership, and timestamps.
- `intern.admin_users`: admin identity/role lookup.
- `intern.assessments`: assessment status, questions/answers JSON, timer timestamps, scores, and anti-cheat events.
- `intern.notification_recipients`: active registration-notification recipients.

### Notification Edge Function

`src/services/internService.js` invokes `notify-registration` using `FormData` only for a new registration. `supabase/functions/notify-registration/index.ts`:

1. Handles CORS preflight.
2. Reads candidate fields and optional resume attachment from FormData.
3. Parses `domains` as JSON, with a plain-string compatibility fallback.
4. Loads active recipient emails from `intern.notification_recipients` with a service-role client.
5. Converts a resume attachment to base64 when supplied.
6. Sends the notification through Resend.

Required server secrets include `RESEND_API_KEY`, `SUPABASE_URL`, and `SERVICE_ROLE_KEY`. Notification failure is logged and does not undo the successful database upsert.

### Confirmation screen

`src/pages/Onboarding/RegistrationSuccessPage.jsx` displays registered/updated state passed by the onboarding router navigation. When opened without navigation state it uses generic fallback text and the current time; assessment completion currently navigates here without registration-specific state.

## 5. Administrator flows

### Authentication boundary

- `src/pages/Admin/AdminLoginPage.jsx` renders `AdminLoginForm`.
- `src/components/admin/AdminLoginForm.jsx` currently calls `supabase.auth.signInWithPassword()` and navigates to `/admin/dashboard` on successful Auth login.
- `src/Routes/AdminRoute.jsx` calls `isAdminLoggedIn()` and gates routes based on session presence only. It does not establish the admin role.
- `src/utils/adminAuth.js` exports `loginAdmin`, `isAdminLoggedIn`, `getAdminSession`, and `logoutAdmin`. `loginAdmin()` performs an `admin-api` `getCurrentAdmin` check and signs out if unauthorized, but the current `AdminLoginForm` does not call this helper.
- The authoritative role check is performed server-side in `admin-api` for each request. A valid Supabase session alone is not admin authorization.

### `src/services/adminService.js`

Internal `adminRequest(action, payload)` requires an active session, invokes `admin-api` with `{ action, ...payload }`, and checks both Edge Function errors and the returned `success` field.

Exports include:

- `getInterns()` -> `listInterns`.
- `getResumeDownloadUrl(userId)` -> `downloadResume`.
- `getIntern(userId)` -> `getIntern`.
- `updateIntern(userId, formData)` -> `updateIntern`, normalizing domains and status.
- `updateInternComment(userId, comment)` -> `updateComment`.
- `updateStatus(userId, status)` -> `updateStatus`.
- `deleteIntern(userId)` -> `deleteIntern`.
- `updateInternStatus(id, status)` -> alias for `updateStatus`.

`src/services/adminDashboardService.js` is an older commented-out implementation; it is not the active dashboard data path.

### `admin-api` Edge Function

Entry point: `supabase/functions/admin-api/index.ts`.

Request flow:

1. Handle OPTIONS/CORS.
2. Require `Authorization: Bearer ...`.
3. Validate the access token with Supabase Auth `getUser()`.
4. Load the matching `intern.admin_users` row using the service-role client; require `role === "admin"`.
5. Dispatch the body `action`.

Current action switch includes `getCurrentAdmin`, `listInterns`, `downloadResume`, `getIntern`, `updateIntern`, `updateStatus`, `updateComment`, and `deleteIntern`. Resume downloads are returned as signed URLs with a 60-second lifetime. The service-role client is used only in this trusted Edge Function.

### Dashboard and intern detail

`src/pages/Admin/AdminDashboard.jsx` loads `getInterns()` and `listAssessments()` via `Promise.allSettled()`, computes registration counts, and wires:

- status changes to `updateInternStatus()`;
- inline comments to `updateInternComment()`;
- resume view/download to `getResumeDownloadUrl()`;
- assessment assign/reassign to `assignAssessment()`;
- assessment review to `getAdminAssessment()`;
- manual score changes to `updateAssessmentScore()`.

It renders `src/components/admin/RegistrationAnalytics.jsx` and `InternTable.jsx`. The review dialog portals to `document.body` so it is above the sticky header; its answer list scrolls independently.

`src/components/admin/InternTable.jsx` uses TanStack React Table for filtering and pagination. `src/components/admin/RegistrationAnalytics.jsx` renders counts calculated by the dashboard.

`src/pages/Admin/AdminInternPage.jsx` reads the `userId` route parameter, loads a single row using `getIntern()`, validates editable fields, and saves through `updateIntern()`.

## 6. Assessment subsystem pointer

Assessment is a separate end-to-end path with its own service and Edge Function:

```text
AdminDashboard
  -> assessmentService.assignAssessment(internId)
  -> assessment-api action assign
  -> resume extraction + Azure OpenAI generation (20 questions) + normalization (4-7 substantive options)
  -> intern.assessments

PersonalDetailsPage assessment card
  -> /assessment
  -> assessmentService get/start/answer/submit/expire
  -> assessment-api validates candidate and attempt state
  -> candidate sees one option at a time; Correct/Incorrect advances, Skip question records no answer
  -> occasional follow-up generation after eligible answers (maximum four, within the 20-question total)
  -> server scores submitted MCQs; timeout action finalizes saved answers
  -> AdminDashboard list/review/manual score adjustment
```

The candidate can submit manually from the header beside the timer or continue using Save and continue. The option review shows selected options only; there is no Back/Review options control.

The detailed function catalog, question schema, timer rules, scoring, and implementation caveats live in `src/AI-Interview-Implementation.md`.

## 7. Edge Functions and deployment configuration

Source Edge Function folders currently present:

- `supabase/functions/admin-api/index.ts`
- `supabase/functions/assessment-api/index.ts`
- `supabase/functions/notify-registration/index.ts`

`supabase/config.toml` also contains entries for legacy function names (`admin-login`, `admin-verify`, `validate-admin`, `list-interns`) whose source folders are not present in the current workspace tree. Do not treat those configured legacy names as active deployable source without checking/reconciling configuration.

Local Vite development uses port 3000 and `strictPort` in `vite.config.js`. Typical project commands from `InternsOnboarding/`:

```powershell
npm run dev
npm run lint
npm run build
npx supabase functions deploy admin-api
npx supabase functions deploy assessment-api
npx supabase functions deploy notify-registration
```

Frontend environment variables:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Edge Function secrets used by source:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SERVICE_ROLE_KEY`
- `AZURE_OPENAI_API_KEY` for assessment generation; optional `AZURE_OPENAI_ENDPOINT` and `AZURE_OPENAI_MODEL`
- `RESEND_API_KEY` for notification email

Production SPA hosting must rewrite client-side routes such as `/onboarding`, `/assessment`, and `/admin/dashboard` to the Vite entry HTML. Supabase Auth's allowlist must include the precise local and production OAuth redirect URLs.

## 8. High-signal source caveats

These are current code facts, not intended behavior:

- `AdminLoginForm` uses password Auth directly; the frontend route only checks for a session. Admin authorization is enforced by `admin-api` on requests.
- The resume size validator in `src/utils/validations.js` uses 5 MB, while `internService.js` accepts up to 10 MB.
- The assessment has an 8-minute limit in both the Edge Function and candidate instructions. The live countdown follows the server-provided deadline, and a valid in-progress attempt retains its existing deadline across reloads.
- The candidate assessment UI presents one substantive answer option at a time with Correct/Incorrect actions, a separate Skip question action, selected-option review without a revisit button, and a manual Submit assessment button beside the timer.
- The backend normalizes each question to 4-7 substantive answer options, generates 20 core questions, and may replace a remaining base question with one of up to four generated follow-ups.
- Assessment docs and implementation have evolved; consult `src/AI-Interview-Implementation.md` and the current Edge Function before assuming constraints are enforced.
- Storage has both a public URL helper for existing candidate resumes and a signed URL admin download path. Review bucket policy and privacy expectations before changing either.
- `RegistrationSuccessPage` is reused after assessment submission, but assessment navigation does not pass registration-specific state.

## 9. Debugging data flow efficiently

For a UI/API issue, trace in this order:

1. `src/App.jsx` route and the page component owning the screen.
2. Component handler and local state transition.
3. Matching service function in `src/services/` and exact action payload.
4. Supabase function name configured/invoked by that service.
5. Edge Function auth/authorization, action branch, and database/storage query.
6. Relevant `intern` table, RLS, Storage policy, or Edge Function secret.
7. Browser origin and Supabase Auth redirect allowlist for OAuth issues.

Never add or expose service-role keys, Azure OpenAI keys, Resend keys, OAuth secrets, access tokens, or refresh tokens in browser code or documentation.