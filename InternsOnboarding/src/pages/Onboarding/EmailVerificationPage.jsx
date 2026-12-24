import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Mail,
} from "lucide-react";

import { supabase } from "@/lib/supabase";

const TOTAL_STEPS = 4;
const CURRENT_STEP = 2;

function GoogleLogo() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-5 w-5"
    >
      <path
        fill="#4285F4"
        d="M21.35 12.27c0-.79-.07-1.55-.23-2.27H12v4.3h5.24a4.48 4.48 0 0 1-1.94 2.94v2.45h3.14c1.84-1.69 2.91-4.18 2.91-7.42Z"
      />
      <path
        fill="#34A853"
        d="M12 21.75c2.63 0 4.84-.87 6.45-2.36l-3.14-2.45c-.87.58-1.98.92-3.31.92-2.54 0-4.69-1.72-5.46-4.03H3.3v2.53A9.74 9.74 0 0 0 12 21.75Z"
      />
      <path
        fill="#FBBC05"
        d="M6.54 13.83A5.85 5.85 0 0 1 6.23 12c0-.64.11-1.26.31-1.83V7.64H3.3A9.75 9.75 0 0 0 2.25 12c0 1.57.38 3.05 1.05 4.36l3.24-2.53Z"
      />
      <path
        fill="#EA4335"
        d="M12 6.14c1.43 0 2.71.49 3.72 1.45l2.79-2.79C16.84 3.23 14.63 2.25 12 2.25a9.74 9.74 0 0 0-8.7 5.39l3.24 2.53C7.31 7.86 9.46 6.14 12 6.14Z"
      />
    </svg>
  );
}

function StepProgress() {
  return (
    <div className="mb-8">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-widest text-violet-600">
          Step {CURRENT_STEP} of {TOTAL_STEPS}
        </span>
        <span className="text-[11px] font-medium text-gray-400">
          Email Verification
        </span>
      </div>
      <div className="mt-3 flex gap-1.5">
        {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
          <div
            key={i}
            className={`h-1.5 flex-1 rounded-full transition-colors ${
              i < CURRENT_STEP
                ? "bg-gradient-to-r from-violet-600 to-blue-500"
                : "bg-gray-200"
            }`}
          />
        ))}
      </div>
    </div>
  );
}

export default function EmailVerificationPage({
  formData,
  handleChange,
  onBack,
  onContinue,
}) {
  const [stage, setStage] = useState(
    formData.emailVerified ? "verified" : "email"
  );
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setStage(formData.emailVerified ? "verified" : "email");
  }, [formData.emailVerified]);

  const handleGoogleSignIn = async () => {
    setServerError("");
    setLoading(true);

    const redirectTo = `${window.location.origin}/onboarding`;

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        queryParams: {
          access_type: "offline",
          prompt: "consent",
        },
      },
    });

    setLoading(false);

    if (error) {
      setServerError(error.message || "Google sign-in failed.");
    }
  };

  const stageIcon = {
    email: <Mail size={26} className="text-violet-600" />,
    verified: <CheckCircle2 size={26} className="text-teal-600" />,
  }[stage];

  const stageTitle = {
    email: "Verify your account",
    verified: "Account verified",
  }[stage];

  const stageSubtitle = {
    email: "Continue with your Google account to proceed with onboarding.",
    verified: "Your Google account is connected — let's continue your onboarding.",
  }[stage];

  return (
    <div className="relative flex min-h-full items-center justify-center overflow-hidden bg-gradient-to-br from-slate-50 via-white to-slate-100 p-4 sm:p-6">
      {/* Decorative background accents */}
      <div className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-violet-200/40 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-blue-200/40 blur-3xl" />

      <div className="relative w-full max-w-lg">
        <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-xl shadow-slate-200/60">
          <div className="px-5 pt-7 pb-6 sm:px-10 sm:pt-8">
            <StepProgress />

            {/* Icon + heading */}
            <div className="flex flex-col items-center text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-50 ring-1 ring-violet-100">
                {stageIcon}
              </div>
              <h1 className="mt-4 text-2xl font-bold tracking-tight text-gray-900">
                {stageTitle}
              </h1>
              <p className="mt-2 max-w-sm text-sm leading-relaxed text-gray-500">
                {stageSubtitle}
              </p>
            </div>

            {serverError && (
              <div className="mt-6 flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
                <AlertCircle size={18} className="mt-0.5 shrink-0" />
                <span>{serverError}</span>
              </div>
            )}

            {stage === "email" && (
              <div className="mt-8">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={loading}
                  className="mt-2 flex w-full items-center justify-center gap-3 rounded-xl border border-gray-300 bg-white px-6 py-3.5 text-sm font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <GoogleLogo />
                  )}
                  Continue with Google
                </button>
              </div>
            )}

            {stage === "verified" && (
              <div className="mt-8">
                <div className="flex items-center justify-between rounded-xl border border-teal-100 bg-teal-50 px-4 py-3.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-100">
                      <Mail size={16} className="text-teal-700" />
                    </span>
                    <span className="truncate text-sm font-medium text-gray-700">
                      {formData.email || "Google account connected"}
                    </span>
                  </div>
                  <span className="flex shrink-0 items-center gap-1 rounded-full bg-teal-600 px-3 py-1 text-xs font-semibold text-white">
                    <CheckCircle2 size={14} />
                    Verified
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between border-t border-gray-100 bg-gray-50/60 px-5 py-4 sm:px-10 sm:py-5">
            <button
              type="button"
              onClick={onBack}
              className="flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-gray-600 transition hover:bg-gray-100 hover:text-gray-900"
            >
              <ArrowLeft size={16} />
              Back
            </button>

            {stage === "verified" && (
              <button
                type="button"
                onClick={onContinue}
                className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-500 px-7 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
              >
                Continue
                <ArrowRight size={16} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
