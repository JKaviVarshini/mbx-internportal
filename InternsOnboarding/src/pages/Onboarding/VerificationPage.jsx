import SidebarNav from "@/components/SidebarNav";
import StudentIdInput from "@/components/StudentIdInput";
import DatePickerField from "@/components/DatePickerField";
import FloatingInput from "@/components/FloatingInput";

import { sections } from "@/data/sections";
import "./onboarding.css";

export default function VerificationPage({
  formData,
  errors,
  touched,
  handleChange,
  onBack,
  onContinue,
  isVerificationValid,
  isEditMode,
  onPersonalDetailsClick,
  assessmentContent,
}) {
  return (
    <div className="onboarding-step-page bg-[#f5f5f7]">
      <div className="onboarding-step-card w-full bg-white">
        <div className="onboarding-step-layout">
          {/* Sidebar */}
<SidebarNav
  sections={sections}
  onSectionClick={(section) => {
    if (section.id === 4) {
      onPersonalDetailsClick?.();
    }
  }}
  assessmentContent={assessmentContent}
/>
          {/* Main Content */}
          <div className="onboarding-step-main">
            {/* Scrollable Content */}
            <div className="onboarding-step-scroll">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">
                Step 3/4
              </p>

              <h1 className="mt-2 text-3xl font-bold text-gray-900 sm:text-4xl">
                {isEditMode
                  ? "Review Verification Details"
                  : "Other Verification"}
              </h1>

              <p className="mt-4 max-w-4xl text-base leading-7 text-gray-600">
                {isEditMode ? (
                  <>
                    We found an existing registration associated with your
                    email. Please review your information before continuing.
                  </>
                ) : (
                  <>
                    Please fill the following details <b>as per Aadhaar Card</b>{" "}
                    for the purpose of authentication.
                  </>
                )}
              </p>

              {/* Existing Registration Banner */}
              {isEditMode && (
                <div className="mt-8 rounded-xl border border-blue-200 bg-blue-50 px-5 py-5">
                  <div className="flex items-start gap-4">
                    <div className="text-xl">ℹ️</div>

                    <div>
                      <p className="font-semibold text-blue-900">
                        Existing Registration Found
                      </p>

                      <p className="mt-2 text-sm leading-6 text-blue-700">
                        Student ID, Name and Date of Birth cannot be modified
                        after registration because these details are used to
                        generate your Intern ID.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Form */}
              <div className="mt-10 w-full max-w-5xl space-y-8">
                {/* Student ID */}
                <div className="max-w-2xl">
                  {isEditMode ? (
                    <FloatingInput
                      label="Student ID"
                      value={formData.studentId}
                      disabled
                      onChange={() => {}}
                    />
                  ) : (
                    <>
                      <StudentIdInput
                        value={formData.studentId}
                        onChange={(value) =>
                          handleChange("studentId", value)
                        }
                      />

                      {touched.studentId && errors.studentId && (
                        <p className="mt-2 text-sm text-red-500">
                          {errors.studentId}
                        </p>
                      )}
                    </>
                  )}
                </div>

                {/* Date of Birth */}
                <div className="max-w-sm">
                  <DatePickerField
                    value={formData.dob}
                    disabled={isEditMode}
                    onChange={(value) => {
                      if (!isEditMode) {
                        handleChange("dob", value);
                      }
                    }}
                  />

                  {touched.dob && errors.dob && (
                    <p className="mt-2 text-sm text-red-500">
                      {errors.dob}
                    </p>
                  )}
                </div>

                {/* Names */}
                <div className="grid max-w-5xl grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 sm:gap-8">
                  <div>
                    <FloatingInput
                      label="First Name"
                      required
                      value={formData.firstName}
                      disabled={isEditMode}
                      onChange={(e) => {
                        if (!isEditMode) {
                          handleChange("firstName", e.target.value);
                        }
                      }}
                    />

                    {touched.firstName && errors.firstName && (
                      <p className="mt-2 text-sm text-red-500">
                        {errors.firstName}
                      </p>
                    )}
                  </div>

                  <div>
                    <FloatingInput
                      label="Middle Name"
                      value={formData.middleName}
                      disabled={isEditMode}
                      onChange={(e) => {
                        if (!isEditMode) {
                          handleChange("middleName", e.target.value);
                        }
                      }}
                    />

                    {touched.middleName && errors.middleName && (
                      <p className="mt-2 text-sm text-red-500">
                        {errors.middleName}
                      </p>
                    )}
                  </div>

                  <div>
                    <FloatingInput
                      label="Last Name"
                      required
                      value={formData.lastName}
                      disabled={isEditMode}
                      onChange={(e) => {
                        if (!isEditMode) {
                          handleChange("lastName", e.target.value);
                        }
                      }}
                    />

                    {touched.lastName && errors.lastName && (
                      <p className="mt-2 text-sm text-red-500">
                        {errors.lastName}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="onboarding-step-footer flex items-center justify-between border-t border-gray-200 bg-white px-10 py-6 lg:px-16">
              <button
                type="button"
                onClick={onBack}
                className="flex items-center gap-2 rounded-full border-2 border-gray-300 px-5 py-3 text-sm font-medium text-gray-700 transition hover:bg-gray-50 sm:px-8"
              >
                ← Back
              </button>

              <button
                type="button"
                disabled={!isVerificationValid}
                onClick={onContinue}
                className={`rounded-full px-10 py-3 text-sm font-medium text-white shadow-sm transition ${
                  isVerificationValid
                    ? "cursor-pointer bg-gradient-to-r from-violet-600 to-blue-500 hover:opacity-90"
                    : "cursor-not-allowed bg-gray-300"
                } px-7 sm:px-10`}
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}