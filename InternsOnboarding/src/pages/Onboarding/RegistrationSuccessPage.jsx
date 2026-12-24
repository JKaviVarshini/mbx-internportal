import { CheckCircle2, CalendarDays, Mail, Home } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";

export default function RegistrationSuccessPage() {
  const navigate = useNavigate();
  const { state } = useLocation();

  const action = state?.action ?? "registered";
  const isUpdated = action === "updated";

  const email = state?.email || "Not Available";

  const registrationTime = state?.registeredAt
    ? new Date(state.registeredAt)
    : new Date();

  const formattedTime = registrationTime.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f5f5f7] px-3 py-6 sm:px-6">
      <div className="w-full max-w-2xl rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:p-10">
        {/* Success Icon */}
        <div className="flex justify-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-green-100">
            <CheckCircle2 className="h-12 w-12 text-green-600" />
          </div>
        </div>

        {/* Heading */}
        <h1 className="mt-6 text-center text-2xl font-bold text-gray-900 sm:text-3xl">
          {isUpdated
            ? "Registration Updated Successfully"
            : "Registration Submitted Successfully"}
        </h1>

        {/* Description */}
        <p className="mt-4 text-center leading-7 text-gray-600">
          {isUpdated ? (
            <>
              Your registration details have been updated successfully.
              <br />
              The latest information has been saved and will be reviewed by our
              HR Team.
            </>
          ) : (
            <>
              Thank you for completing your intern registration.
              <br />
              Your application has been received successfully and is now under
              review by our HR Team.
            </>
          )}
        </p>

        {/* Information Card */}
        <div className="mt-10 space-y-6 rounded-lg border border-gray-200 bg-gray-50 p-6">
          <div className="flex items-start gap-4">
            <div className="rounded-md bg-violet-100 p-2">
              <CalendarDays className="h-5 w-5 text-violet-700" />
            </div>

            <div>
              <p className="text-sm text-gray-500">
                {isUpdated ? "Last Updated" : "Registration Time"}
              </p>

              <p className="mt-1 break-words font-semibold text-gray-900">
                {formattedTime}
              </p>
            </div>
          </div>

          <div className="border-t" />

          <div className="flex items-start gap-4">
            <div className="rounded-md bg-blue-100 p-2">
              <Mail className="h-5 w-5 text-blue-700" />
            </div>

            <div>
              <p className="text-sm text-gray-500">
                Registered Email
              </p>

              <p className="mt-1 break-all font-semibold text-gray-900">
                {email}
              </p>
            </div>
          </div>
        </div>

        {/* Footer Message */}
        <div className="mt-8 rounded-lg border border-green-100 bg-green-50 p-4">
          <p className="text-center text-sm leading-6 text-green-700">
            {isUpdated
              ? "Your registration has been updated successfully. Any further communication regarding your onboarding will be shared with your registered email address."
              : "Further communication regarding your onboarding will be shared with your registered email address."}
          </p>
        </div>

        {/* Button */}
        <div className="mt-10 flex justify-center">
          <button
            onClick={() => navigate("/")}
            className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-violet-600 to-blue-500 px-8 py-3 text-sm font-semibold text-white transition hover:opacity-90"
          >
            <Home size={18} />
            Go to Home
          </button>
        </div>
      </div>
    </div>
  );
}