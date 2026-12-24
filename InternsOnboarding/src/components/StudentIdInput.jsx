export default function StudentIdInput({
  value,
  onChange,
}) {
  return (
    <div className="space-y-2">
      <label className="text-sm text-gray-500">
        Aadhar Number (Last 4 digits)
      </label>

      <div className="flex items-center rounded-sm bg-gray-100 border-b border-gray-300 px-4 py-3">
        <span className="text-lg tracking-wider text-black">
          ●●●● - ●●●● -
        </span>

        <input
          type="text"
          maxLength={4}
          value={value}
          placeholder="0000"
          onChange={(e) =>
            onChange(
              e.target.value.replace(/\D/g, "")
            )
          }
          className="
            ml-3
            w-16
            border-none
            bg-transparent
            text-gray-500
            outline-none
            placeholder:text-gray-400
          "
        />
      </div>
    </div>
  );
}