import { useCallback } from "react";
import { useDropzone } from "react-dropzone";
import {
  UploadCloud,
  FileText,
  Trash2,
  RefreshCcw,
  CheckCircle2,
} from "lucide-react";

const MAX_SIZE = 10 * 1024 * 1024;

const ACCEPTED_TYPES = {
  "application/pdf": [".pdf"],
  "application/msword": [".doc"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    [".docx"],
};

export default function ResumeUploadCard({
  file,
  existingResume,
  error,
  onFileChange,
}) {
  const onDrop = useCallback(
    (acceptedFiles, rejectedFiles) => {
      if (rejectedFiles.length > 0) {
        const rejected = rejectedFiles[0];

        if (rejected.errors[0]?.code === "file-too-large") {
          onFileChange(null, "Resume size must not exceed 10 MB.");
          return;
        }

        onFileChange(
          null,
          "Only PDF, DOC and DOCX files are allowed."
        );
        return;
      }

      if (acceptedFiles.length > 0) {
        onFileChange(acceptedFiles[0], "");
      }
    },
    [onFileChange]
  );

  const {
    getRootProps,
    getInputProps,
    isDragActive,
    open,
  } = useDropzone({
    onDrop,
    accept: ACCEPTED_TYPES,
    maxSize: MAX_SIZE,
    multiple: false,
    noClick: true,
  });

  if (file) {
  return (
    <div className="rounded-xl border border-green-200 bg-green-50 p-6 transition">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        {/* File Details */}
        <div className="flex gap-4 min-w-0">
          <div className="flex-shrink-0 rounded-lg bg-green-100 p-3">
            <FileText className="h-7 w-7 text-green-700" />
          </div>

          <div className="min-w-0 flex-1">
            <h4 className="truncate font-semibold text-gray-900">
              {file.name}
            </h4>

            <p className="mt-1 text-sm text-gray-500">
              {(file.size / 1024 / 1024).toFixed(2)} MB
            </p>

            <div className="mt-3 flex items-center gap-2 text-sm text-green-700">
              <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
              Ready to upload
            </div>
          </div>
        </div>

        {/* Buttons */}
        <div className="flex flex-col gap-3 sm:flex-row lg:flex-col xl:flex-row">
          {existingResume?.url && (
            <a
              href={existingResume.url}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-2 rounded-lg border border-blue-300 bg-white px-4 py-2 text-sm transition hover:bg-blue-100"
            >
              <FileText className="h-4 w-4" />
              View
            </a>
          )}

          <button
            type="button"
            onClick={open}
            className="flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm transition hover:bg-gray-100"
          >
            <RefreshCcw className="h-4 w-4" />
            Replace
          </button>

          <button
            type="button"
            onClick={() => onFileChange(null, "")}
            className="flex items-center justify-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2 text-sm text-red-600 transition hover:bg-red-50"
          >
            <Trash2 className="h-4 w-4" />
            Remove
          </button>
        </div>
      </div>

      <input {...getInputProps()} />
    </div>
  );
}

  if (existingResume) {
    return (
      <div className="rounded-xl border border-blue-200 bg-blue-50 p-6 transition">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 gap-4">
            <div className="flex-shrink-0 rounded-lg bg-blue-100 p-3">
              <FileText className="h-7 w-7 text-blue-700" />
            </div>

            <div className="min-w-0 flex-1">
              <h4 className="truncate font-semibold text-gray-900">
                {existingResume.name}
              </h4>
              <p className="mt-1 text-sm text-blue-700">
                Current uploaded resume
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <a
              href={existingResume.url}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-2 rounded-lg border border-blue-300 bg-white px-4 py-2 text-sm transition hover:bg-blue-100"
            >
              <FileText className="h-4 w-4" />
              View
            </a>

            <button
              type="button"
              onClick={open}
              className="flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm text-white transition hover:bg-blue-800"
            >
              <RefreshCcw className="h-4 w-4" />
              Replace
            </button>
          </div>
        </div>

        <input {...getInputProps()} />

        {error && (
          <p className="mt-3 text-sm font-medium text-red-600">
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <>
      <div
        {...getRootProps()}
        className={`cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition-all
        ${
          isDragActive
            ? "border-violet-500 bg-violet-50"
            : "border-gray-300 bg-gray-50 hover:border-violet-400 hover:bg-violet-50"
        }`}
      >
        <input {...getInputProps()} />

        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-violet-100">
          <UploadCloud className="h-8 w-8 text-violet-700" />
        </div>

        <h3 className="mt-5 text-lg font-semibold text-gray-900">
          Drag & Drop your Resume
        </h3>

        <p className="mt-2 text-sm text-gray-500">
          or browse files from your computer
        </p>

        <button
          type="button"
          onClick={open}
          className="mt-6 rounded-lg bg-violet-600 px-5 py-2.5 font-medium text-white transition hover:bg-violet-700"
        >
          Browse Files
        </button>

        <div className="mt-6 text-sm text-gray-500">
          PDF • DOC • DOCX
        </div>

        <div className="mt-1 text-xs text-gray-400">
          Maximum file size: 10 MB
        </div>
      </div>

      {error && (
        <p className="mt-3 text-sm font-medium text-red-600">
          {error}
        </p>
      )}
    </>
  );
}