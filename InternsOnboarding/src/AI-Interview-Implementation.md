# AI Interview / Assessment: Complete Implementation Flow

This document covers only the assessment subsystem. It follows the current implementation in source, including places where prompts, UI copy, and backend guarantees do not completely agree. Paths are relative to `InternsOnboarding/`.

This is a conceptual and navigational guide, not a code listing. It should let an AI understand the assessment's purpose, participants, data flow, ownership, and important rules before asking a developer for context. For exact branches, payload fields, bug diagnosis, or code edits, inspect the referenced source files; do not infer unlisted behavior from this guide. If this file and the deployed function disagree, check both the repository source and the deployed Supabase function version.

### Mental model

The assessment is a server-owned test session presented through a React page. The administrator creates or refreshes a saved question set; the candidate receives only the question they are currently answering; answers are sent to the backend one at a time; the backend persists progress and calculates the result; the admin can review the stored attempt and change its overall score.

Keep these concerns distinct:

- **Question authoring:** Azure OpenAI proposes structured questions using limited candidate profile context. Backend normalization adapts the response to the application's expected shape. AI output is external input, not inherently valid or a guarantee of assessment quality.
- **Candidate interaction:** the browser presents options one at a time for Correct/Incorrect selection and provides a separate Skip question action. The browser does not calculate the assessment score.
- **Attempt state:** the `intern.assessments` record stores the question pool, answer map, status, start/deadline timestamps, and eventual score. The backend uses that record to decide which question is current.
- **Scoring:** the server uses the saved option marks and correctness information to calculate the result. The admin score adjustment is an overall-result override, not a change to individual responses.
- **Authorization:** candidate actions are associated with the authenticated candidate; admin-only actions must pass the Edge Function's admin-role check. A hidden button or protected route is not sufficient authorization.

### How an AI should analyze assessment questions

For an assessment question, trace `AssessmentPage` interaction -> matching export in `assessmentService.js` -> action branch in `assessment-api` -> assessment row reads/writes -> returned candidate/admin view. For an assignment-generation problem, separately trace profile/resume preparation -> prompt/model call -> normalization/fallback -> stored questions -> candidate projection. For a scoring problem, inspect option marks, correctness metadata, the submitted option IDs, question points, and final aggregation. Never assume a prompt instruction is enforced unless backend validation actually checks it.

## 1. Component and service map

| Layer | File | Responsibility |
| --- | --- | --- |
| Candidate entry | `src/pages/Onboarding/PersonalDetailsPage.jsx` | In edit mode, loads assessment status and presents the assessment card/link. |
| Candidate screen | `src/pages/Onboarding/AssessmentPage.jsx` | Loads the current question, starts the attempt, presents options one at a time, displays the countdown, records browser events, and submits. |
| Browser API wrapper | `src/services/assessmentService.js` | Invokes `assessment-api`, parses errors, and exports action-specific helpers. |
| Admin UI | `src/pages/Admin/AdminDashboard.jsx` | Assigns/reassigns, lists, views, and manually adjusts an assessment score. |
| Backend | `supabase/functions/assessment-api/index.ts` | Authenticates requests, owns assessment state, generates questions, enforces the expiry window, and scores MCQs. |
| Persistent state | `intern.assessments` | Stores status, questions/options, answers, start/deadline timestamps, score, total points, and anti-cheat events. |
| Candidate context | `intern.interns` and `intern-resumes` Storage | Supplies declared domains, degree, college, and optional resume text for generation. |
| AI provider | Azure OpenAI Responses API | Generates the assigned core questions and occasional adaptive follow-ups. |

The detailed website route/auth/data overview is in `src/Flow-Explanation.md`.

## 2. End-to-end flow

