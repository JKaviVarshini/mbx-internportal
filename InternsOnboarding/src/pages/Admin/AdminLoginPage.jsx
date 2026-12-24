import { useNavigate } from "react-router-dom";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import AdminLoginForm from "@/components/admin/AdminLoginForm";

export default function AdminLoginPage() {
  const navigate = useNavigate();

  return (
    <div className="admin-login-page relative flex min-h-full items-center justify-center overflow-hidden px-4 py-10 sm:px-6">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-32 -top-40 h-96 w-96 rounded-full bg-indigo-200/40 blur-3xl" />
        <div className="absolute -bottom-40 -right-24 h-[28rem] w-[28rem] rounded-full bg-violet-200/40 blur-3xl" />
      </div>

      <div className="relative w-full max-w-md">
        <div className="mb-7 text-center">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-xl shadow-indigo-500/25 ring-4 ring-white">
            <ShieldCheck size={30} strokeWidth={1.8} />
          </div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.22em] text-indigo-600">
            Innova Launchpad
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Admin portal
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-500">
            Sign in to manage intern registrations and onboarding.
          </p>
        </div>

        <AdminLoginForm />

        <button
          type="button"
          onClick={() => navigate("/")}
          className="mx-auto mt-6 flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-slate-500 transition hover:bg-white/70 hover:text-indigo-700"
        >
          <ArrowLeft size={16} />
          Back to welcome page
        </button>
      </div>
    </div>
  );
}