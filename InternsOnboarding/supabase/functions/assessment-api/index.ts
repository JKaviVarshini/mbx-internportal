/// <reference path="../deno-globals.d.ts" />

import { createClient } from "jsr:@supabase/supabase-js@2";
import pdfParse from "npm:pdf-parse@1.1.1";
import mammoth from "npm:mammoth@1.12.3";
import WordExtractor from "npm:word-extractor@1.0.4";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
const serviceRoleKey = Deno.env.get("SERVICE_ROLE_KEY")!;
const azureOpenAiApiKey = Deno.env.get("AZURE_OPENAI_API_KEY");
const azureOpenAiEndpoint =
  Deno.env.get("AZURE_OPENAI_ENDPOINT") ||
  "https://innova-da-llm-foundry.services.ai.azure.com/openai/v1";
const model = Deno.env.get("AZURE_OPENAI_MODEL") || "gpt-4o";
const durationSeconds = 10.3 * 60;
const totalQuestions = 20;
const coreQuestionCount = 20;
const maxFollowUps = 4;
const minimumAnswerOptions = 4;
const maximumAnswerOptions = 7;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function response(body: unknown, status = 200) {
  return Response.json(body, { status, headers: corsHeaders });
}

function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (error && typeof error === "object") {
    const details = error as Record<string, unknown>;
    return String(
      details.message ||
        details.error_description ||
        details.error ||
        JSON.stringify(error)
    );
  }
  return "Assessment request failed.";
}

async function requireUser(req: Request) {
  const token = req.headers.get("Authorization")?.replace("Bearer ", "").trim();
  if (!token) throw new Error("Missing access token");

  const authClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await authClient.auth.getUser(token);
  if (error || !data.user) throw new Error("Invalid or expired session");
  return data.user;
}

async function isAdmin(userId: string) {
  const client = createClient(supabaseUrl, serviceRoleKey);
  const { data } = await client
    .schema("intern")
    .from("admin_users")
    .select("id")
    .eq("id", userId)
    .eq("role", "admin")
    .maybeSingle();
  return Boolean(data);
}

async function azureResponses(messages: Array<Record<string, string>>, temperature: number) {
  if (!azureOpenAiApiKey) throw new Error("AZURE_OPENAI_API_KEY is not configured");

  const endpoint = azureOpenAiEndpoint.replace(/\/+$/, "");
  const responseUrl = endpoint.endsWith("/responses")
    ? endpoint
    : `${endpoint}/responses`;

  return fetch(responseUrl, {
    method: "POST",
    headers: {
      "api-key": azureOpenAiApiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      input: messages.map(({ role, content }) => ({ role, content })),
      temperature,
      text: { format: { type: "json_object" } },
    }),
  });
}

async function readResponseOutput(response: Response) {
  const payload = await response.json();
  const outputText =
    payload.output_text ||
    payload.output
      ?.flatMap((item: { content?: Array<{ text?: string }> }) => item.content || [])
      .map((item: { text?: string }) => item.text || "")
      .join("");

  if (typeof outputText !== "string" || !outputText.trim()) {
    throw new Error("Azure Responses API returned no text output");
  }

  return outputText;
}

type McqOption = {
  id: string;
  text: string;
  marks: number;
  isCorrect: boolean;
  isSkip?: boolean;
};