```mermaid
sequenceDiagram
  actor Admin
  actor Candidate
  participant Dashboard as AdminDashboard
  participant Service as assessmentService.js
  participant API as assessment-api Edge Function
  participant DB as intern.assessments / intern.interns
  participant Azure as Azure OpenAI
  Admin->>Dashboard: Assign or reassign test
  Dashboard->>Service: assignAssessment(internId)
  Service->>API: action=assign
  API->>DB: validate admin; load intern and resume_path
  API->>Azure: Generate 20 core MCQs (up to 3 attempts)
  Azure-->>API: JSON question set
  API->>API: Normalize options/questions; fill pool where possible
  API->>DB: Insert or reset assessment as assigned
  Candidate->>Service: getAssessment()
  Service->>API: action=get
  API->>DB: Resolve candidate by Auth user and read newest eligible assessment
  API-->>Candidate: Safe view of current unanswered question
  Candidate->>Service: startAssessment()
  Service->>API: action=start
  API->>DB: Set in_progress, started_at, expires_at
  loop One question at a time
    Candidate->>Service: answerAssessment(questionId, selectedOptionIds, events, skipQuestion?)
    Service->>API: action=answer
    API->>DB: Validate current question and record answer
    opt Eligible question with a non-skip answer
      API->>Azure: Generate one adaptive follow-up MCQ
      Azure-->>API: Follow-up question
      API->>DB: Insert follow-up and replace final unanswered base question
    end
    API->>DB: Persist answer/events and return next question
  end
  Candidate->>Service: submitAssessment() or answer final question
  Service->>API: action=submit or action=answer
  API->>API: Score MCQs from stored option marks
  API->>DB: Save submitted status, score, totals and timestamps
  Admin->>Service: list/getAdmin/updateAssessmentScore
  Service->>API: admin action
  API->>DB: Authorize admin and read/update result
```

## 3. Browser service contract

`src/services/assessmentService.js` has internal `assessmentRequest(action, payload = {})`:

1. Calls `supabase.functions.invoke("assessment-api", { body: { action, ...payload } })`.
2. If Supabase reports an invocation error, it tries to extract a JSON `message` from `error.context`.
3. If the function returns `success: false`, it throws the returned message.
4. Otherwise it returns the response object.

Exports and action mapping:

| Export | Action | Payload |
| --- | --- | --- |
| `getAssessment()` | `get` | none |
| `getAssessmentAssignmentStatus()` | `assignmentStatus` | none; reports whether the signed-in candidate has an assigned or in-progress assessment |
| `startAssessment()` | `start` | none |
| `expireAssessment()` | `expire` | none |
| `answerAssessment(questionId, answer, antiCheatEvents, skipQuestion)` | `answer` | active question ID, selected option IDs, recent browser events, optional explicit question-skip flag |
| `submitAssessment(questionId, answer, antiCheatEvents)` | `submit` | current question/answer, recent browser events |
| `saveAssessmentAnswers(assessmentId, answers)` | `saveAnswers` | assessment ID and answers object; currently exported but not used by `AssessmentPage` |
| `assignAssessment(internId)` | `assign` | intern row ID |
| `listAssessments()` | `list` | none |
| `getAdminAssessment(assessmentId)` | `getAdmin` | assessment row ID |
| `updateAssessmentScore(assessmentId, score)` | `updateScore` | assessment ID and revised overall score |

## 4. Backend helpers and exact responsibilities

File: `supabase/functions/assessment-api/index.ts`.

### Request/auth helpers

- `response(body, status)`: JSON response with CORS headers.
- `errorMessage(error)`: converts an unknown thrown value into a response-safe message.
- `requireUser(req)`: reads the bearer token, calls Supabase Auth `getUser(token)`, and returns the authenticated user or throws.
- `isAdmin(userId)`: checks `intern.admin_users` for that user ID and `role = admin`.
- `azureResponses(messages, temperature)`: calls the Azure OpenAI Responses API using the server-side `AZURE_OPENAI_API_KEY`, `AZURE_OPENAI_ENDPOINT` (defaults to the Innova endpoint), and `AZURE_OPENAI_MODEL` (defaults to `gpt-4o`).
- `readResponseOutput(response)`: extracts generated text from the Responses API result.

### Resume/profile and question-shape helpers

- `extractResumeText(client, resumePath)`: downloads from `intern-resumes`; uses `pdf-parse` for PDF, `mammoth` for DOCX, and `word-extractor` for DOC. It returns an empty string for a missing path or unsupported extension.
- `candidateProfile(intern, resumeText)`: serializes degree, declared domains, college, and up to 12,000 characters of resume text for model prompts.
- `normalizeMCQOptions(options, fallbackIndex)`: accepts string or object options, removes empty/skip choices, ensures at least four substantive answer options, and caps the result at seven.
- `normalizeAnswerList(answer)`: converts arrays or strings/JSON arrays into a trimmed list of selected option identifiers.
- `normalizeQuestions(questions)`: forces `type: "mcq"`, ensures IDs/category/options, resolves correct answer IDs/text into option correctness flags, and fills `correctAnswers`, legacy `correctAnswer`, and `points` fields.
- `buildFallbackCoreQuestions()`: returns built-in questions if Azure fails core generation after retries.

### Generation and adaptive helpers

