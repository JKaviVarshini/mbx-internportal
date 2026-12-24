import { useState } from "react";
import FloatingInput from "@/components/FloatingInput";

export default function PersonalInfoSection({
  formData,
  errors,
  touched,
  handleChange,
  isEditMode,
  showNameFields = true,
}) {
  const [customDomainInput, setCustomDomainInput] = useState("");

  const domains = [
    "Data Engineering",
    "Data Science[AI/ML]",
    "Data Modernization",
    "DataOps",
    "Business Intelligence",
    "Data Architecture",
    "Data Governance & Quality",
    "Data Visualization & Reporting",
    "Cloud & DevOps",
    "Application Development",
    "Cybersecurity",
    "Quality Engineering",
    "Digital Transformation",
  ];

  const selectedDomains = Array.isArray(formData.domains)
    ? formData.domains
    : formData.domains
      ? [formData.domains]
      : [];
  const customDomains = selectedDomains.filter(
    (domain) => !domains.includes(domain)
  );

  const handleDomainToggle = (domain) => {
    const isSelected = selectedDomains.includes(domain);

    const updatedDomains = isSelected
      ? selectedDomains.filter(
          (selectedDomain) => selectedDomain !== domain
        )
      : [...selectedDomains, domain];

    handleChange("domains", updatedDomains);
  };

  const handleAddCustomDomain = () => {
    const newDomain = customDomainInput.trim();

    if (!newDomain) {
      return;
    }

    const matchingDomain = domains.find(
      (domain) => domain.toLowerCase() === newDomain.toLowerCase()
    );
    const domainToAdd = matchingDomain || newDomain;
    const alreadySelected = selectedDomains.some(
      (domain) => domain.toLowerCase() === domainToAdd.toLowerCase()
    );

    if (!alreadySelected) {
      handleChange("domains", [...selectedDomains, domainToAdd]);
    }

    setCustomDomainInput("");
  };

  return (
    <div className="mt-10 space-y-8">
      {/* ========================= */}
      {/* Personal Details */}
      {/* ========================= */}

      {showNameFields && (
        <>
          {/* First Name + Middle Name */}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-8">
            {/* First Name */}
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
                <p className="mt-1 text-sm text-red-500">
                  {errors.firstName}
                </p>
              )}
            </div>

            {/* Middle Name */}
            <div>
              <FloatingInput
                label="Middle Name"
                value={formData.middleName}
                onChange={(e) =>
                  handleChange("middleName", e.target.value)
                }
              />

              {touched.middleName && errors.middleName && (
                <p className="mt-1 text-sm text-red-500">
                  {errors.middleName}
                </p>
              )}
            </div>
          </div>

          {/* Last Name */}
          <div className="w-full sm:w-[48%]">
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
              <p className="mt-1 text-sm text-red-500">
                {errors.lastName}
              </p>
            )}
          </div>
        </>
      )}

      {/* ========================= */}
      {/* Domain of Interest */}
      {/* ========================= */}

      <div>
        <label className="mb-4 block text-lg font-semibold">
          Domain of Interest
          <span className="ml-1 text-red-500">*</span>
        </label>

        <p className="mb-4 text-sm text-gray-500">
          Select one or more domains that interest you.
        </p>

        <details className="group relative w-full sm:max-w-md">
          <summary className="flex cursor-pointer list-none items-center justify-between rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm text-gray-700 transition hover:border-blue-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 [&::-webkit-details-marker]:hidden">
            <span>
              {selectedDomains.length > 0
                ? `${selectedDomains.length} ${
                    selectedDomains.length === 1 ? "domain" : "domains"
                  } selected`
                : "Select one or more domains"}
            </span>
            <svg
              aria-hidden="true"
              className="ml-3 size-4 shrink-0 transition-transform group-open:rotate-180"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="m6 9 6 6 6-6"
              />
            </svg>
          </summary>

          <div className="absolute z-10 mt-2 max-h-80 w-full overflow-y-auto rounded-lg border border-gray-200 bg-white p-2 shadow-lg">
            {domains.map((domain) => (
              <label
                key={domain}
                className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm text-gray-700 hover:bg-blue-50"
              >
                <input
                  type="checkbox"
                  checked={selectedDomains.includes(domain)}
                  onChange={() => handleDomainToggle(domain)}
                  className="size-4 accent-blue-600"
                />
                {domain}
              </label>
            ))}

            {customDomains.length > 0 && (
              <div className="mt-2 border-t border-gray-200 pt-2">
                <p className="px-3 py-1 text-xs font-semibold text-gray-500">
                  Your added domains
                </p>
                {customDomains.map((domain) => (
                  <label
                    key={domain}
                    className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm text-gray-700 hover:bg-blue-50"
                  >
                    <input
                      type="checkbox"
                      checked={selectedDomains.includes(domain)}
                      onChange={() => handleDomainToggle(domain)}
                      className="size-4 accent-blue-600"
                    />
                    {domain}
                  </label>
                ))}
              </div>
            )}

            <div className="mt-2 border-t border-gray-200 p-2">
              <p className="mb-2 text-xs text-gray-500">
                Can’t find your domain in the options? Add it here.
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customDomainInput}
                  onChange={(event) => setCustomDomainInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      handleAddCustomDomain();
                    }
                  }}
                  placeholder="Your domain"
                  aria-label="Your domain"
                  className="min-w-0 flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-700 outline-none transition placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
                <button
                  type="button"
                  onClick={handleAddCustomDomain}
                  disabled={!customDomainInput.trim()}
                  className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Add
                </button>
              </div>
            </div>
          </div>
        </details>

        {selectedDomains.length > 0 && (
          <div className="mt-3 flex w-full flex-wrap gap-2 sm:max-w-md" aria-live="polite">
            {selectedDomains.map((domain) => (
              <span
                key={domain}
                className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-sm font-medium text-blue-700"
              >
                {domain}
              </span>
            ))}
          </div>
        )}

        {touched.domains && errors.domains && (
          <p className="mt-2 text-sm text-red-500">
            {errors.domains}
          </p>
        )}
      </div>
    </div>
  );
}