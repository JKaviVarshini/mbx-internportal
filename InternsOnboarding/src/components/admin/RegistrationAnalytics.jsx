import {
  Users,
  CalendarDays,
  CheckCircle2,
  Rocket,
  Clock,
  XCircle,
} from "lucide-react";

export default function RegistrationAnalytics({ analytics = {} }) {
  const cards = [
    { title: "Total registrations", value: analytics.total || 0, icon: Users, color: "indigo" },
    { title: "Recent registrations", value: analytics.recent || 0, icon: CalendarDays, color: "sky" },
    { title: "Selected", value: analytics.selected || 0, icon: CheckCircle2, color: "blue" },
    { title: "Onboarded", value: analytics.onboarded || 0, icon: Rocket, color: "emerald" },
    { title: "Pending", value: analytics.pending || 0, icon: Clock, color: "amber" },
    { title: "Rejected", value: analytics.rejected || 0, icon: XCircle, color: "rose" },
  ];

  return (
    <section className="registration-analytics">
      {/* Header */}
      <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-600">
            Overview
          </p>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
            Registration analytics
          </h2>
        </div>
        <p className="text-sm text-slate-500">
          Real-time intern registration and onboarding insights.
        </p>
      </div>

      {/* Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-6">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
            className="analytics-card group rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white to-slate-50/80 p-3 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md sm:p-4"
            >
            <div className="flex items-center justify-between gap-2">
                <div className={`analytics-icon analytics-icon-${card.color}`}>
                  <Icon size={18} strokeWidth={2.2} />
                </div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-300 transition-colors group-hover:text-indigo-400">
                Stats
              </span>
            </div>
            <p className="mt-3 text-xs font-medium leading-5 text-slate-500 sm:text-sm">
              {card.title}
            </p>
            <h3 className="mt-0.5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              {card.value}
            </h3>
            </div>
          );
        })}
      </div>
    </section>
  );
}