- `generateQuestions(intern, resumeText)`: asks Azure OpenAI for 20 intern-level MCQs. The prompt requests 4–7 substantive options per question, no built-in skip option, a 60–70% multi-correct share, per-option numeric marks, and safe candidate-context use. It makes up to three attempts and validates the response before normalization. After repeated failure it returns `buildFallbackCoreQuestions()`.
- `generateFollowUpQuestion(question, selectedAnswers, questions, id)`: asks Azure OpenAI for one short MCQ probing the candidate's selected answer, normalizes it, and tags it with `isFollowUp` and `followsQuestionId`. Generation failures are logged and do not prevent saving the candidate's answer.
- `generateIndependentQuestion(intern, resumeText, existingQuestions, id)`: asks for a non-repeating independent MCQ and normalizes the result.
- `fillQuestionPool(intern, resumeText, questions)`: repeatedly requests independent questions while below `totalQuestions`; stops on the first failed generation and returns at most the configured maximum.

### Candidate-safe response and scoring helpers

- `candidateQuestion(question, answer?)`: removes top-level answer fields and rubric, filters out legacy skip choices, and strips `isCorrect` from candidate-visible option objects.
- `assessmentView(assessment)`: finds the first unanswered stored question, omits the full question and answer collections from the response, adds `currentQuestion`, `questionNumber`, and the configured `totalQuestions` value.
- `scoreMcqQuestion(question, answerValue)`: normalizes selected IDs, totals marks for selected options, totals marks for correct options, and caps the score at the correct-option mark total (or question total as fallback). Incorrect options are expected to carry zero marks in generated data; the implementation totals selected option marks without first checking `isCorrect`.
- `finalizeAssessment(client, assessment, answers, antiCheatEvents)`: totals `question.points`, scores MCQs server-side, and updates status, answers, score, total points, last 20 events, submitted timestamp, and updated timestamp.
- `gradeShortAnswers(...)`: legacy helper still present in the source. Current `normalizeQuestions()` forces MCQ type and `finalizeAssessment()` scores MCQ only; this helper is not called by the active finalization flow.

## 5. Assignment flow: admin to stored assessment

Admin action path:

```text
AdminDashboard.handleAssignAssessment(internId)
  -> assessmentService.assignAssessment(internId)
  -> assessment-api action=assign
  -> requireUser(req)
  -> isAdmin(user.id)
  -> load required intern profile fields by body.internId
  -> extractResumeText(serviceRoleClient, intern.resume_path)
  -> candidateProfile(intern, resumeText)
  -> generateQuestions(intern, resumeText)
  -> fillQuestionPool(intern, resumeText, baseQuestions)
  -> compute total_points
  -> insert a new assessment OR reset the checked existing assigned/in_progress row
  -> response with status=assigned and question_count metadata
```

The reset path clears answers, score, start/expiry/submission timestamps, and anti-cheat events, then writes the newly generated question list. The Edge Function checks admin role before the privileged assignment operation. Question generation is the primary model-dependent latency and runs during assignment; it is not repeated for candidate answers.

Candidate `answer` requests validate and save selected option IDs and events, then return the next candidate-safe question. Skip question sends an explicit `skipQuestion` flag with an empty answer; the server records the question as answered with zero credit. After base questions 4, 8, 12, and 16, a non-skip answer triggers one Azure follow-up generation request. When generation succeeds, the follow-up is inserted immediately after its parent and replaces the last unanswered base question, keeping the assessment at 20 questions and preserving the 20-point scoring total. Candidate lookup requests select only the intern ID and assessment fields needed by this flow and fetch only the latest eligible attempt.

### Question generation contract requested from Azure OpenAI

Core prompt requests:

- exactly 20 core questions;
- every question strictly MCQ, no text box/free-form answer;
- between 4 and 7 substantive answer options per question; no built-in skip option;
- 60–70% of core questions with multiple correct options;
- `options[]` objects with IDs, text, marks, and correctness flags;
- sum of correct option marks as the candidate's possible question credit;
- practical, beginner/intermediate level and candidate-relevant topics;
- no protected-attribute or private-data questions.

The backend retries core generation up to three times if it does not get exactly twenty question objects. Normalization removes legacy skip options, fills the answer list to at least four options if needed, and caps it at seven. The prompt ratio is not independently validated in code. Follow-ups are also not checked against that ratio.

### Actual question shape

