import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  CheckCircle2,
  CircleAlert,
  CircleX,
  Download,
  Eye,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";

import {
  getInterns,
  updateInternStatus,
  updateInternComment,
  getResumeDownloadUrl,
} from "@/services/adminService";
import {
  assignAssessment,
  getAdminAssessment,
  listAssessments,
  updateAssessmentScore,
} from "@/services/assessmentService";

import InternTable from "@/components/admin/InternTable";
import RegistrationAnalytics from "@/components/admin/RegistrationAnalytics";
import "./admin-dashboard.css";

function CommentInput({ internId, initialValue, onSaved }) {
  const [value, setValue] = useState(initialValue || "");

  const saveComment = async () => {
    try {
      const updatedIntern = await updateInternComment(internId, value);
      onSaved(updatedIntern.comment || "");
      toast.success("Comment updated");
    } catch (error) {
      console.error("Failed to update comment:", error);
      toast.error("Failed to update comment");
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      event.currentTarget.blur();
    }
  };

  return (
    <textarea
      value={value}
      onChange={(event) => setValue(event.target.value)}
      onBlur={saveComment}
      onKeyDown={handleKeyDown}
      rows={1}
      className="h-9 w-full resize-none rounded border border-gray-300 px-2 py-1.5 text-sm leading-5 text-gray-700 focus:border-blue-400 focus:ring-1 focus:ring-blue-300"
      placeholder="Add comment..."
    />
  );
}

function selectedOptionValues(answer, options) {
  if (Array.isArray(answer)) {
    return answer.map((value) => String(value).trim()).filter(Boolean);
  }

  if (typeof answer !== "string" || !answer.trim()) return [];

  const value = answer.trim();
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) {
      return parsed.map((item) => String(item).trim()).filter(Boolean);
    }
  } catch {
    // Legacy answer strings may be stored without JSON encoding.
  }

  if (/[,;|\n]/.test(value)) {
    return value.split(/[,;|\n]/).map((item) => item.trim()).filter(Boolean);
  }

  const exactOption = options.find(
    (option) => option.id === value || option.text === value
  );
  if (exactOption) return [value];

  if (value.length > 1 && [...value].every((letter) => /^[A-Z]$/i.test(letter))) {
    return [...value];
  }

  return [value];
}

