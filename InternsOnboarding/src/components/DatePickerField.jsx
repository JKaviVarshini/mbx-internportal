import DatePicker from "react-datepicker";
import { CalendarIcon } from "lucide-react";

export default function DatePickerField({
  value,
  onChange,
}) {
  return (
    <div className="w-full space-y-2">
      <label className="block text-sm font-medium text-gray-500">
        Date of Birth
      </label>

      <div className="relative w-full">
        <DatePicker
          selected={value}
          onChange={onChange}
          wrapperClassName="w-full"
          placeholderText="Select Date"
          dateFormat="dd/MM/yyyy"
          openToDate={
            value ??
            new Date(
              new Date().getFullYear() - 21,
              0,
              1
            )
          }
          minDate={new Date(1995, 0, 1)}
          maxDate={new Date()}
          showMonthDropdown
          showYearDropdown
          dropdownMode="scroll"
          scrollableYearDropdown
          yearDropdownItemNumber={50}
          showPopperArrow={false}
          popperPlacement="bottom-start"
          calendarClassName="rounded-xl border border-gray-200 shadow-xl"
          className="w-full rounded-md bg-gray-100 px-4 py-4 pr-12 text-base text-gray-900 outline-none transition hover:bg-gray-200 focus:ring-2 focus:ring-violet-500"
        />

        <CalendarIcon
          size={20}
          className="pointer-events-none absolute right-4 top-1/2 z-10 -translate-y-1/2 text-gray-500"
        />
      </div>
    </div>
  );
}