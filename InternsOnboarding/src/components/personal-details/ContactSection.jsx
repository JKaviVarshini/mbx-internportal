import PhoneInput from "react-phone-number-input";
import "react-phone-number-input/style.css";

import FloatingInput from "@/components/FloatingInput";

export default function ContactSection({
  formData,
  errors,
  touched,
  handleChange,
}) {
  return (
    <div>
      {/* ========================= */}
      {/* Contact & Other Details */}
      {/* ========================= */}

      <h2 className="mb-6 text-xl font-bold text-gray-900">
        Contact & Other Details
      </h2>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        {/* Phone Number */}
        <div>
          <div className="border-b border-gray-400 bg-gray-100 px-4 py-4">
            <PhoneInput
              international
              defaultCountry="IN"
              value={formData.phone}
              onChange={(value) =>
                handleChange(
                  "phone",
                  value || ""
                )
              }
              placeholder="Mobile Number"
            />
          </div>

          {touched.phone &&
            errors.phone && (
              <p className="mt-1 text-sm text-red-500">
                {errors.phone}
              </p>
            )}
        </div>

        {/* Email */}
        <div>
          <FloatingInput
            label="Email Address"
            required
            value={formData.email}
            onChange={(e) =>
              handleChange(
                "email",
                e.target.value
              )
            }
          />

          {touched.email &&
            errors.email && (
              <p className="mt-1 text-sm text-red-500">
                {errors.email}
              </p>
            )}
        </div>
      </div>

      {/* LinkedIn */}
      <div className="mt-6">
        <FloatingInput
          label="LinkedIn Profile URL"
          value={formData.linkedin}
          onChange={(e) =>
            handleChange(
              "linkedin",
              e.target.value
            )
          }
        />

        {touched.linkedin &&
          errors.linkedin && (
            <p className="mt-1 text-sm text-red-500">
              {errors.linkedin}
            </p>
          )}
      </div>
    </div>
  );
}