import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ClipboardCheck } from "lucide-react";
import EmailVerificationPage from "./EmailVerificationPage";
import VerificationPage from "./VerificationPage";
import PersonalDetailsPage from "./PersonalDetailsPage";

import { validators } from "@/utils/validations";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";

import {
  createIntern,
  getInternByUser,
  getResumePublicUrl,
} from "@/services/internService";
import { getAssessmentAssignmentStatus } from "@/services/assessmentService";

export default function OnboardingPage() {
  const navigate = useNavigate();
  const location = useLocation();

  const isFreshRegistration = location.state?.freshRegistration === true;
  const shouldForceGoogleLogin = location.state?.forceGoogleLogin === true;

  const [step, setStep] = useState(2);
  const [loading, setLoading] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [existingResume, setExistingResume] = useState(null);
  const [assessmentAssigned, setAssessmentAssigned] = useState(false);

  const [formData, setFormData] = useState({
    email: "",
    emailVerified: false,

    studentId: "",
    dob: null,

    firstName: "",
    middleName: "",
    lastName: "",

    // IMPORTANT:
    // Domain of Interest is now a multi-select array
    domains: [],

    phone: "",
    linkedin: "",

    college: "",
    degree: "",
    graduationYear: "",

    resume: null,
  });

  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});

  /* =======================================
     Update Form Data
  ======================================= */

  const updateFormData = (data) => {
    setFormData((prev) => ({
      ...prev,
      ...data,
    }));
  };

  /* =======================================
     Shared Field Change Handler
  ======================================= */

  const handleChange = (field, value) => {
    updateFormData({
      [field]: value,
    });

    setTouched((prev) => ({
      ...prev,
      [field]: true,
    }));

    const validator = validators[field];

    if (validator) {
      setErrors((prev) => ({
        ...prev,
        [field]: validator(value),
      }));
    }
  };

  /* =======================================
     Resume Upload
  ======================================= */

  const handleResumeChange = (file, error = "") => {
    setFormData((prev) => ({
      ...prev,
      resume: file,
    }));

    setTouched((prev) => ({
      ...prev,
      resume: true,
    }));

    setErrors((prev) => ({
      ...prev,
      resume: error,
    }));
  };

  /* =======================================
     Load Existing Registration
  ======================================= */

  const loadExistingRegistration = async () => {
    try {
      const intern = await getInternByUser();

      if (!intern) {
        setAssessmentAssigned(false);
        return;
      }

      setIsEditMode(true);
      try {
        const { assignmentAvailable } = await getAssessmentAssignmentStatus();
        setAssessmentAssigned(assignmentAvailable);
      } catch (assessmentError) {
        console.error("Failed to check assessment assignment:", assessmentError);
        setAssessmentAssigned(false);
      }

      let loadedResume = null;

      if (intern.resume_path) {
        try {
          loadedResume = {
            name: intern.resume_path.split("/").pop() || "Resume",
            url: getResumePublicUrl(intern.resume_path),
          };
        } catch (resumeError) {
          console.error("Failed to load existing resume:", resumeError);
        }
      }

      setExistingResume(loadedResume);

      updateFormData({
        email: intern.email || "",
        emailVerified: true,

        studentId: intern.student_id || "",

        dob: intern.dob
          ? new Date(intern.dob)
          : null,

        firstName: intern.first_name || "",
        middleName: intern.middle_name || "",
        lastName: intern.last_name || "",

        /*
         * IMPORTANT:
         *
         * Database:
         * domains text[]
         *
         * Always load as an array.
         */
        domains: Array.isArray(intern.domains)
          ? intern.domains
          : intern.domains
            ? [intern.domains]
            : [],

        phone: intern.phone || "",

        linkedin: intern.linkedin_url || "",

        college: intern.college || "",

        degree: intern.degree || "",

        graduationYear: intern.graduation_year
          ? String(intern.graduation_year)
          : "",

        resume: null,
      });

      setErrors({});
      setTouched({});

    } catch (err) {
      console.error(
        "Failed to load registration:",
        err
      );
    }
  };

  /* =======================================
     After OTP Verification
     Check Existing Registration
  ======================================= */

  useEffect(() => {
    if (!formData.emailVerified) {
      return;
    }

    loadExistingRegistration();
  }, [formData.emailVerified]);

  useEffect(() => {
    if (isFreshRegistration) {
      setFormData((prev) => ({
        ...prev,
        email: "",
        emailVerified: false,
      }));

      supabase.auth.signOut().catch(() => {
        console.warn("Previous auth session could not be cleared.");
      });

      return;
    }

    let active = true;

    const syncSignedInUser = async () => {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error || !user || !active) {
        return;
      }

      const userEmail = user.email || "";

      if (!userEmail) {
        return;
      }

      updateFormData({
        email: userEmail,
        emailVerified: true,
      });
    };

    syncSignedInUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      const user = session?.user;

      if (!user || !active) {
        return;
      }

      if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
        updateFormData({
          email: user.email || "",
          emailVerified: true,
        });
      }
    });

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, [isFreshRegistration]);

  /* =======================================
     Verification Validation
  ======================================= */

  const validateVerificationPage = () => {
    const fields = [
      "studentId",
      "dob",
      "firstName",
      "middleName",
      "lastName",
    ];

    setTouched((prev) => ({
      ...prev,
      studentId: true,
      dob: true,
      firstName: true,
      middleName: true,
      lastName: true,
    }));

    const newErrors = {};

    fields.forEach((field) => {
      const validator = validators[field];

      if (validator) {
        const error = validator(formData[field]);

        if (error) {
          newErrors[field] = error;
        }
      }
    });

    setErrors((prev) => ({
      ...prev,
      ...newErrors,
    }));

    return Object.keys(newErrors).length === 0;
  };

  /* =======================================
     Personal Details Validation
     
     Resume required ONLY for new registrations.
  ======================================= */

  const validatePersonalDetails = () => {
    const fields = [
      "phone",
      "linkedin",
      "domains",
      "email",
      "college",
      "degree",
      "graduationYear",
    ];

    /*
     * Resume validation only for
     * new registration.
     */
    if (!isEditMode) {
      fields.push("resume");
    }

    const touchedFields = {};

    fields.forEach((field) => {
      touchedFields[field] = true;
    });

    setTouched((prev) => ({
      ...prev,
      ...touchedFields,
    }));

    const newErrors = {};

    fields.forEach((field) => {
      const validator = validators[field];

      if (validator) {
        const error = validator(formData[field]);

        if (error) {
          newErrors[field] = error;
        }
      }
    });

    /*
     * Additional resume validation.
     */
    if (!isEditMode && !formData.resume) {
      newErrors.resume =
        "Please upload your latest resume.";
    }

    setErrors((prev) => ({
      ...prev,
      ...newErrors,
    }));

    return Object.keys(newErrors).length === 0;
  };

  /* =======================================
     Register / Update
  ======================================= */

  const handleRegister = async () => {
    if (!formData.emailVerified) {
      toast.error(
        "Please verify your email before continuing."
      );
      return;
    }

    const isValid =
      validatePersonalDetails();

    if (!isValid) {
      return;
    }

    try {
      setLoading(true);

      /*
       * Make sure domains is always
       * sent as an array.
       */
      const payload = {
        ...formData,

        domains: Array.isArray(
          formData.domains
        )
          ? formData.domains
          : formData.domains
            ? [formData.domains]
            : [],
      };

      const intern =
        await createIntern(payload);

      const action = isEditMode
        ? "updated"
        : "registered";

      navigate(
        "/registration-success",
        {
          replace: true,

          state: {
            email: intern.email,

            registeredAt:
              action === "updated"
                ? intern.updated_at ||
                  new Date().toISOString()
                : intern.created_at,

            action,
          },
        }
      );
    } catch (error) {
      console.error(error);

      toast.error(
        error?.message ??
          "Registration failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  /* =======================================
     Continue to Personal Details
  ======================================= */

  const handleContinue = () => {
    if (validateVerificationPage()) {
      setStep(3);
    }
  };

  /* =======================================
     Verification Button State
  ======================================= */

  const isVerificationValid =
    !validators.studentId(
      formData.studentId
    ) &&
    !validators.dob(formData.dob) &&
    !validators.firstName(
      formData.firstName
    ) &&
    !validators.middleName(formData.middleName) &&
    !validators.lastName(
      formData.lastName
    );

  const assessmentContent = assessmentAssigned ? (
    <div className="mt-8 border-t border-indigo-100 pt-6">
      <div className="flex items-start gap-3">
        <ClipboardCheck
          className="mt-0.5 shrink-0 text-indigo-700"
          size={20}
        />

        <div>
          <h2 className="text-sm font-semibold text-indigo-950">
            Skill assessment assigned
          </h2>

          <p className="mt-1 text-xs leading-5 text-indigo-800">
            Complete your 8-minute assessment.
          </p>

          <button
            type="button"
            onClick={() => navigate("/assessment")}
            className="mt-3 rounded-lg bg-indigo-700 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-800"
          >
            Start assessment
          </button>
        </div>
      </div>
    </div>
  ) : null;

  /* =======================================
     Render
  ======================================= */

  return (
  <>
    {step === 2 && (
      <EmailVerificationPage
        formData={formData}
        handleChange={handleChange}
        onBack={() => navigate("/")}
        onContinue={() => setStep(3)}
      />
    )}

    {step === 3 && (
      <VerificationPage
        formData={formData}
        errors={errors}
        touched={touched}
        handleChange={handleChange}
        isVerificationValid={isVerificationValid}
        isEditMode={isEditMode}
        onBack={() => setStep(2)}
        onContinue={() => setStep(4)}
        onPersonalDetailsClick={() => setStep(4)}
        assessmentContent={assessmentContent}
      />
    )}

    {step === 4 && (
      <PersonalDetailsPage
        formData={formData}
        errors={errors}
        touched={touched}
        handleChange={handleChange}
        handleResumeChange={handleResumeChange}
        existingResume={existingResume}
        onBack={() => setStep(3)}
        onSubmit={handleRegister}
        loading={loading}
        isEditMode={isEditMode}
        assessmentContent={assessmentContent}
      />
    )}
  </>
);
}