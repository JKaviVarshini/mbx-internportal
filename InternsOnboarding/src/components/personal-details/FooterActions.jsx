export default function FooterActions({
  onBack,
  onSubmit,
  loading,
  isEditMode,
}) {
  return (
    <div className="onboarding-actions flex items-center justify-between gap-3 border-t border-gray-200 px-4 py-4 sm:px-8 md:px-12 md:py-8">
      {/* Back Button */}
      <button
        type="button"
        onClick={onBack}
        disabled={loading}
        className="
          flex
          items-center
          gap-2
          rounded-full
          border-2
          border-gray-300
          px-5
          py-3
          text-sm
          font-medium
          text-gray-700
          transition
          hover:bg-gray-50
          disabled:cursor-not-allowed
          disabled:opacity-50
        "
      >
        ← Back
      </button>

      {/* Submit / Update Button */}
      <button
        type="button"
        onClick={onSubmit}
        disabled={loading}
        className={`
          rounded-full
          px-6
          py-3
          text-sm
          font-medium
          text-white
          shadow-sm
          transition

          ${
            loading
              ? "cursor-not-allowed bg-gray-400"
              : "bg-gradient-to-r from-violet-600 to-blue-500 hover:opacity-90"
          }
        `}
      >
        {loading
          ? isEditMode
            ? "Updating..."
            : "Submitting..."
          : isEditMode
          ? "Update Details"
          : "Register"}
      </button>
    </div>
  );
}