```json
{
  "id": "question_id",
  "type": "mcq",
  "category": "sql",
  "prompt": "Question text",
  "options": [
    { "id": "a", "text": "Choice A", "marks": 0.5, "isCorrect": true },
    { "id": "b", "text": "Choice B", "marks": 0, "isCorrect": false }
  ],
  "correctAnswers": ["a"],
  "correctAnswer": "a",
  "points": 0.5
}
```

The candidate sends selected option IDs as an array. `answers` is stored as an object keyed by question ID. Correctness metadata and answer keys remain server-side; candidate projections remove `options[].isCorrect`.

## 6. Candidate screen and answer lifecycle

`src/pages/Onboarding/AssessmentPage.jsx` exports `AssessmentPage()` and owns:

- `assessment`: safe view returned by the API;
- `answer`: selected option IDs for the current question;
- `events`: client-recorded anti-cheat event objects;
- `loading`, `submitting`, and `secondsLeft`;
- `expiryNotified` ref to avoid repeated expiry requests.

Lifecycle:

1. On mount, `getAssessment()` fetches the candidate's current assessment view and initializes the selected answer from `currentQuestion.answer` when present.
2. If status is assigned, the page displays its pre-start state; Start calls `begin()` -> `startAssessment()`.
3. `begin()` stores the API response and initializes the selected option IDs from the current answer list.
4. The question presents one substantive option at a time, showing only its sequence number (not the total option count). Correct/Incorrect records or removes its option ID and advances automatically. Both controls have spacing to reduce accidental clicks.
5. After the last option, selected option text is shown without a review/back control. Save and continue is enabled when at least one option is selected; Skip question can be used at any point and records an empty answer list, earning zero for that question.
6. It stores the returned view, clears recorded events, and prepares the next answer. If backend status is submitted, it navigates to `/registration-success` without registration state.
7. The header places a manual Submit assessment button beside the countdown. After confirmation, `submitEarly()` calls `submitAssessment`; unanswered questions receive no MCQ credit.
8. The countdown derives from returned `expires_at`. When it reaches zero, the client calls `expireAssessment()`; the authenticated backend finalizes saved answers for an in-progress or expired attempt and returns submitted status. Repeating the action for an already submitted attempt is safe. The same finalization runs if the candidate returns to an already expired attempt. Backend answer actions reject expired answers.

Browser events:

- A `visibilitychange` to hidden records `{ type: "tab_hidden", occurredAt }`.
- A document-level paste handler prevents paste and records `paste_blocked`.
- The client retains its latest 20 events; server actions append and retain the latest 20 persisted events.

## 7. Timer, question count, and progression

Backend constants currently include:

- `durationSeconds = 8 * 60` (8 minutes in the Edge Function);
- `totalQuestions = 20`;
- `coreQuestionCount = 20`;
- `maxFollowUps = 4`.

On `start`, the server establishes `started_at` and `expires_at = started_at + durationSeconds`, and returns the assessment view. Existing valid in-progress windows are reused; an assigned, invalid, or elapsed window is initialized/reinitialized by the action logic. Candidate answer/submit paths also check expiration on the server.

Progression is one-question-at-a-time:

- `assessmentView()` returns the first question whose ID has no answer key in stored `answers`.
- `answer` validates that the submitted question ID is exactly that current question.
- After base questions 4, 8, 12, or 16, a non-skip answer may trigger a generated follow-up. It replaces the last unanswered base question so the assessment remains 20 questions.
- At 20 stored answers, `answer` finalizes the assessment.

### Important guarantees and non-guarantees

- `generateQuestions()` requests 20 core questions and has a hard-coded 20-question fallback.
- `fillQuestionPool()` is retained as a defensive extension path, but the core prompt and fallback now target the full 20-question assessment. It stops if an additional generation request returns null.
- `assessmentView()` reports the configured `totalQuestions` (20), not the actual stored question-array length.
- `list` reports `question_count: 20` as metadata, not a count derived from the question array.
- The normal generation and deterministic fallback paths now create 20 questions. If a future change allows the pool to be shortened, the reported metadata should be changed to derive from stored questions.
- The Edge Function and pre-start instructions both use an 8-minute limit. A valid in-progress attempt retains its existing `expires_at` across reloads; changing the configured duration does not reset an attempt that has already started.

## 8. Edge Function action reference

All requests first pass through `requireUser(req)` and use the server-side service-role Supabase client after identity is known. Candidate actions load the intern row for `user.id`; admin-only actions call `isAdmin(user.id)`.