function AssessmentReview({ assessment, onClose, onScoreSaved }) {
  const [score, setScore] = useState(
    assessment.score == null ? "" : Number(assessment.score).toFixed(1)
  );
  const [saving, setSaving] = useState(false);

  const handleScoreSave = async () => {
    try {
      setSaving(true);
      const { assessment: updatedAssessment } = await updateAssessmentScore(
        assessment.id,
        score
      );
      onScoreSaved(updatedAssessment);
      toast.success("Assessment marks updated");
    } catch (error) {
      toast.error(error.message || "Failed to update marks");
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="assessment-review-panel flex max-h-[calc(100dvh-2rem)] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-white shadow-xl">
        <div className="flex items-start justify-between border-b px-6 py-4">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Assessment review</h2>
            <p className="mt-1 text-sm text-gray-500">
              Review the candidate answers and adjust the final marks if needed.
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-gray-500 hover:bg-gray-100">
            <X size={20} />
          </button>
        </div>

        <div className="min-h-0 space-y-4 overflow-y-auto p-6">
          {(assessment.questions || []).map((question, index) => {
            const options = Array.isArray(question.options) ? question.options : [];
            const answers = selectedOptionValues(
              assessment.answers?.[question.id],
              options
            );
            const selectedOptions = answers.map((value) => {
              const optionIndex = options.findIndex(
                (option) => option.id === value || option.text === value
              );
              const letterIndex = optionIndex >= 0
                ? optionIndex
                : /^[A-Z]$/i.test(value)
                  ? value.toUpperCase().charCodeAt(0) - 65
                  : -1;
              const option = optionIndex >= 0
                ? options[optionIndex]
                : options[letterIndex];

              return option
                ? { option, letter: String.fromCharCode(65 + options.indexOf(option)) }
                : { value, letter: null };
            });
            const selectedKnownOptions = selectedOptions
              .filter(({ option }) => option)
              .map(({ option }) => option);
            const correctOptions = options.filter((option) => option.isCorrect);
            const selectedCorrectCount = selectedKnownOptions.filter(
              (option) => option.isCorrect
            ).length;
            const hasWrongSelection = selectedKnownOptions.some(
              (option) => !option.isCorrect
            );
            const isFullyCorrect =
              correctOptions.length > 0 &&
              selectedCorrectCount === correctOptions.length &&
              !hasWrongSelection;
            const answerStatus = !selectedOptions.length || question.type !== "mcq"
              ? null
              : selectedKnownOptions.length === 0
                ? { label: "Unable to verify", Icon: CircleAlert, className: "text-gray-500" }
                : isFullyCorrect
                  ? { label: "Correct", Icon: CheckCircle2, className: "text-green-700" }
                  : selectedCorrectCount > 0
                    ? { label: "Partially correct", Icon: CircleAlert, className: "text-amber-700" }
                    : { label: "Incorrect", Icon: CircleX, className: "text-red-700" };

            return (
              <div key={question.id} className="rounded-lg border p-4">
                <div className="flex items-start justify-between gap-4">
                  <p className="font-semibold text-gray-900">
                    {index + 1}. {question.prompt}
                  </p>
                  <span className="shrink-0 text-xs font-semibold text-gray-500">
                    {question.points} marks
                  </span>
                </div>
                <div className="mt-3 rounded bg-gray-50 p-3 text-sm text-gray-700">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium">Candidate answer:</p>
                    {answerStatus && (
                      <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${answerStatus.className}`}>
                        <answerStatus.Icon size={15} aria-hidden="true" />
                        {answerStatus.label}
                      </span>
                    )}
                  </div>
                  {selectedOptions.length ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {selectedOptions.map(({ option, value, letter }, answerIndex) => (
                        <span
                          key={option?.id || value || answerIndex}
                          className="rounded border border-gray-200 bg-white px-2.5 py-1.5"
                        >
                          {letter ? `${letter}. ` : ""}{option?.text || value}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1">Not answered</p>
                  )}
                </div>
                {question.type === "mcq" && (
                  <div className="mt-3 space-y-1 text-sm text-green-700">
                    <p className="font-medium">Correct answers:</p>
                    <ul className="list-disc space-y-1 pl-5">
                      {options.map((option, optionIndex) => ({ option, optionIndex }))
                        .filter(({ option }) => option.isCorrect)
                        .map(({ option, optionIndex }) => (
                          <li key={option.id || option.text}>
                            {String.fromCharCode(65 + optionIndex)}. {option.text} ({Number(option.marks ?? 0).toFixed(1)} marks)
                          </li>
                        ))}
                    </ul>
                  </div>
                )}
                {question.rubric && (
                  <p className="mt-2 text-xs text-gray-500">Rubric: {question.rubric}</p>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-col gap-3 border-t bg-gray-50 px-6 py-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <label htmlFor="assessment-score" className="block text-sm font-semibold text-gray-700">
              Final marks (maximum {assessment.total_points})
            </label>
            <input
              id="assessment-score"
              type="number"
              min="0"
              max={assessment.total_points}
              step="0.1"
              value={score}
              onChange={(event) => setScore(event.target.value)}
              className="mt-1 w-40 rounded border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="rounded border px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-white">
              Close
            </button>
            <button type="button" disabled={saving} onClick={handleScoreSave} className="rounded bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
              {saving ? "Saving..." : "Save marks"}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [interns, setInterns] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [reviewAssessment, setReviewAssessment] = useState(null);
  const [assessmentAction, setAssessmentAction] = useState(null);
  const [assigningInternIds, setAssigningInternIds] = useState(() => new Set());
  const [resumeAction, setResumeAction] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadInterns = async () => {
      try {
        const [internResult, assessmentResult] = await Promise.allSettled([
          getInterns(),
          listAssessments(),
        ]);

        if (internResult.status === "rejected") {
          throw internResult.reason;
        }

        setInterns(internResult.value);

        if (assessmentResult.status === "fulfilled") {
          setAssessments(assessmentResult.value.assessments || []);
        } else {
          console.warn("Assessment service is unavailable:", assessmentResult.reason);
        }
      } catch (error) {
        console.error("Failed to fetch interns:", error);
        toast.error("Failed to load interns");
      } finally {
        setLoading(false);
      }
    };
    loadInterns();
  }, []);

  const assessmentsByIntern = useMemo(
    () => {
      const latestByIntern = new Map();

      assessments.forEach((assessment) => {
        if (!latestByIntern.has(assessment.intern_id)) {
          latestByIntern.set(assessment.intern_id, assessment);
        }
      });

      return latestByIntern;
    },
    [assessments]
  );

  const analytics = useMemo(() => {
    const last30Days = new Date();
    last30Days.setDate(last30Days.getDate() - 30);

    return {
      total: interns.length,
      recent: interns.filter(
        (intern) => new Date(intern.created_at) >= last30Days
      ).length,
      selected: interns.filter((intern) => intern.status === "selected").length,
      onboarded: interns.filter((intern) => intern.status === "onboarded").length,
      pending: interns.filter((intern) => intern.status === "pending").length,
      rejected: interns.filter((intern) => intern.status === "rejected").length,
    };
  }, [interns]);

  const handleStatusChange = useCallback(async (internId, newStatus) => {
    try {
      await updateInternStatus(internId, newStatus);
      setInterns((previous) =>
        previous.map((intern) =>
          intern.id === internId ? { ...intern, status: newStatus } : intern
        )
      );
      toast.success("Status updated successfully");
    } catch (error) {
      console.error(error);
      toast.error("Failed to update status");
    }
  }, []);

  const handleCommentSaved = useCallback((internId, comment) => {
    setInterns((previous) =>
      previous.map((intern) =>
        intern.id === internId ? { ...intern, comment } : intern
      )
    );
  }, []);

  const handleResumeAction = useCallback(async (intern, action) => {
    setResumeAction(`${action}:${intern.id}`);
    const viewWindow = action === "view"
      ? window.open("about:blank", "_blank")
      : null;

    try {
      const resumeUrl = await getResumeDownloadUrl(intern.id);

      if (action === "view") {
        if (viewWindow) {
          viewWindow.location.href = resumeUrl;
        } else {
          window.location.href = resumeUrl;
        }
        return;
      }

      const response = await fetch(resumeUrl);
      if (!response.ok) {
        throw new Error("The resume could not be downloaded.");
      }

      const blobUrl = URL.createObjectURL(await response.blob());
      const downloadLink = document.createElement("a");
      downloadLink.href = blobUrl;
      downloadLink.download = intern.resume_path.split("/").pop() || "resume";
      document.body.appendChild(downloadLink);
      downloadLink.click();
      downloadLink.remove();
      URL.revokeObjectURL(blobUrl);
    } catch (error) {
      console.error(`Failed to ${action} resume:`, error);
      toast.error(error.message || `Failed to ${action} resume`);
    } finally {
      setResumeAction(null);
    }
  }, []);

  const handleAssignAssessment = useCallback(async (internId) => {
    setAssigningInternIds((previous) => new Set(previous).add(internId));
    try {
      const { assessment } = await assignAssessment(internId);
      setAssessments((previous) => [
        assessment,
        ...previous.filter((item) => item.intern_id !== internId),
      ]);
      toast.success("Assessment assigned");
    } catch (error) {
      console.error("Failed to assign assessment:", error);
      toast.error(error.message || "Failed to assign assessment");
    } finally {
      setAssigningInternIds((previous) => {
        const next = new Set(previous);
        next.delete(internId);
        return next;
      });
    }
  }, []);

  const handleViewAssessment = useCallback(async (assessmentId) => {
    setAssessmentAction(`view:${assessmentId}`);
    try {
      const { assessment } = await getAdminAssessment(assessmentId);
      setReviewAssessment(assessment);
    } catch (error) {
      toast.error(error.message || "Failed to load assessment");
    } finally {
      setAssessmentAction(null);
    }
  }, []);

  const handleScoreSaved = useCallback((updatedAssessment) => {
    setAssessments((previous) =>
      previous.map((item) =>
        item.id === updatedAssessment.id
          ? { ...item, ...updatedAssessment }
          : item
      )
    );
    setReviewAssessment((previous) =>
      previous ? { ...previous, ...updatedAssessment } : previous
    );
  }, []);

  const columns = useMemo(
    () => [
      {
        accessorKey: "intern_id",
        header: "Intern ID",
        meta: { width: "6%" },
        cell: ({ row }) => (
          <button
            onClick={() => navigate(`/admin/intern/${row.original.id}`)}
            className="font-semibold text-blue-600 hover:text-blue-800 hover:underline"
          >
            {row.original.intern_id || "-"}
          </button>
        ),
      },
      { accessorKey: "first_name", header: "First Name", meta: { width: "6%" } },
      { accessorKey: "last_name", header: "Last Name", meta: { width: "6%" } },
      { accessorKey: "email", header: "Email", meta: { width: "11%" } },
      { accessorKey: "phone", header: "Phone", meta: { width: "8%" } },
      { accessorKey: "college", header: "College", meta: { width: "10%" } },
      { accessorKey: "domain", header: "Domain", meta: { width: "8%" } },
      {
        accessorKey: "created_at",
        header: "Registration Date",
        meta: { width: "9%" },
        cell: ({ getValue }) => {
          const date = getValue();
          return date
            ? new Date(date).toLocaleDateString("en-US", {
                year: "numeric",
                month: "short",
                day: "numeric",
              })
            : "-";
        },
      },
      {
        accessorKey: "status",
        header: "Status",
        meta: { width: "8%" },
        cell: ({ row }) => {
          const status = row.original.status;
          const statusStyles = {
            pending: "bg-yellow-100 text-yellow-700",
            selected: "bg-blue-100 text-blue-700",
            onboarded: "bg-green-100 text-green-700",
            rejected: "bg-red-100 text-red-700",
          };
          return (
            <select
              value={status}
              onChange={(event) =>
                handleStatusChange(row.original.id, event.target.value)
              }
              className={`cursor-pointer rounded-full border-none px-3 py-1 text-xs font-semibold outline-none ${
                statusStyles[status] || "bg-gray-100 text-gray-700"
              }`}
            >
              <option value="pending">Pending</option>
              <option value="selected">Selected</option>
              <option value="onboarded">Onboarded</option>
              <option value="rejected">Rejected</option>
            </select>
          );
        },
      },
      {
        id: "resume",
        header: "Resume",
        meta: { width: "9%" },
        enableColumnFilter: false,
        cell: ({ row }) => {
          const hasResume = Boolean(row.original.resume_path);
          const isViewing = resumeAction === `view:${row.original.id}`;
          const isDownloading = resumeAction === `download:${row.original.id}`;

          return hasResume ? (
            <div className="flex min-w-0 flex-wrap gap-1">
              <button
                type="button"
                title="View resume"
                disabled={resumeAction !== null}
                onClick={() => handleResumeAction(row.original, "view")}
                className="inline-flex items-center gap-1 rounded border border-gray-300 px-2 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:cursor-wait disabled:opacity-60"
              >
                <Eye size={13} /> {isViewing ? "Opening..." : "View"}
              </button>
              <button
                type="button"
                title="Download resume"
                disabled={resumeAction !== null}
                onClick={() => handleResumeAction(row.original, "download")}
                className="inline-flex items-center gap-1 rounded border border-blue-200 px-2 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:cursor-wait disabled:opacity-60"
              >
                <Download size={13} /> {isDownloading ? "Saving..." : "Download"}
              </button>
            </div>
          ) : (
            <span className="text-xs text-gray-500">Not uploaded</span>
          );
        },
      },
      {
        id: "assessment",
        header: "Assessment",
        meta: { width: "10%" },
        enableColumnFilter: false,
        cell: ({ row }) => {
          const assessment = assessmentsByIntern.get(row.original.id);
          if (!assessment) {
            const isAssigning = assigningInternIds.has(row.original.id);
            return (
              <button
                type="button"
                disabled={isAssigning}
                onClick={() => handleAssignAssessment(row.original.id)}
                className="inline-flex items-center gap-1.5 rounded bg-slate-900 px-2 py-1 text-xs font-semibold text-white hover:bg-slate-700 disabled:cursor-wait disabled:opacity-60"
              >
                {isAssigning && <Loader2 size={13} className="animate-spin" />}
                {isAssigning ? "Assigning..." : "Assign test"}
              </button>
            );
          }
          const isAssigning = assigningInternIds.has(row.original.id);
          const canManageSubmittedAssessment = assessment.status === "submitted";
          const isNotSubmitted = assessment.status === "expired";
          const needsQuestionFormatUpdate = assessment.question_count !== 20;
          const assessmentStatus = assessment.status === "submitted"
            ? `${Number(assessment.score ?? 0).toFixed(1)}/${assessment.total_points ?? 0}`
            : isNotSubmitted
              ? "not submitted"
              : assessment.status.replace("_", " ");
          return (
            <div className="flex min-w-0 flex-col items-start gap-1">
              <span className="break-words text-xs font-semibold text-gray-700">
                {assessmentStatus}
              </span>
              {(canManageSubmittedAssessment || isNotSubmitted || needsQuestionFormatUpdate) && (
                <>
                  {canManageSubmittedAssessment && (
                    <button
                      type="button"
                      title="View test and answers"
                      disabled={assessmentAction === `view:${assessment.id}`}
                      onClick={() => handleViewAssessment(assessment.id)}
                      className="inline-flex items-center gap-1 rounded border border-gray-300 px-2 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:cursor-wait disabled:opacity-60"
                    >
                      <Eye size={13} /> {assessmentAction === `view:${assessment.id}` ? "Loading..." : "View"}
                    </button>
                  )}
                  <button
                    type="button"
                    title="Regenerate and reassign test"
                    disabled={isAssigning}
                    onClick={() => handleAssignAssessment(row.original.id)}
                    className="inline-flex items-center gap-1 rounded border border-blue-200 px-2 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:cursor-wait disabled:opacity-60"
                  >
                    {isAssigning
                      ? <Loader2 size={13} className="animate-spin" />
                      : <RefreshCw size={13} />}
                    {isAssigning ? "Assigning..." : needsQuestionFormatUpdate ? "Update test" : "Reassign"}
                  </button>
                </>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "comment",
        header: "Comment",
        meta: {
          width: "9%",
        },
        cell: ({ row }) => (
          <CommentInput
            internId={row.original.id}
            initialValue={row.original.comment}
            onSaved={(comment) =>
              handleCommentSaved(row.original.id, comment)
            }
          />
        ),
      },
    ],
    [
      navigate,
      handleStatusChange,
      handleCommentSaved,
      handleResumeAction,
      handleAssignAssessment,
      handleViewAssessment,
      assigningInternIds,
      assessmentsByIntern,
      assessmentAction,
      resumeAction,
    ]
  );

  return (
    <div className="admin-dashboard min-h-screen bg-gray-50">
      <div className="admin-dashboard-content w-full space-y-0">
        {/* Analytics */}
        {!loading && <RegistrationAnalytics analytics={analytics} />}

        <section className="admin-dashboard-grid-section" aria-label="Intern details">
          {loading ? (
            <div className="rounded-md border bg-white p-10 text-center text-gray-500">
              Loading interns...
            </div>
          ) : (
            <InternTable columns={columns} data={interns} />
          )}
        </section>
      </div>
      {reviewAssessment && (
        <AssessmentReview
          assessment={reviewAssessment}
          onClose={() => setReviewAssessment(null)}
          onScoreSaved={handleScoreSaved}
        />
      )}
    </div>
  );
}
