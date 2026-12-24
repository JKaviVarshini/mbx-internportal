import SidebarNav from "@/components/SidebarNav";

import PersonalInfoSection from "@/components/personal-details/PersonalInfoSection";
import ContactSection from "@/components/personal-details/ContactSection";
import EducationSection from "@/components/personal-details/EducationSection";
import ResumeSection from "@/components/personal-details/ResumeSection";
import FooterActions from "@/components/personal-details/FooterActions";
import "./onboarding.css";

export default function PersonalDetailsPage({
  formData,
  errors,
  touched,
  handleChange,
  handleResumeChange,
  existingResume,
  onBack,
  onSubmit,
  loading,
  isEditMode,
  assessmentContent,
}) {
  const normalizedFormData = {
    ...formData,
    domains: Array.isArray(formData?.domains)
      ? formData.domains
      : formData?.domain
        ? Array.isArray(formData.domain)
          ? formData.domain
          : [formData.domain]
        : [],
  };

  return (
    <div className="onboarding-step-page bg-[#f5f5f7]">
      <div className="onboarding-step-card w-full bg-white">
        <div className="onboarding-step-layout">

          {/* ========================= */}
          {/* Sidebar */}
          {/* ========================= */}

          <SidebarNav
            sections={[
              {
                id: 1,
                title: "Verification",
                completed: true,
              },
              {
                id: 2,
                title: "Personal Details",
                active: true,
              },
            ]}
            onSectionClick={(section) => {
              if (section.id === 1) {
                onBack?.();
              }
            }}
            assessmentContent={assessmentContent}
          />

          {/* ========================= */}
          {/* Main Content */}
          {/* ========================= */}

          <div className="onboarding-step-main">

            {/* ========================= */}
            {/* Scrollable Content */}
            {/* ========================= */}

            <div className="onboarding-step-scroll">

              {/* Step */}
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">
                Step 4/4
              </p>

              {/* Heading */}
              <h1 className="mt-2 text-3xl font-bold text-gray-900 sm:text-4xl">
                {isEditMode
                  ? "Update Personal Details"
                  : "Personal Details"}
              </h1>

              {/* Description */}
              <p className="mt-4 max-w-4xl text-base leading-7 text-gray-600">
                {isEditMode ? (
                  <>
                    Review and update your registration details below. You may
                    update your contact information, educational details, and
                    resume. Student ID, Name and Date of Birth cannot be
                    modified after registration.
                  </>
                ) : (
                  <>
                    Please provide your contact, educational details, and upload
                    your latest resume to complete your intern registration.
                  </>
                )}
              </p>

              {/* ========================= */}
              {/* Edit Mode Banner */}
              {/* ========================= */}

              {isEditMode && (
                <div className="mt-8 rounded-xl border border-blue-200 bg-blue-50 px-5 py-5">
                  <div className="flex items-start gap-4">
                    <div className="text-xl">
                      ℹ️
                    </div>

                    <div>
                      <p className="font-semibold text-blue-900">
                        Update Registration
                      </p>

                      <p className="mt-2 text-sm leading-6 text-blue-700">
                        Your registration has been loaded successfully. You may
                        update your contact information, educational details,
                        and resume before saving your changes. Student ID,
                        Name and Date of Birth cannot be modified after
                        registration because these details are used for identity
                        verification and onboarding.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* ========================= */}
              {/* Form Sections */}
              {/* ========================= */}

              <div className="onboarding-step-form mt-10 max-w-6xl space-y-6">

                {/* Personal Information */}

                <PersonalInfoSection
                  formData={normalizedFormData}
                  errors={errors}
                  touched={touched}
                  handleChange={handleChange}
                  isEditMode={isEditMode}
                  showNameFields={false}
                />

                {/* Contact */}

                <ContactSection
                  formData={normalizedFormData}
                  errors={errors}
                  touched={touched}
                  handleChange={handleChange}
                />

                {/* Education */}

                <EducationSection
                  formData={normalizedFormData}
                  errors={errors}
                  touched={touched}
                  handleChange={handleChange}
                />

                {/* Resume */}

                {!isEditMode && (
                  <ResumeSection
                    formData={normalizedFormData}
                    errors={errors}
                    handleResumeChange={handleResumeChange}
                  />
                )}

                {isEditMode && (
                  <ResumeSection
                    formData={normalizedFormData}
                    errors={errors}
                    handleResumeChange={handleResumeChange}
                    existingResume={existingResume}
                  />
                )}
              </div>

            </div>

            {/* ========================= */}
            {/* Sticky Footer */}
            {/* ========================= */}

            <div className="border-t border-gray-200 bg-white">
              <FooterActions
                onBack={onBack}
                onSubmit={onSubmit}
                loading={loading}
                isEditMode={isEditMode}
              />
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}