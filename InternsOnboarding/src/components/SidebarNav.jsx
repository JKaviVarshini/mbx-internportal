import { CheckCircle2, ChevronRight } from "lucide-react";

export default function SidebarNav({
  sections,
  assessmentContent,
  onSectionClick,
}) {
  return (
    <div className="onboarding-step-sidebar w-full border-b border-gray-200 bg-white md:w-[270px] md:border-r md:border-b-0">
      <div className="p-5 md:p-8">
        <div className="flex flex-row flex-wrap gap-4 md:flex-col md:gap-8">
          {sections.map((section) => (
            <button
              key={section.id}
              type="button"
              disabled={!onSectionClick || section.active}
              onClick={() => onSectionClick?.(section)}
              aria-current={section.active ? "step" : undefined}
              className="flex items-center gap-3 text-left enabled:cursor-pointer enabled:hover:opacity-75 disabled:cursor-default"
            >
              {section.completed ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-green-500" />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0 text-gray-500" />
              )}

              <span
                className={`text-sm font-semibold uppercase tracking-wide ${
                  section.active ? "text-black" : "text-gray-500"
                }`}
              >
                {section.title}
              </span>
            </button>
          ))}
        </div>

        {assessmentContent}
      </div>
    </div>
  );
}