| Action | Caller | Current behavior |
| --- | --- | --- |
| `assign` | Admin | Checks admin role, loads intern, extracts resume text, generates/fills MCQs, creates or resets assignment. |
| `list` | Admin | Lists assessment summaries, reconciles expired in-progress rows, strips question JSON from list response, reports fixed question-count metadata. |
| `getAdmin` | Admin | Reads one full assessment row for admin review. |
| `updateScore` | Admin | Requires non-negative numeric score not above `total_points`, then updates overall score. It does not rescore answers. |
| `saveAnswers` | Candidate | Locates candidate intern and updates answers for the matching in-progress assessment. Exported service helper exists; main candidate page currently uses `answer` instead. |
| `get` | Candidate | Finds the newest assessment with status assigned/in_progress/expired and returns a candidate view. |
| `start` | Candidate | Ensures a valid timer window; sets status/timestamps and returns current question view. |
| `answer` | Candidate | Requires in-progress, validates deadline/current question and answer or explicit skip flag, stores answer/events, may generate and insert a follow-up after eligible non-skip answers, then returns next view or finalizes after 20 answers. |
| `submit` | Candidate | Requires in-progress and not expired, optionally records the current non-empty answer, then finalizes immediately. |
| `expire` | Candidate | Idempotently finalizes saved answers for in-progress/expired attempts and returns submitted status; already-submitted attempts remain submitted. |

Unknown action returns a 400 response. Errors are logged server-side and converted to `{ success: false, message }`.

## 9. Answer scoring and admin review

For each MCQ, `scoreMcqQuestion()`:

1. Converts candidate answer to a set of option IDs.
2. Sums marks from selected options.
3. Sums marks from correct options.
4. Returns the smaller amount, with fallbacks when marks are absent.

Thus two selected correct options with `0.5` marks each yield `1` mark; selecting only one yields `0.5`. Incorrect options are expected to carry zero marks. The current function does not explicitly exclude an option from `selectedMarks` based on `isCorrect`, so generation data should keep incorrect choices at zero marks and scoring should be revisited if that assumption changes.

`finalizeAssessment()` computes total possible marks from each `question.points`, computes MCQ marks on the server, and persists final state. No short-answer grader is used by this path.

Admin review flow:

```text
AdminDashboard loads listAssessments()
  -> admin-api action=list in assessment-api
  -> click View -> getAdminAssessment(assessmentId)
  -> action=getAdmin returns full row including correct options and answers
  -> AssessmentReview displays candidate answers and correctness/marks
  -> updateAssessmentScore(assessmentId, score)
  -> action=updateScore validates range and updates overall score
```

The manual edit changes the overall score only; it does not edit individual candidate answers or per-question scoring records.

## 10. Current caveats to preserve in future debugging

1. **Skip and candidate option projection:** candidate views filter out legacy "I don't know"/skip options and omit `options[].isCorrect`; the separate Skip question action records an empty answer.
2. **Question count metadata:** the configured assessment is 20 questions, and the core/fallback generators target 20. `assessmentView()` and `list` report configured metadata rather than independently counting the stored question array.
3. **Multi-correct ratio is prompt-only:** 60–70% is requested for the 20 core questions, but there is no backend validator enforcing the ratio.
4. **Follow-up latency:** eligible answers require one Azure call before the next question is returned. The call is skipped for skip answers, ineligible questions, and after the four-follow-up cap.
5. **Legacy grader:** `gradeShortAnswers()` remains in `assessment-api/index.ts`, but current generation normalizes all questions to MCQ and current finalization does not call this helper.
6. **Admin sign-in vs role:** `AdminRoute` checks a Supabase session. Each admin action in the function must still enforce the admin role; the route alone is not an authorization boundary.
7. **Shared success route:** successful assessment submission navigates to the registration confirmation page without an assessment-specific router state, so its default copy may describe registration rather than assessment completion.

## 11. Environment and deployment

The assessment Edge Function expects:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SERVICE_ROLE_KEY`
- `AZURE_OPENAI_API_KEY`
- optional `AZURE_OPENAI_ENDPOINT`
- optional `AZURE_OPENAI_MODEL`

The model API key, Supabase client, and service-role secret are server-only within the Edge Function. The candidate UI calls the deployed function through the Supabase client; it does not call the model provider directly.

From `InternsOnboarding/`, relevant commands are:

```powershell
npm run build
npx supabase functions deploy assessment-api
```

A successful frontend build does not type-check the Deno Edge Function. The Supabase CLI function bundling/deployment validates and bundles that function against its Deno imports; use a Deno type-check separately when Deno is available/configured.