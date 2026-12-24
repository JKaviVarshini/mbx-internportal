export default function FloatingInput({
  label,
  value,
  onChange,
  required = false,
}) {
  const active = value?.length > 0;
  return (
    <div className="relative">
      <div className="relative h-[58px] rounded-sm bg-gray-100">
        <input
          value={value}
          onChange={onChange}
          className="
            h-full
            w-full
            bg-transparent
            px-4
            pt-5
            outline-none
            border-0
            border-b
            border-gray-400
          "
        />

        <label
          className={`
            absolute
            left-4
            transition-all
            duration-200
            pointer-events-none
            ${
              active
                ? "top-2 text-xs text-gray-500"
                : "top-4 text-base text-gray-500"
            }
          `}
        >
          {label}
          {required && "*"}
        </label>
      </div>
    </div>
  );
}