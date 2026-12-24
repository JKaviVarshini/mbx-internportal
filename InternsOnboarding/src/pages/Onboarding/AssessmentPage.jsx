import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, Clock3, LockKeyhole } from "lucide-react";
import { toast } from "sonner";


import {
  answerAssessment,
  expireAssessment,
  getAssessment,
  submitAssessment,
  startAssessment,
} from "@/services/assessmentService";
import "./assessment.css";

const TOTAL_QUESTIONS = 20;

export default function AssessmentPage() {
  const navigate = useNavigate();
  const [assessment, setAssessment] = useState(null);
  const [answer, setAnswer] = useState([]);
  const [optionIndex, setOptionIndex] = useState(0);
  const [optionResponses, setOptionResponses] = useState({});
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(null);
  const expiryNotified = useRef(false);
  const videoRef = useRef(null);
  const cameraStreamRef = useRef(null);

  const finishExpiredAssessment = useCallback(async () => {
    if (expiryNotified.current) return;
    expiryNotified.current = true;

    try {
      let lastStatus = "unknown";
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const { assessment: data } = await expireAssessment();
        lastStatus = data.status || "unknown";
        if (data.status === "submitted") {
          toast.success("Time is up. Your assessment has been submitted.");
          navigate("/registration-success", { replace: true });
          return;
        }

        if (!["in_progress", "expired"].includes(data.status)) break;

        const expiresAt = new Date(data.expires_at).getTime();
        const waitMs = Number.isFinite(expiresAt)
          ? Math.max(250, expiresAt - Date.now() + 250)
          : 1000;
        await new Promise((resolve) => window.setTimeout(resolve, waitMs));
      }

      toast.error(
        `The assessment service still reports "${lastStatus}" after the deadline. The updated assessment-api Edge Function may need to be deployed.`,
        { duration: 10000 },
      );
    } catch (error) {
      toast.error(`Could not submit the assessment after time expired: ${error.message}`);
    }
  }, [navigate]);

  useEffect(() => {
    getAssessment()
      .then(({ assessment: data }) => {
        setAssessment(data);
        setAnswer(Array.isArray(data.currentQuestion?.answer) ? data.currentQuestion.answer : []);
        if (data.status === "expired") finishExpiredAssessment();
      })
      .catch((error) => toast.error(error.message))
      .finally(() => setLoading(false));
  }, [finishExpiredAssessment]);

  useEffect(() => {
    if (!assessment || assessment.status !== "in_progress" || !assessment.expires_at) {
      expiryNotified.current = false;
      return undefined;
    }

    expiryNotified.current = false;

    const updateTimer = () => {
      const expiresAtMs = new Date(assessment.expires_at).getTime();
      const remaining = Math.max(
        0,
        Math.ceil((expiresAtMs - Date.now()) / 1000)
      );
      setSecondsLeft(remaining);

      if (remaining === 0 && !expiryNotified.current) {
        finishExpiredAssessment();
      }
    };

    updateTimer();
    const timer = window.setInterval(updateTimer, 1000);
    return () => window.clearInterval(timer);
  }, [assessment, finishExpiredAssessment]);

  useEffect(() => {
  const recordEvent = (type) => {
    setEvents((previous) => [
      ...previous.slice(-19),
      { type, occurredAt: new Date().toISOString() },
    ]);
  };

  const handleVisibility = () => {
    if (document.hidden) recordEvent("tab_hidden");
  };

  const handlePaste = (event) => {
    event.preventDefault();
    recordEvent("paste_blocked");
  };

  document.addEventListener("visibilitychange", handleVisibility);
  document.addEventListener("paste", handlePaste);

  return () => {
    document.removeEventListener("visibilitychange", handleVisibility);
    document.removeEventListener("paste", handlePaste);
  };
}, []);
useEffect(() => {
  return () => {
    cameraStreamRef.current?.getTracks().forEach((track) => {
      track.stop();
    });
  };
}, []);
useEffect(() => {
  if (assessment?.status !== "in_progress") return;

  const startCamera = async () => {
    try {
      // Don't request again if we already have a stream
      if (cameraStreamRef.current) {
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false,
      });

      cameraStreamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (error) {
      console.error("Camera access error:", error);

      toast.error(
        error.name === "NotAllowedError"
          ? "Camera access is required for this assessment."
          : error.message
      );
    }
  };

  startCamera();
}, [assessment?.status]);
    

  const formattedTime = useMemo(() => {
    if (secondsLeft === null) return "--:--";
    return `${String(Math.floor(secondsLeft / 60)).padStart(2, "0")}:${String(
      secondsLeft % 60
    ).padStart(2, "0")}`;
  }, [secondsLeft]);
  const requestCameraAccess = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
    console.error("getUserMedia NOT AVAILABLE");
    throw new Error("Camera access is not supported by this browser.");
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    video: true,
    audio: false,
  });

  cameraStreamRef.current = stream;
};
  const begin = async () => {
  try {
    setSubmitting(true);
    
    await requestCameraAccess();

    const { assessment: data } = await startAssessment();

    setAssessment(data);
    setAnswer(
      Array.isArray(data.currentQuestion?.answer)
        ? data.currentQuestion.answer
        : []
    );
  } catch (error) {
    console.error("START ERROR:", error);

    toast.error(
      error.name === "NotAllowedError"
        ? "Camera access is required to start the assessment."
        : error.message
    );
  } finally {
    setSubmitting(false);
  }
};

  const submitAnswer = async (skipQuestion = false) => {
    if (!assessment?.currentQuestion || (!skipQuestion && !answer.length)) {
      toast.error("Please select at least one option.");
      return;
    }

    try {
      setSubmitting(true);
      const { assessment: data } = await answerAssessment(
        assessment.currentQuestion.id,
        answer,
        events,
        skipQuestion,
      );

      if (data.status === "submitted") {
        toast.success("Assessment submitted successfully.");
        navigate("/registration-success", { replace: true });
        return;
      }

      setAssessment(data);
      setAnswer(Array.isArray(data.currentQuestion?.answer) ? data.currentQuestion.answer : []);
      setOptionIndex(0);
      setEvents([]);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const submitEarly = async () => {
    try {
      setSubmitting(true);
      await submitAssessment(
        assessment?.currentQuestion?.id,
        answer,
        events
      );
      toast.success("Assessment submitted successfully.");
      navigate("/registration-success", { replace: true });
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="p-10 text-center">Loading assessment...</div>;
  if (!assessment) return <div className="p-10 text-center">No assessment assigned.</div>;

  const isStarted = assessment.status === "in_progress";
  const isExpired = assessment.status === "expired";
  const question = assessment.currentQuestion;
  const questionNumber = assessment.questionNumber || 0;
  const options = (question?.options ?? []).filter(
    (option) => !option.isSkip && !/(?:i\s*don't know|not\s*sure|\bskip\b)/i.test(option.text)
  );
  const currentOption = options[optionIndex];
  const currentOptionId = currentOption?.id || currentOption?.text;
  const currentOptionResponseKey = `${question?.id}:${currentOptionId}`;
  const decideOption = (option, select) => {
    const optionId = option.id || option.text;

    setOptionResponses((previous) => ({
      ...previous,
      [`${question.id}:${optionId}`]: select,
    }));
    setAnswer((previous) => {
      if (!select) return previous.filter((item) => item !== optionId);
      return previous.includes(optionId) ? previous : [...previous, optionId];
    });
    setOptionIndex((previous) => Math.min(previous + 1, options.length));
  };

  return (
    <main className="assessment-page min-h-screen bg-slate-50 px-4 py-8">
      {/* Floating Camera Preview */}
{isStarted && (
  <div className="assessment-camera-preview fixed bottom-6 right-6 z-50 w-72">
    <div className="overflow-hidden rounded-lg border-2 border-white bg-black shadow-xl">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className="aspect-video w-full object-cover"
      />
    </div>

    <p className="mt-1 text-right text-xs text-slate-500">
      Camera is active
    </p>
  </div>
)}
      <div className="mx-auto w-full max-w-none space-y-6">
        <header className="assessment-header flex items-center justify-between rounded-xl bg-white p-5 shadow-sm">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Skill Assessment</h1>
            <p className="mt-1 text-sm text-slate-500">
              Question {questionNumber || 0} of {TOTAL_QUESTIONS}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {isStarted && (
              <button
                type="button"
                disabled={submitting || secondsLeft === 0}
                onClick={() => {
                  if (window.confirm("Submit the assessment now? Unanswered questions will receive zero marks.")) {
                    submitEarly();
                  }
                }}
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-800 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Submit assessment
              </button>
            )}
            <div className="flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 font-mono text-lg text-white">
              <Clock3 size={18} /> {formattedTime}
            </div>
          </div>
        </header>

        {isExpired && (
          <section className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-900">
            <h2 className="font-semibold">Assessment time over</h2>
            <p className="mt-2 text-sm leading-6">
              This assessment was not submitted before the deadline. Your result
              has been marked as not submitted.
            </p>
          </section>
        )}

        {!isStarted && !isExpired && (
          <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-900">
            <div className="flex items-start gap-3">
              <LockKeyhole className="mt-0.5 shrink-0" size={20} />
              <div>
                <h2 className="font-semibold">Before you begin</h2>
                <p className="mt-2 text-sm leading-6">
                  <span className="block">1. Camera access is required, and your assessment session will be monitored.</span>
                  <span className="block">2. You will have 8 minutes to answer 20 multiple-choice questions. Some questions may have more than one correct answer.</span>
                  <span className="block">3. Answer as many questions as possible within the given time.</span>
                  <span className="block">4. Submit the assessment when you are finished. If the timer reaches zero, the assessment will be submitted automatically.</span>
                </p>
                <div className="mt-5 flex justify-center">
                  <button
                    type="button"
                    onClick={begin}
                    disabled={submitting}
                    className="rounded-lg bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {submitting ? "Starting..." : "Start assessment"}
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {isStarted && question && (
  <>
    <div className="flex items-center gap-2 rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-900">
      <AlertTriangle size={18} />
      Copy and paste are disabled. Leaving the tab is recorded for admin review.
    </div>
{/* Question + Camera */}
<section className="assessment-question-card relative rounded-xl bg-white p-6 shadow-sm">

  

  {/* Question content */}
  <div>


      <div className="flex items-start justify-between gap-4">
        <p className="font-semibold leading-7 text-slate-900">
          {questionNumber}. {question.prompt}
        </p>

        {question.isFollowUp && (
          <span className="shrink-0 rounded-full bg-indigo-100 px-2 py-1 text-xs font-semibold text-indigo-700">
            Follow-up
          </span>
        )}
      </div>
              {question.type === "mcq" && currentOption ? (
                <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Option {optionIndex + 1}
                  </p>
                  <p className="mt-3 text-lg font-medium text-slate-900">{currentOption.text}</p>
                  <p className="mt-2 text-sm text-slate-600">
                    Mark this option as correct or incorrect.
                  </p>
                  <div className="mt-5 flex flex-wrap gap-6">
                    <button
                      type="button"
                      disabled={submitting || secondsLeft === 0}
                      onClick={() => decideOption(currentOption, true)}
                      aria-pressed={optionResponses[currentOptionResponseKey] === true}
                      className={`rounded-lg border px-6 py-3 font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${optionResponses[currentOptionResponseKey] === true ? "border-green-500 bg-green-200 text-green-900" : "border-green-200 bg-green-50 text-green-800 hover:bg-green-100"}`}
                    >
                      Correct
                    </button>
                    <button
                      type="button"
                      disabled={submitting || secondsLeft === 0}
                      onClick={() => decideOption(currentOption, false)}
                      aria-pressed={optionResponses[currentOptionResponseKey] === false}
                      className={`rounded-lg border px-6 py-3 font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${optionResponses[currentOptionResponseKey] === false ? "border-red-500 bg-red-200 text-red-900" : "border-red-200 bg-red-50 text-red-800 hover:bg-red-100"}`}
                    >
                      Incorrect
                    </button>
                  </div>
                </div>
              ) : question.type === "mcq" ? (
                <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5">
                  <p className="font-semibold text-slate-900">Selected options ({answer.length})</p>
                  {answer.length > 0 ? (
                    <ul className="mt-3 list-inside list-disc space-y-1 text-sm text-slate-700">
                      {options
                        .filter((option) => answer.includes(option.id || option.text))
                        .map((option) => <li key={option.id || option.text}>{option.text}</li>)}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-slate-600">No options selected.</p>
                  )}
                </div>
              ) : null}

              <div className="mt-6 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  disabled={submitting || secondsLeft === 0 || answer.length === 0 || optionIndex < options.length}
                  onClick={() => submitAnswer()}
                  className="rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting
                    ? "Saving..."
                    : questionNumber === TOTAL_QUESTIONS
                      ? "Submit assessment"
                      : "Save and continue"}
                </button>
                <button
                  type="button"
                  disabled={submitting || secondsLeft === 0}
                  onClick={() => submitAnswer(true)}
                  className="rounded-lg border border-slate-300 bg-white px-5 py-3 font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Skip question
                </button>
              </div>

              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