function isSkipOption(text: unknown) {
  return /(?:i\s*don['’]?t\s*know|not\s*sure|\bskip\b)/i.test(String(text ?? ""));
}

function normalizeMCQOptions(options: unknown, fallbackIndex: number): McqOption[] {
  const rawOptions = Array.isArray(options) ? options : [];

  const normalizedWithNulls: Array<McqOption | null> = rawOptions.map((option, optionIndex) => {
    if (typeof option === "string") {
      return {
        id: `option_${fallbackIndex + 1}_${optionIndex + 1}`,
        text: String(option).trim(),
        marks: 1,
        isCorrect: false,
      };
    }

    if (option && typeof option === "object") {
      const objectOption = option as Record<string, unknown>;
      const optionText = String(
        objectOption.text ?? objectOption.label ?? objectOption.option ?? objectOption.value ?? ""
      ).trim();
      const optionMarks = Number(objectOption.marks ?? objectOption.points ?? 0);
      const isCorrect = Boolean(objectOption.isCorrect ?? objectOption.correct ?? objectOption.is_correct ?? false);

      return {
        id: String(objectOption.id ?? `option_${fallbackIndex + 1}_${optionIndex + 1}`),
        text: optionText,
        marks: Number.isFinite(optionMarks) ? optionMarks : 0,
        isCorrect,
      };
    }

    return null;
  });
  const normalized: McqOption[] = normalizedWithNulls.filter(
    (option): option is McqOption =>
      Boolean(option && option.text.trim() && !isSkipOption(option.text))
  ).slice(0, maximumAnswerOptions);

  while (normalized.length < minimumAnswerOptions) {
    const optionNumber = normalized.length + 1;
    normalized.push({
      id: `fallback_${fallbackIndex + 1}_${optionNumber}`,
      text: optionNumber === minimumAnswerOptions
        ? "None of the above"
        : `Alternative answer ${optionNumber}`,
      marks: 0,
      isCorrect: false,
    });
  }

  return normalized;
}

function normalizeAnswerList(answer: unknown) {
  if (Array.isArray(answer)) {
    return answer
      .map((item) => String(item).trim())
      .filter(Boolean);
  }

  if (typeof answer === "string") {
    const parsed = answer.trim();
    if (!parsed) return [];

    try {
      const jsonValue = JSON.parse(parsed);
      if (Array.isArray(jsonValue)) {
        return jsonValue.map((item) => String(item).trim()).filter(Boolean);
      }
    } catch {
      // Ignore invalid JSON and treat as a comma-separated single value.
    }

    return parsed
      .split(/[\n,;|]/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
}

function normalizeQuestions(questions: any[]) {
  return questions.map((question, index) => {
    const normalizedOptions = normalizeMCQOptions(question.options, index);
    const rawCorrectAnswerIds = Array.isArray(question.correctAnswers)
      ? question.correctAnswers
      : Array.isArray(question.correctAnswer)
        ? question.correctAnswer
        : typeof question.correctAnswer === "string"
          ? [question.correctAnswer]
          : [];

    const normalizedOptionsWithCorrectFlags = normalizedOptions.map((option: any, optionIndex: number) => {
      const matchId = String(option.id ?? "");
      const optionText = String(option.text ?? "").trim();
      const isSkip = isSkipOption(optionText);
      const wasMarkedCorrect =
        !isSkip && (
          Boolean(option.isCorrect) ||
          rawCorrectAnswerIds.some((answer: any) => {
            const answerValue = String(answer ?? "").trim();
            return !answerValue ? false : answerValue === matchId || answerValue === optionText;
          })
        );

      return {
        ...option,
        id: matchId || `option_${index + 1}_${optionIndex + 1}`,
        text: isSkip ? "I don't know / Skip" : optionText,
        marks: isSkip ? 0 : Number(option.marks ?? 0) || 0,
        isCorrect: wasMarkedCorrect,
        isSkip,
      };
    });

    const correctOptions = normalizedOptionsWithCorrectFlags.filter((option: any) => option.isCorrect);
    const correctOptionCount = correctOptions.length || 1;
    const fallbackCorrectOptionIndex = normalizedOptionsWithCorrectFlags.findIndex((option: any) => !option.isSkip);
    const normalizedOptionsWithPoints = normalizedOptionsWithCorrectFlags.map((option: any, optionIndex: number) => {
      const isCorrect = !option.isSkip && (correctOptions.length
        ? option.isCorrect
        : optionIndex === fallbackCorrectOptionIndex);

      return {
        ...option,
        isCorrect,
        marks: isCorrect ? 1 / correctOptionCount : 0,
      };
    });

    return {
      ...question,
      id: question.id || `question_${index + 1}`,
      type: "mcq",
      category: question.category || "mcq",
      options: normalizedOptionsWithPoints,
      correctAnswers: normalizedOptionsWithPoints.filter((option: any) => option.isCorrect).map((option: any) => option.id),
      correctAnswer: normalizedOptionsWithPoints.find((option: any) => option.isCorrect)?.id,
      points: 1,
    };
  });
}

async function extractResumeText(client: any, resumePath: string | null) {
  if (!resumePath) return "";

  const { data: file, error } = await client.storage
    .from("intern-resumes")
    .download(resumePath);
  if (error || !file) throw error || new Error("Unable to read the candidate resume.");

  const extension = resumePath.split(".").pop()?.toLowerCase();
  const buffer = await file.arrayBuffer();

  if (extension === "pdf") {
    const parsed = await pdfParse(new Uint8Array(buffer));
    return parsed.text || "";
  }

  if (extension === "docx") {
    const parsed = await mammoth.extractRawText({ arrayBuffer: buffer });
    return parsed.value || "";
  }

  if (extension === "doc") {
    const extractor = new WordExtractor();
    const temporaryPath = await Deno.makeTempFile({ suffix: ".doc" });
    try {
      await Deno.writeFile(temporaryPath, new Uint8Array(buffer));
      const document = await extractor.extract(temporaryPath);
      return document.getBody() || "";
    } finally {
      await Deno.remove(temporaryPath).catch(() => undefined);
    }
  }

  return "";
}

function candidateProfile(intern: Record<string, unknown>, resumeText: string) {
  return JSON.stringify({
    degree: intern.degree,
    declaredSkills: intern.domains,
    college: intern.college,
    resumeSkillsAndExperience: resumeText.slice(0, 12000),
  });
}

function buildFallbackCoreQuestions() {
  return normalizeQuestions([
    {
      id: "fallback_mcq_1",
      type: "mcq",
      category: "javascript",
      prompt: "Which of the following are valid JavaScript primitive types?",
      options: [
        { text: "string", marks: 0.5, isCorrect: true },
        { text: "boolean", marks: 0.5, isCorrect: true },
        { text: "object", marks: 0.5, isCorrect: true },
        { text: "array", marks: 0, isCorrect: false },
      ],
      points: 1,
    },
    {
      id: "fallback_mcq_2",
      type: "mcq",
      category: "javascript",
      prompt: "Which of the following are valid array methods used to derive a new array?",
      options: [
        { text: "map()", marks: 0.5, isCorrect: true },
        { text: "filter()", marks: 0.5, isCorrect: true },
        { text: "forEach()", marks: 0, isCorrect: false },
        { text: "reduce()", marks: 0.5, isCorrect: true },
      ],
      points: 1.5,
    },
    {
      id: "fallback_mcq_3",
      type: "mcq",
      category: "sql",
      prompt: "Which SQL clause filters grouped data after aggregation?",
      options: [
        { text: "WHERE", marks: 0, isCorrect: false },
        { text: "GROUP BY", marks: 0, isCorrect: false },
        { text: "HAVING", marks: 1, isCorrect: true },
        { text: "ORDER BY", marks: 0, isCorrect: false },
      ],
      points: 1,
    },
    {
      id: "fallback_mcq_4",
      type: "mcq",
      category: "css",
      prompt: "Which CSS features are commonly used to build flexible layouts?",
      options: [
        { text: "display: flex", marks: 0.5, isCorrect: true },
        { text: "justify-content: center", marks: 0.5, isCorrect: true },
        { text: "position: static", marks: 0, isCorrect: false },
        { text: "grid-template-columns", marks: 0.5, isCorrect: true },
      ],
      points: 1.5,
    },
    {
      id: "fallback_mcq_5",
      type: "mcq",
      category: "python",
      prompt: "Which of these are valid Python collection types?",
      options: [
        { text: "list", marks: 0.25, isCorrect: true },
        { text: "tuple", marks: 0.25, isCorrect: true },
        { text: "set", marks: 0.25, isCorrect: true },
        { text: "dictionary", marks: 0.25, isCorrect: true },
      ],
      points: 1,
    },
    {
      id: "fallback_mcq_6",
      type: "mcq",
      category: "git",
      prompt: "Which Git commands are used to save and stage local work?",
      options: [
        { text: "git add", marks: 0.5, isCorrect: true },
        { text: "git commit", marks: 0.5, isCorrect: true },
        { text: "git push", marks: 0, isCorrect: false },
        { text: "git fetch", marks: 0, isCorrect: false },
      ],
      points: 1,
    },
    {
      id: "fallback_mcq_7",
      type: "mcq",
      category: "html",
      prompt: "Which HTML elements are commonly used for user input?",
      options: [
        { text: "<input>", marks: 0.5, isCorrect: true },
        { text: "<textarea>", marks: 0.5, isCorrect: true },
        { text: "<button>", marks: 0.5, isCorrect: true },
        { text: "<section>", marks: 0, isCorrect: false },
      ],
      points: 1.5,
    },
    {
      id: "fallback_mcq_8",
      type: "mcq",
      category: "data",
      prompt: "Which values are commonly used to represent missing or unknown data?",
      options: [
        { text: "NULL", marks: 0.5, isCorrect: true },
        { text: "NaN", marks: 0.5, isCorrect: true },
        { text: "undefined", marks: 0, isCorrect: false },
        { text: "empty string", marks: 0, isCorrect: false },
      ],
      points: 1,
    },
    {
      id: "fallback_mcq_9",
      type: "mcq",
      category: "javascript",
      prompt: "Which of the following are valid ways to declare variables in JavaScript?",
      options: [
        { text: "let", marks: 0.5, isCorrect: true },
        { text: "const", marks: 0.5, isCorrect: true },
        { text: "var", marks: 0.5, isCorrect: true },
        { text: "function", marks: 0, isCorrect: false },
      ],
      points: 1.5,
    },
    {
      id: "fallback_mcq_10",
      type: "mcq",
      category: "api",
      prompt: "Which HTTP methods are commonly used to interact with REST APIs?",
      options: [
        { text: "GET", marks: 0.5, isCorrect: true },
        { text: "POST", marks: 0.5, isCorrect: true },
        { text: "DELETE", marks: 0.5, isCorrect: true },
        { text: "SELECT", marks: 0, isCorrect: false },
      ],
      points: 1.5,
    },
    {
      id: "fallback_mcq_11",
      type: "mcq",
      category: "sql",
      prompt: "Which SQL keyword removes duplicate rows from a result?",
      options: [
        { text: "DISTINCT", marks: 1, isCorrect: true },
        { text: "UNIQUE", marks: 0, isCorrect: false },
        { text: "REMOVE", marks: 0, isCorrect: false },
        { text: "I don't know", marks: 0, isCorrect: false },
      ],
      points: 1,
    },
    {
      id: "fallback_mcq_12",
      type: "mcq",
      category: "python",
      prompt: "Which Python keywords are used to define a function or return from it?",
      options: [
        { text: "def", marks: 0.5, isCorrect: true },
        { text: "return", marks: 0.5, isCorrect: true },
        { text: "function", marks: 0, isCorrect: false },
        { text: "I don't know", marks: 0, isCorrect: false },
      ],
      points: 1,
    },
    {
      id: "fallback_mcq_13",
      type: "mcq",
      category: "javascript",
      prompt: "Which JavaScript values represent an empty or missing value?",
      options: [
        { text: "null", marks: 0.5, isCorrect: true },
        { text: "undefined", marks: 0.5, isCorrect: true },
        { text: "empty", marks: 0, isCorrect: false },
        { text: "I don't know", marks: 0, isCorrect: false },
      ],
      points: 1,
    },
    {
      id: "fallback_mcq_14",
      type: "mcq",
      category: "web",
      prompt: "Which HTTP status codes indicate a successful response?",
      options: [
        { text: "200", marks: 0.5, isCorrect: true },
        { text: "201", marks: 0.5, isCorrect: true },
        { text: "404", marks: 0, isCorrect: false },
        { text: "I don't know", marks: 0, isCorrect: false },
      ],
      points: 1,
    },
    {
      id: "fallback_mcq_15",
      type: "mcq",
      category: "git",
      prompt: "Which Git commands help inspect local repository history or changes?",
      options: [
        { text: "git log", marks: 0.5, isCorrect: true },
        { text: "git diff", marks: 0.5, isCorrect: true },
        { text: "git erase", marks: 0, isCorrect: false },
        { text: "I don't know", marks: 0, isCorrect: false },
      ],
      points: 1,
    },
    {
      id: "fallback_mcq_16",
      type: "mcq",
      category: "html",
      prompt: "Which HTML elements can contain page metadata or the main visible content?",
      options: [
        { text: "head", marks: 0.5, isCorrect: true },
        { text: "body", marks: 0.5, isCorrect: true },
        { text: "meta-data", marks: 0, isCorrect: false },
        { text: "I don't know", marks: 0, isCorrect: false },
      ],
      points: 1,
    },
    {
      id: "fallback_mcq_17",
      type: "mcq",
      category: "css",
      prompt: "Which CSS properties can change text appearance?",
      options: [
        { text: "color", marks: 0.5, isCorrect: true },
        { text: "font-size", marks: 0.5, isCorrect: true },
        { text: "text-value", marks: 0, isCorrect: false },
        { text: "I don't know", marks: 0, isCorrect: false },
      ],
      points: 1,
    },
    {
      id: "fallback_mcq_18",
      type: "mcq",
      category: "data",
      prompt: "Which formats are commonly used for structured data exchange?",
      options: [
        { text: "JSON", marks: 0.5, isCorrect: true },
        { text: "XML", marks: 0.5, isCorrect: true },
        { text: "PNG", marks: 0, isCorrect: false },
        { text: "I don't know", marks: 0, isCorrect: false },
      ],
      points: 1,
    },
    {
      id: "fallback_mcq_19",
      type: "mcq",
      category: "api",
      prompt: "Which HTTP methods are commonly used to retrieve or update a resource?",
      options: [
        { text: "GET", marks: 0.5, isCorrect: true },
        { text: "PUT", marks: 0.5, isCorrect: true },
        { text: "READONLY", marks: 0, isCorrect: false },
        { text: "I don't know", marks: 0, isCorrect: false },
      ],
      points: 1,
    },
    {
      id: "fallback_mcq_20",
      type: "mcq",
      category: "testing",
      prompt: "Which practices help make automated tests reliable?",
      options: [
        { text: "Repeatable test data", marks: 0.5, isCorrect: true },
        { text: "Clear assertions", marks: 0.5, isCorrect: true },
        { text: "Random expected results", marks: 0, isCorrect: false },
        { text: "I don't know", marks: 0, isCorrect: false },
      ],
      points: 1,
    },
  ]);
}

async function generateQuestions(intern: Record<string, unknown>, resumeText: string) {
  if (!azureOpenAiApiKey) throw new Error("AZURE_OPENAI_API_KEY is not configured");

  const prompt = `Create the first 20 core questions for a fast-paced intern-level screening assessment.

  The assessment contains exactly 20 MCQ questions and the candidate has only 8 minutes to complete them. Therefore, every question must be designed to be answered quickly, typically within 15-20 seconds.

  Use the candidate's declared skills and resume only to choose relevant beginner-to-intermediate topics.

  Question difficulty and style:
  - Keep all questions strictly at intern/fresher level.
  - Test basic concepts, common terminology, simple practical understanding, and straightforward application of knowledge.
  - Questions must have quick, clear answers and should not require lengthy thinking.
  - Prefer direct questions such as "Which of the following...", "What does X do?", "Which option is correct?", or simple practical scenarios.
  - Keep the question prompt short and easy to read.
  - Keep answer options short and unambiguous.
  - Avoid questions that require calculations, lengthy code analysis, debugging multiple steps, designing solutions, or recalling obscure details.
  - Avoid trick questions, ambiguous wording, and questions where multiple options could reasonably be interpreted as correct.
  - Do not require the candidate to write or explain an answer.
  - Do not ask senior, research, architecture-at-scale, distributed-systems, advanced system-design, or highly theoretical questions.
  - Do not create questions that require more than a few seconds of reading before the candidate can understand what is being asked.
  - The assessment should feel like a quick knowledge check, not a deep technical interview.

  Question distribution:
  - Return exactly 20 questions.
  - Every question must be MCQ only.
  - No text boxes, short-answer questions, coding questions, or free-form responses.
  - Include a mix of single-correct and multiple-correct MCQs.
  - Approximately 60-70% of the questions should have multiple correct answers.
  - Multiple-correct questions should still be quick to answer and should not require extensive comparison between options.
  - Include between 4 and 7 substantive answer options in every question.
  - Do not include an "I don't know", "Not sure", or Skip answer option; candidates have a separate Skip question control.

  Scoring:
  - Each question must have a numeric points value.
  - Each option must have a numeric marks value.
  - For a question with 2 correct answers, distribute the question's marks equally across the correct options.
  - For a question with 3 correct answers, divide the marks equally across the 3 correct options.
  - The candidate uses checkboxes for all questions.
  - The score is the sum of the marks for the selected correct options.
  - Selecting an incorrect option should not award marks.

  Question quality:
  - Questions should sound natural and human-written, not robotic or obviously AI-generated.
  - Use simple, conversational wording appropriate for a fresher/intern assessment.
  - Focus on knowledge that a candidate would reasonably be expected to know from their declared skills, coursework, projects, internships, or resume.
  - Do not make every question a follow-up or dependent on previous answers.
  - Questions must be independently understandable because the candidate needs to move through 20 questions quickly.
  - Do not include personal, demographic, protected-attribute, or private resume information in questions.

  Important time constraint:
  The candidate has only 8 minutes for all 20 questions. Prioritize speed over depth.
  Do NOT generate questions that are "thinkable" or puzzle-like.
  Do NOT require lengthy reasoning.
  Do NOT require reading long scenarios.
  Do NOT require analyzing large code snippets.
  A candidate who knows the underlying concept should be able to read the question, understand it, and select the answer quickly.

  Return valid JSON with a questions array.

  Each question must contain:
  - id
  - type
  - category
  - prompt
  - options
  - points

  Each option must contain:
  - id
  - text
  - marks
  - isCorrect

  Return exactly 20 questions.

  Candidate profile:
  ${candidateProfile(intern, resumeText)}`;

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const result = await azureResponses(
        [{ role: "user", content: prompt }],
        0.2
      );

      if (!result.ok) {
        console.warn(`Azure core question generation failed on attempt ${attempt}: ${await result.text()}`);
        continue;
      }

      const parsed = JSON.parse(await readResponseOutput(result));
      if (!Array.isArray(parsed.questions) || parsed.questions.length !== coreQuestionCount) {
        console.warn(`Azure returned ${Array.isArray(parsed.questions) ? parsed.questions.length : 0} questions on attempt ${attempt}. Retrying.`);
        continue;
      }

      const normalizedQuestions = normalizeQuestions(parsed.questions);
      const mcqCount = normalizedQuestions.filter((question: any) => question.type === "mcq").length;
      if (mcqCount === coreQuestionCount) {
        return normalizedQuestions;
      }

      console.warn(`Azure produced an invalid assessment mix on attempt ${attempt}: ${mcqCount} MCQ. Retrying.`);
    } catch (error) {
      console.warn(`Azure core question parsing failed on attempt ${attempt}:`, errorMessage(error));
    }
  }

  console.warn("Falling back to built-in core assessment questions after repeated Azure generation failures.");
  return buildFallbackCoreQuestions();
}

async function generateIndependentQuestion(
  intern: Record<string, unknown>,
  resumeText: string,
  existingQuestions: any[],
  id: string
) {
  const result = await azureResponses(
    [{
      role: "user",
      content: `Write one new independent intern-level screening question based on this candidate profile.
Do not repeat these existing prompts: ${JSON.stringify(existingQuestions.map((item) => item.prompt))}
Return JSON with one question object containing id, type, category, prompt, options, correctAnswers, and points.
Keep it practical, beginner-to-intermediate, and answerable in under two minutes. Do not ask about protected attributes. Use only MCQ with 4 to 7 substantive answer options and one or more correct answers. Do not include an "I don't know", "Not sure", or Skip option.
Candidate profile: ${candidateProfile(intern, resumeText)}`,
    }],
    0.2
  );
  if (!result.ok) return null;
  try {
    const parsed = JSON.parse(await readResponseOutput(result));
    return normalizeQuestions([{ ...parsed, id }])[0];
  } catch {
    return null;
  }
}

async function generateFollowUpQuestion(
  question: any,
  selectedAnswers: string[],
  questions: any[],
  id: string,
) {
  try {
    const selectedTexts = (question.options || [])
      .filter((option: any) => selectedAnswers.includes(String(option.id || option.text)))
      .map((option: any) => option.text);
    if (selectedTexts.length === 0) return null;
    const result = await azureResponses(
      [{
        role: "user",
        content: `Write one short, independent follow-up multiple-choice question that probes the candidate's understanding of their selected answer.
Return JSON with a "question" object containing type, category, prompt, options, and correctAnswers.
Keep it intern-level, answerable quickly, and directly related to the question and selected answer below. Use 4 to 7 concise substantive answer options and one or more correct answers. Do not include an "I don't know", "Not sure", or Skip option. Do not repeat any existing prompt. Do not ask about personal or protected information.
Original question: ${question.prompt}
Candidate-selected option(s): ${JSON.stringify(selectedTexts)}
Existing prompts: ${JSON.stringify(questions.map((item) => item.prompt))}`,
      }],
      0.2,
    );
    if (!result.ok) {
      console.warn("Azure follow-up generation failed:", await result.text());
      return null;
    }

    const parsed = JSON.parse(await readResponseOutput(result));
    if (!parsed.question?.prompt || !Array.isArray(parsed.question.options)) return null;

    const followUp = normalizeQuestions([{ ...parsed.question, id }])[0];
    if (!followUp.prompt || followUp.options.length < 3) return null;
    return {
      ...followUp,
      isFollowUp: true,
      followsQuestionId: question.id,
    };
  } catch (error) {
    console.warn("Follow-up generation failed:", errorMessage(error));
    return null;
  }
}

async function fillQuestionPool(
  intern: Record<string, unknown>,
  resumeText: string,
  questions: any[]
) {
  const filledQuestions = [...questions];

  while (filledQuestions.length < totalQuestions) {
    const nextQuestion = await generateIndependentQuestion(
      intern,
      resumeText,
      filledQuestions,
      `core_extension_${filledQuestions.length + 1}`
    );

    if (!nextQuestion) break;
    filledQuestions.push(nextQuestion);
  }

  return filledQuestions.slice(0, totalQuestions);
}

function candidateQuestion(question: any, answer?: unknown) {
  if (!question) return null;
  const { correctAnswer, correctAnswers, rubric, ...safeQuestion } = question;
  safeQuestion.options = (safeQuestion.options || [])
    .filter((option: any) => !isSkipOption(option.text))
    .map(({ isCorrect, ...option }: any) => option);
  return answer === undefined ? safeQuestion : { ...safeQuestion, answer };
}

function assessmentView(assessment: any) {
  const answers = assessment.answers || {};
  const currentQuestion = (assessment.questions || []).find(
    (question: any) => answers[question.id] === undefined
  );
  const answeredCount = Object.keys(answers).length;
  return {
    ...assessment,
    questions: undefined,
    answers: undefined,
    currentQuestion: candidateQuestion(currentQuestion),
    questionNumber: currentQuestion ? answeredCount + 1 : answeredCount,
    totalQuestions,
  };
}

function scoreMcqQuestion(question: any, answerValue: unknown) {
  const selectedSet = new Set(normalizeAnswerList(answerValue));
  const options = Array.isArray(question.options) ? question.options : [];
  const selectedSkipOption = options.some((option: any) => {
    const optionId = String(option.id ?? option.text ?? "").trim();
    return isSkipOption(option.text) && selectedSet.has(optionId);
  });
  if (selectedSkipOption) return 0;

  const selectedMarks = options.reduce((total: number, option: any) => {
    const optionId = String(option.id ?? option.text ?? "").trim();
    if (!optionId || !selectedSet.has(optionId)) return total;
    return total + Number(option.marks || 0);
  }, 0);

  const totalQuestionMarks = Number(question.points || 0);
  const correctOptions = options.filter((option: any) => option.isCorrect);
  const correctMarks = correctOptions.reduce((total: number, option: any) => total + Number(option.marks || 0), 0);

  return Math.min(selectedMarks, correctMarks || totalQuestionMarks || selectedMarks);
}

async function finalizeAssessment(client: any, assessment: any, answers: Record<string, unknown>, antiCheatEvents: any[]) {
  const totalPoints = (assessment.questions || [])
    .reduce((total: number, question: any) => total + Number(question.points || 1), 0);
  const score = (assessment.questions || [])
    .reduce((total: number, question: any) => {
      if (question.type !== "mcq") return total;
      return total + scoreMcqQuestion(question, answers[question.id]);
    }, 0);
  const { data, error } = await client
    .schema("intern")
    .from("assessments")
    .update({
      status: "submitted",
      answers,
      score,
      total_points: totalPoints,
      anti_cheat_events: antiCheatEvents.slice(-20),
      submitted_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", assessment.id)
    .select("id, status, score, total_points, submitted_at")
    .single();
  if (error) throw error;
  return data;
}

async function gradeShortAnswers(questions: any[], answers: Record<string, string>) {
  if (!azureOpenAiApiKey) throw new Error("AZURE_OPENAI_API_KEY is not configured");
  const shortAnswers = questions
    .filter((question) => question.type === "short_answer")
    .map((question) => ({
      id: question.id,
      prompt: question.prompt,
      rubric: question.rubric,
      answer: answers[question.id] || "",
      points: question.points,
    }));

  if (!shortAnswers.length) return {};

  const result = await azureResponses(
    [{
      role: "user",
      content: `Grade these short answers strictly against their rubrics. Return JSON {\"scores\": [{\"id\": string, \"points\": number}]} and never exceed each question's points.\n${JSON.stringify(shortAnswers)}`,
    }],
    0
  );

  if (!result.ok) throw new Error(`Azure grading failed: ${await result.text()}`);
  const parsed = JSON.parse(await readResponseOutput(result));
  return Object.fromEntries((parsed.scores || []).map((item: any) => [item.id, Number(item.points) || 0]));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const user = await requireUser(req);
    const body = await req.json();
    const client = createClient(supabaseUrl, serviceRoleKey);
    const action = body.action;
    console.log("assessment-api action:", action);

    if (action === "assign") {
      console.log("assessment-api: checking admin access");
      if (!(await isAdmin(user.id))) return response({ success: false, message: "Admin access required" }, 403);
      console.log("assessment-api: loading intern");
      const { data: intern, error: internError } = await client
        .schema("intern")
        .from("interns")
        .select("id, resume_path, degree, domains, college")
        .eq("id", body.internId)
        .single();
      if (internError || !intern) return response({ success: false, message: "Intern not found" }, 404);
      const resumeText = await extractResumeText(client, intern.resume_path || null);
      console.log("assessment-api: extracting resume skills");
      console.log("assessment-api: generating questions with model:", model);
      const baseQuestions = await generateQuestions(intern, resumeText);
      const questions = await fillQuestionPool(intern, resumeText, baseQuestions);
      console.log("assessment-api: inserting assessment");
      const totalPoints = questions.reduce(
        (total: number, question: any) => total + Number(question.points || 1),
        0
      );
      const { data: existingAssessment } = await client
        .schema("intern")
        .from("assessments")
        .select("id")
        .eq("intern_id", intern.id)
        .in("status", ["assigned", "in_progress"])
        .maybeSingle();
      const assessmentQuery = existingAssessment
        ? client
            .schema("intern")
            .from("assessments")
            .update({
              status: "assigned",
              duration_seconds: durationSeconds,
              questions,
              answers: {},
              score: null,
              total_points: totalPoints,
              started_at: null,
              expires_at: null,
              submitted_at: null,
              anti_cheat_events: [],
              updated_at: new Date().toISOString(),
            })
            .eq("id", existingAssessment.id)
        : client.schema("intern").from("assessments").insert({
            intern_id: intern.id,
            duration_seconds: durationSeconds,
            questions,
            total_points: totalPoints,
          });

      const { data, error } = await assessmentQuery
        .select("id, intern_id, status, assigned_at, duration_seconds")
        .single();
      if (error) throw error;
      return response({
        success: true,
        assessment: { ...data, question_count: totalQuestions },
      });
    }

    if (action === "list") {
      if (!(await isAdmin(user.id))) return response({ success: false, message: "Admin access required" }, 403);
      const { data, error } = await client.schema("intern").from("assessments").select("id, intern_id, status, assigned_at, started_at, expires_at, submitted_at, score, total_points, anti_cheat_events, questions").order("created_at", { ascending: false });
      if (error) throw error;
      const now = Date.now();
      const expiredIds = (data || [])
        .filter((item: any) => item.status === "in_progress" && item.expires_at && now >= new Date(item.expires_at).getTime())
        .map((item: any) => item.id);
      if (expiredIds.length) {
        const { error: expiryError } = await client
          .schema("intern")
          .from("assessments")
          .update({ status: "expired", updated_at: new Date().toISOString() })
          .in("id", expiredIds);
        if (expiryError) throw expiryError;
      }
      return response({
        success: true,
        assessments: (data || []).map(({ questions, ...assessment }: { questions: unknown; [key: string]: unknown }) => ({
          ...assessment,
          status: expiredIds.includes(String(assessment.id)) ? "expired" : assessment.status,
          question_count: totalQuestions,
        })),
      });
    }

    if (action === "getAdmin") {
      if (!(await isAdmin(user.id))) return response({ success: false, message: "Admin access required" }, 403);
      const { data, error } = await client
        .schema("intern")
        .from("assessments")
        .select("*")
        .eq("id", body.assessmentId)
        .single();
      if (error) throw error;
      return response({ success: true, assessment: data });
    }

    if (action === "updateScore") {
      if (!(await isAdmin(user.id))) return response({ success: false, message: "Admin access required" }, 403);
      const score = Number(body.score);
      if (!Number.isFinite(score) || score < 0) {
        return response({ success: false, message: "Score must be a non-negative number" }, 400);
      }

      const { data: current, error: currentError } = await client
        .schema("intern")
        .from("assessments")
        .select("total_points")
        .eq("id", body.assessmentId)
        .single();
      if (currentError) throw currentError;
      if (score > current.total_points) {
        return response({ success: false, message: "Score cannot exceed total points" }, 400);
      }

      const { data, error } = await client
        .schema("intern")
        .from("assessments")
        .update({ score, updated_at: new Date().toISOString() })
        .eq("id", body.assessmentId)
        .select("id, status, score, total_points, submitted_at")
        .single();
      if (error) throw error;
      return response({ success: true, assessment: data });
    }

    if (action === "assignmentStatus") {
      const { data: intern, error: internError } = await client
        .schema("intern")
        .from("interns")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (internError) throw internError;
      if (!intern) {
        return response({ success: true, assignmentAvailable: false });
      }

      const { data: assessment, error: assessmentError } = await client
        .schema("intern")
        .from("assessments")
        .select("id")
        .eq("intern_id", intern.id)
        .in("status", ["assigned", "in_progress"])
        .maybeSingle();
      if (assessmentError) throw assessmentError;
      return response({ success: true, assignmentAvailable: Boolean(assessment) });
    }

    if (action === "saveAnswers") {
      const { data: candidateIntern, error: candidateError } = await client
        .schema("intern")
        .from("interns")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (candidateError || !candidateIntern) {
        return response({ success: false, message: "Intern registration not found" }, 404);
      }

      const answers = body.answers && typeof body.answers === "object"
        ? body.answers
        : {};
      const { data, error } = await client
        .schema("intern")
        .from("assessments")
        .update({ answers, updated_at: new Date().toISOString() })
        .eq("intern_id", candidateIntern.id)
        .eq("id", body.assessmentId)
        .eq("status", "in_progress")
        .select("id, status, updated_at")
        .maybeSingle();
      if (error) throw error;
      if (!data) return response({ success: false, message: "Active assessment not found" }, 404);
      return response({ success: true, assessment: data });
    }

    const { data: intern, error: internError } = await client
      .schema("intern")
      .from("interns")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (internError || !intern) return response({ success: false, message: "Intern registration not found" }, 404);

    const { data: allAssessments, error: assessmentError } = await client
      .schema("intern")
      .from("assessments")
      .select(
        "id, intern_id, status, duration_seconds, assigned_at, started_at, expires_at, submitted_at, questions, answers, score, total_points, anti_cheat_events, created_at, updated_at",
      )
      .eq("intern_id", intern.id)
      .in(
        "status",
        action === "expire"
          ? ["assigned", "in_progress", "expired", "submitted"]
          : ["assigned", "in_progress", "expired"],
      )
      .order("created_at", { ascending: false })
      .limit(1);

    const activeAssessment = (allAssessments || [])[0] || null;

    let assessment = activeAssessment;
    if (assessmentError || !assessment) return response({ success: false, message: "No assessment assigned" }, 404);

    if (action === "expire") {
      if (assessment.status === "submitted") {
        return response({ success: true, assessment: assessmentView(assessment) });
      }
      if (["in_progress", "expired"].includes(assessment.status)) {
        const completed = await finalizeAssessment(
          client,
          assessment,
          assessment.answers || {},
          assessment.anti_cheat_events || [],
        );
        return response({ success: true, assessment: completed });
      }
      return response(
        { success: false, message: "There is no active assessment to expire." },
        400,
      );
    }

    if (assessment.status === "in_progress" && assessment.expires_at && Date.now() >= new Date(assessment.expires_at).getTime()) {
      const { data: expiredAssessment, error: expiryError } = await client
        .schema("intern")
        .from("assessments")
        .update({ status: "expired", updated_at: new Date().toISOString() })
        .eq("id", assessment.id)
        .select("*")
        .single();
      if (expiryError) throw expiryError;
      assessment = expiredAssessment;
    }

    if (action === "get") {
      return response({ success: true, assessment: assessmentView(assessment) });
    }

    if (action === "start") {
      const hasValidWindow =
        assessment.started_at &&
        assessment.expires_at &&
        Math.abs(
          new Date(assessment.expires_at).getTime() -
            (new Date(assessment.started_at).getTime() + durationSeconds * 1000)
        ) < 1000;

      const shouldRestart =
        assessment.status === "assigned" ||
        !hasValidWindow ||
        new Date(assessment.expires_at).getTime() <= Date.now();

      if (shouldRestart) {
        const startedAt = new Date();
        const expiresAt = new Date(startedAt.getTime() + durationSeconds * 1000);
        const { data, error } = await client
          .schema("intern")
          .from("assessments")
          .update({
            status: "in_progress",
            started_at: startedAt.toISOString(),
            expires_at: expiresAt.toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", assessment.id)
          .select("*")
          .single();
        if (error) throw error;
        return response({ success: true, assessment: assessmentView(data) });
      }

      return response({ success: true, assessment: assessmentView(assessment) });
    }

    if (action === "answer") {
      if (assessment.status !== "in_progress") {
        return response({ success: false, message: "Assessment is not active" }, 400);
      }
      if (assessment.expires_at && Date.now() > new Date(assessment.expires_at).getTime()) {
        await client.schema("intern").from("assessments").update({ status: "expired", updated_at: new Date().toISOString() }).eq("id", assessment.id);
        return response({ success: false, message: "Assessment time has expired" }, 400);
      }

      const answers = { ...(assessment.answers || {}) };
      let questions = [...(assessment.questions || [])];
      const currentQuestion = (assessment.questions || []).find(
        (question: any) => answers[question.id] === undefined
      );
      if (!currentQuestion || currentQuestion.id !== body.questionId) {
        return response({ success: false, message: "This question is no longer active" }, 409);
      }

      const normalizedAnswer = normalizeAnswerList(body.answer);
      const skipQuestion = body.skipQuestion === true;
      if (!normalizedAnswer.length && !skipQuestion) {
        return response({ success: false, message: "An answer is required" }, 400);
      }

      answers[currentQuestion.id] = skipQuestion ? [] : normalizedAnswer;
      const baseQuestionNumber = questions
        .filter((question: any) => !question.isFollowUp)
        .findIndex((question: any) => question.id === currentQuestion.id) + 1;
      const selectedSkip = (currentQuestion.options || []).some((option: any) =>
        isSkipOption(option.text) && normalizedAnswer.includes(String(option.id || option.text))
      );
      if (
        !currentQuestion.isFollowUp &&
        [4, 8, 12, 16].includes(baseQuestionNumber) &&
        questions.filter((question: any) => question.isFollowUp).length < maxFollowUps &&
        !skipQuestion &&
        !selectedSkip &&
        !questions.some((question: any) => question.followsQuestionId === currentQuestion.id)
      ) {
        const followUp = await generateFollowUpQuestion(
          currentQuestion,
          normalizedAnswer,
          questions,
          `followup_${currentQuestion.id}`,
        );
        if (followUp) {
          const parentIndex = questions.findIndex(
            (question: any) => question.id === currentQuestion.id
          );
          questions.splice(parentIndex + 1, 0, followUp);
          const lastUnansweredBaseIndex = questions
            .map((question: any, index: number) => ({ question, index }))
            .reverse()
            .find(({ question }: { question: any }) =>
              !question.isFollowUp && answers[question.id] === undefined
            )?.index ?? -1;
          if (lastUnansweredBaseIndex > parentIndex + 1) {
            questions.splice(lastUnansweredBaseIndex, 1);
          } else {
            questions.splice(parentIndex + 1, 1);
          }
        }
      }
      const antiCheatEvents = [
        ...(assessment.anti_cheat_events || []),
        ...(Array.isArray(body.antiCheatEvents) ? body.antiCheatEvents : []),
      ].slice(-20);

      if (Object.keys(answers).length >= questions.length) {
        const completed = await finalizeAssessment(
          client,
          { ...assessment, questions },
          answers,
          antiCheatEvents,
        );
        return response({ success: true, assessment: completed });
      }

      const { data: updatedAssessment, error: updateError } = await client
        .schema("intern")
        .from("assessments")
        .update({
          questions,
          answers,
          anti_cheat_events: antiCheatEvents,
          updated_at: new Date().toISOString(),
        })
        .eq("id", assessment.id)
        .select("*")
        .single();
      if (updateError) throw updateError;
      return response({ success: true, assessment: assessmentView(updatedAssessment) });
    }

    if (action === "submit") {
      if (assessment.status !== "in_progress") return response({ success: false, message: "Assessment is not active" }, 400);
      if (assessment.expires_at && Date.now() > new Date(assessment.expires_at).getTime()) {
        await client.schema("intern").from("assessments").update({ status: "expired", updated_at: new Date().toISOString() }).eq("id", assessment.id);
        return response({ success: false, message: "Assessment time has expired" }, 400);
      }
      const answers = { ...(assessment.answers || {}) };
      const currentQuestion = (assessment.questions || []).find(
        (question: any) => answers[question.id] === undefined
      );
      if (currentQuestion && currentQuestion.id === body.questionId) {
        const normalizedAnswer = normalizeAnswerList(body.answer);
        if (normalizedAnswer.length) {
          answers[currentQuestion.id] = normalizedAnswer;
        }
      }
      const antiCheatEvents = [
        ...(assessment.anti_cheat_events || []),
        ...(Array.isArray(body.antiCheatEvents) ? body.antiCheatEvents : []),
      ].slice(-20);
      const data = await finalizeAssessment(
        client,
        assessment,
        answers,
        antiCheatEvents
      );
      return response({ success: true, assessment: data });
    }

    return response({ success: false, message: "Unknown action" }, 400);
  } catch (error) {
    console.error(error);
    return response({
      success: false,
      message: errorMessage(error),
    });
  }
});
