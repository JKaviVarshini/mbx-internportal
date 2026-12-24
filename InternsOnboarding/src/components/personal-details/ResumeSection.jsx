import ResumeUploadCard from "./ResumeUploadCard";

export default function ResumeSection({
  formData,
  errors,
  handleResumeChange,
  existingResume,
}) {
  return (
    <section className="space-y-6 rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
      <div>
        <h2 className="text-2xl font-semibold text-gray-900">
          Resume Upload
        </h2>

        <p className="mt-2 text-gray-600">
          Upload your latest resume. It will be securely shared with the
          recruitment team along with your registration details.
        </p>
      </div>

      <ResumeUploadCard
        file={formData.resume}
        existingResume={existingResume}
        error={errors.resume}
        onFileChange={handleResumeChange}
      />
    </section>
  );
}