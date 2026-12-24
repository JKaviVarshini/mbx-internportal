import FloatingInput from "@/components/FloatingInput";

export default function EducationSection({
  formData,
  errors,
  touched,
  handleChange,
}) {
  return (
    <div>
      {/* ========================= */}
      {/* Education Details */}
      {/* ========================= */}

      <h2 className="mb-6 text-xl font-bold text-gray-900">
        Education Details
      </h2>

      <div className="space-y-6">
        {/* College */}
        <div>
          <FloatingInput
            label="College / University"
            required
            value={formData.college}
            onChange={(e) =>
              handleChange(
                "college",
                e.target.value
              )
            }
          />

          {touched.college &&
            errors.college && (
              <p className="mt-1 text-sm text-red-500">
                {errors.college}
              </p>
            )}
        </div>

        {/* Degree */}
        <div>
          <select
            value={formData.degree}
            onChange={(e) =>
              handleChange(
                "degree",
                e.target.value
              )
            }
            className="
              w-full
              bg-gray-100
              px-4
              py-4
              border-b
              border-gray-400
              outline-none
            "
          >
            <option value="">
              Degree / Qualification*
            </option>

            <option value="B.Tech">B.Tech</option>
            <option value="B.E">B.E</option>
            <option value="BCA">BCA</option>
            <option value="B.Sc">B.Sc</option>
            <option value="M.Tech">M.Tech</option>
            <option value="MCA">MCA</option>
            <option value="MBA">MBA</option>
            <option value="M.Sc">M.Sc</option>
            <option value="M.Sc">Others</option>
          </select>

          {touched.degree &&
            errors.degree && (
              <p className="mt-1 text-sm text-red-500">
                {errors.degree}
              </p>
            )}
        </div>

        {/* Graduation Year */}
        <div>
          <select
            value={formData.graduationYear}
            onChange={(e) =>
              handleChange(
                "graduationYear",
                e.target.value
              )
            }
            className="
              w-full
              bg-gray-100
              px-4
              py-4
              border-b
              border-gray-400
              outline-none
            "
          >
            <option value="">
              Graduation Year*
            </option>

            {Array.from(
              { length: 11 },
              (_, i) => 2020 + i
            ).map((year) => (
              <option
                key={year}
                value={year}
              >
                {year}
              </option>
            ))}
          </select>

          {touched.graduationYear &&
            errors.graduationYear && (
              <p className="mt-1 text-sm text-red-500">
                {errors.graduationYear}
              </p>
            )}
        </div>
      </div>
    </div>
  );
}
 
