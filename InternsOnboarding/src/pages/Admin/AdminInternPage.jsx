import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import PersonalInfoSection from "@/components/personal-details/PersonalInfoSection";
import ContactSection from "@/components/personal-details/ContactSection";
import EducationSection from "@/components/personal-details/EducationSection";

import { validators } from "@/utils/validations";
import { toast } from "sonner";

import {
    getIntern,
    updateIntern,
} from "@/services/adminService";
import "./admin-dashboard.css";

export default function AdminInternPage() {
    const navigate = useNavigate();
    const { userId } = useParams();

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [formData, setFormData] = useState({
        email: "",

        studentId: "",
        internId: "",

        dob: null,

        firstName: "",
        middleName: "",
        lastName: "",

        phone: "",
        linkedin: "",

        college: "",
        degree: "",
        graduationYear: "",

        // NEW: domains is an array
        domains: [],

        status: "pending",
        comment: "",

        resume: null,
    });

    const [errors, setErrors] = useState({});
    const [touched, setTouched] = useState({});

    const updateFormData = (values) => {
        setFormData((prev) => ({
            ...prev,
            ...values,
        }));
    };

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
            const error = validator(value);

            setErrors((prev) => {
                const updatedErrors = {
                    ...prev,
                };

                if (error) {
                    updatedErrors[field] = error;
                } else {
                    delete updatedErrors[field];
                }

                return updatedErrors;
            });
        }
    };

    useEffect(() => {
        const loadIntern = async () => {
            if (!userId) {
                toast.error("Invalid intern ID.");
                navigate("/admin/dashboard");
                return;
            }

            try {
                setLoading(true);

                const intern = await getIntern(userId);

                if (!intern) {
                    throw new Error("Intern not found.");
                }

                /*
                 * domains is now stored as text[].
                 *
                 * Normalization also handles old records where
                 * domain may still be returned as a string.
                 */
                let domains = [];

                if (Array.isArray(intern.domains)) {
                    domains = intern.domains;
                } else if (
                    typeof intern.domains === "string" &&
                    intern.domains.trim()
                ) {
                    domains = [intern.domains];
                } else if (
                    typeof intern.domain === "string" &&
                    intern.domain.trim()
                ) {
                    // Backward compatibility for old records
                    domains = [intern.domain];
                }

                updateFormData({
                    email: intern.email || "",

                    studentId: intern.student_id || "",
                    internId: intern.intern_id || "",

                    dob: intern.dob
                        ? new Date(intern.dob)
                        : null,

                    firstName: intern.first_name || "",
                    middleName: intern.middle_name || "",
                    lastName: intern.last_name || "",

                    phone: intern.phone || "",
                    linkedin: intern.linkedin_url || "",

                    college: intern.college || "",
                    degree: intern.degree || "",

                    graduationYear:
                        intern.graduation_year
                            ? String(intern.graduation_year)
                            : "",

                    // NEW
                    domains,

                    status: intern.status || "pending",
                    comment: intern.comment || "",

                    resume: null,
                });
            } catch (err) {
                console.error(
                    "Failed to load intern:",
                    err
                );

                toast.error(
                    "Unable to load intern."
                );

                navigate("/admin/dashboard");
            } finally {
                setLoading(false);
            }
        };

        loadIntern();
    }, [userId, navigate]);

    const validateForm = () => {
        const fields = [
            "firstName",
            "middleName",
            "lastName",
            "phone",
            "linkedin",
            "email",
            "college",
            "degree",
            "graduationYear",
            "domains",
        ];

        const newErrors = {};
        const touchedFields = {};

        fields.forEach((field) => {
            touchedFields[field] = true;

            const validator = validators[field];

            if (validator) {
                const error = validator(
                    formData[field]
                );

                if (error) {
                    newErrors[field] = error;
                }
            }
        });

        setTouched((prev) => ({
            ...prev,
            ...touchedFields,
        }));

        setErrors(newErrors);

        return Object.keys(newErrors).length === 0;
    };

    const handleSave = async () => {
        if (!userId) {
            toast.error("Invalid intern ID.");
            return;
        }

        if (!validateForm()) {
            return;
        }

        try {
            setSaving(true);

            await updateIntern(
                userId,
                formData
            );

            toast.success(
                "Intern updated successfully."
            );

            navigate("/admin/dashboard");
        } catch (err) {
            console.error(
                "Failed to update intern:",
                err
            );

            toast.error(
                "Failed to update intern."
            );
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="admin-intern-page flex min-h-full items-center justify-center text-slate-500">
                <div className="rounded-2xl border border-slate-200 bg-white/90 px-6 py-5 text-sm font-medium shadow-lg shadow-slate-900/5">
                    Loading registration...
                </div>
            </div>
        );
    }

    return (
        <div className="admin-intern-page min-h-full px-3 py-6 sm:px-6 sm:py-8">
            <div className="mx-auto max-w-5xl space-y-5">
                {/* HEADER */}

                <div className="admin-intern-header">
                    <button
                        type="button"
                        onClick={() =>
                            navigate(
                                "/admin/dashboard"
                            )
                        }
                        className="admin-intern-back mb-5 text-sm font-semibold"
                    >
                        <span aria-hidden="true">←</span>
                        Back to dashboard
                    </button>

                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-600">
                        Candidate profile
                    </p>
                    <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
                        Intern registration
                    </h1>

                    <p className="mt-2 text-sm leading-6 text-slate-500">
                        Review and update this intern&apos;s registration details.
                    </p>
                </div>

                {/* SCROLL AREA */}

                <div className="admin-intern-form">
                    <div className="space-y-5">

                        {/* VERIFICATION INFORMATION */}

                        <div className="admin-intern-section">
                            <h2 className="mb-4 text-base font-bold tracking-tight">
                                Verification Information
                            </h2>

                            <div className="grid gap-4 md:grid-cols-3">
                                {/* Student ID */}

                                <div>
                                    <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-gray-600">
                                        Student ID
                                    </label>

                                    <input type="text" disabled value={formData.studentId || ""} className="admin-intern-readonly w-full px-3 py-2.5 text-sm" />
                                </div>

                                {/* Intern ID */}

                                <div>
                                    <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-gray-600">
                                        Intern ID
                                    </label>

                                    <input type="text" disabled value={formData.internId || ""} className="admin-intern-readonly w-full px-3 py-2.5 text-sm" />
                                </div>

                                {/* DOB */}

                                <div>
                                    <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-gray-600">
                                        Date of Birth
                                    </label>

                                    <input type="text" disabled value={formData.dob ? formData.dob.toLocaleDateString() : ""} className="admin-intern-readonly w-full px-3 py-2.5 text-sm" />
                                </div>
                            </div>
                        </div>

                        {/* REGISTRATION STATUS */}

                        <div className="admin-intern-section">
                            <h2 className="mb-4 text-base font-bold tracking-tight">
                                Registration Status
                            </h2>

                            <select
                                value={formData.status || "pending"}
                                onChange={(e) => handleChange("status", e.target.value)}
                                className="w-full max-w-sm px-3 py-2.5 text-sm font-medium capitalize"
                            >
                                <option value="pending">
                                    Pending
                                </option>

                                <option value="selected">
                                    Selected
                                </option>

                                <option value="onboarded">
                                    Onboarded
                                </option>

                                <option value="rejected">
                                    Rejected
                                </option>
                            </select>
                        </div>

                        {/* ADMIN COMMENT */}

                        <div className="admin-intern-section">
                            <h2 className="mb-4 text-base font-bold tracking-tight">
                                Admin Comment
                            </h2>

                            <textarea
                                value={formData.comment || ""}
                                onChange={(e) => handleChange("comment", e.target.value)}
                                placeholder="Add an internal comment about this intern..."
                                rows={4}
                                className="w-full px-3 py-3 text-sm leading-6 placeholder:text-slate-400"
                            />
                        </div>

                        {/* PERSONAL INFORMATION */}

                        <div className="admin-intern-section">
                            <h2 className="mb-1 text-base font-bold tracking-tight">
                                Personal information
                            </h2>
                            <PersonalInfoSection
                                formData={formData}
                                errors={errors}
                                touched={touched}
                                handleChange={handleChange}
                            />
                        </div>

                        {/* CONTACT */}

                        <div className="admin-intern-section">
                            <ContactSection
                                formData={formData}
                                errors={errors}
                                touched={touched}
                                handleChange={handleChange}
                            />
                        </div>

                        {/* EDUCATION */}

                        <div className="admin-intern-section">
                            <EducationSection
                                formData={formData}
                                errors={errors}
                                touched={touched}
                                handleChange={handleChange}
                            />
                        </div>
                    </div>
                </div>

                {/* FOOTER */}

                <div className="flex flex-col-reverse justify-end gap-3 border-t border-slate-200 pt-5 sm:flex-row">
                        <button
                            type="button"
                            onClick={() =>
                                navigate(
                                    "/admin/dashboard"
                                )
                            }
                            className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
                        >
                            Cancel
                        </button>

                        <button
                            type="button"
                            disabled={saving}
                            onClick={handleSave}
                            className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/20 transition hover:-translate-y-0.5 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {saving
                                ? "Saving..."
                                : "Save Changes"}
                        </button>
                    </div>
                </div>
        </div>
    );
}