import { supabase } from "@/lib/supabase";

async function assessmentRequest(action, payload = {}) {
  const { data, error } = await supabase.functions.invoke("assessment-api", {
    body: { action, ...payload },
  });

  if (error) {
    let message = error.message || "Assessment request failed.";

    if (error.context) {
      try {
        const body = await error.context.json();
        message = body?.message || message;
      } catch {
        // Keep the Supabase client error when the response is not JSON.
      }
    }

    throw new Error(message);
  }
  if (!data?.success) {
    throw new Error(
      data?.message ||
        data?.error?.message ||
        JSON.stringify(data) ||
        "Assessment request failed."
    );
  }
  return data;
}

export function getAssessment() {
  return assessmentRequest("get");
}

export function getAssessmentAssignmentStatus() {
  return assessmentRequest("assignmentStatus");
}

export function startAssessment() {
  return assessmentRequest("start");
}

export function expireAssessment() {
  return assessmentRequest("expire");
}

export function answerAssessment(
  questionId,
  answer,
  antiCheatEvents = [],
  skipQuestion = false
) {
  return assessmentRequest("answer", {
    questionId,
    answer,
    antiCheatEvents,
    skipQuestion,
  });
}

export function submitAssessment(questionId, answer, antiCheatEvents = []) {
  return assessmentRequest("submit", { questionId, answer, antiCheatEvents });
}

export function saveAssessmentAnswers(assessmentId, answers) {
  return assessmentRequest("saveAnswers", { assessmentId, answers });
}

export function assignAssessment(internId) {
  return assessmentRequest("assign", { internId });
}

export function listAssessments() {
  return assessmentRequest("list");
}

export function getAdminAssessment(assessmentId) {
  return assessmentRequest("getAdmin", { assessmentId });
}

export function updateAssessmentScore(assessmentId, score) {
  return assessmentRequest("updateScore", { assessmentId, score });
}
