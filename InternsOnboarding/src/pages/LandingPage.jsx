import { CheckCircle2 } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { HeroIllustration } from "@/components/HeroIllustration";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase";

const features = [
  "Easy Registration",
  "Secure Verification",
  "Personalized Dashboard",
];

export default function LandingPage() {
  const navigate = useNavigate();

  const handleStartRegistration = async () => {
    try {
      await supabase.auth.signOut();
    } catch (error) {
      console.warn("Failed to sign out previous session:", error);
    }

    navigate("/onboarding", {
      replace: true,
      state: { freshRegistration: true },
    });
  };

  const handleLogin = async () => {
    try {
      await supabase.auth.signOut();
    } catch (error) {
      console.warn("Failed to sign out previous session before login:", error);
    }

    navigate("/onboarding", {
      replace: true,
      state: { forceGoogleLogin: true },
    });
  };

  return (
    <div className="relative flex min-h-full flex-col overflow-hidden bg-background">
      <main className="relative z-10 flex flex-1 items-center justify-center px-5 py-4 sm:px-8 sm:py-6 lg:px-10 lg:py-8">
        <div className="w-full max-w-6xl">
          <div className="grid items-center gap-6 rounded-2xl border border-border/70 bg-card/90 px-6 py-6 shadow-xl shadow-indigo-500/[0.06] backdrop-blur-sm sm:px-10 sm:py-8 lg:grid-cols-2 lg:gap-12 lg:px-14 lg:py-10">
            {/* Left Section */}
            <div className="text-center lg:text-left">
              <h1 className="text-[2rem] leading-tight font-bold tracking-tight text-foreground sm:text-5xl lg:text-[3rem]">
                Welcome to Innova Launchpad
              </h1>

              <div className="mx-auto mt-4 max-w-md space-y-2 sm:mt-5 lg:mx-0">
                <p className="text-base font-medium text-foreground sm:text-lg">
                  Launch your journey with Innova.
                </p>

                <p className="text-base leading-relaxed text-muted-foreground sm:text-lg sm:leading-8">
                  Register your profile, verify your email, and get started
                  seamlessly.
                </p>
              </div>

              {/* User Actions */}
              <div className="mt-8 flex flex-col items-center gap-4 sm:mt-10 lg:items-start">
                <button
                  type="button"
                  onClick={handleStartRegistration}
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "h-12 min-w-[12rem] rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 px-10 text-base font-semibold text-white shadow-md shadow-indigo-500/30 hover:from-indigo-500 hover:to-violet-500"
                  )}
                >
                  Register Now
                </button>

                <p className="text-sm text-foreground/70">
                  Already have an account?{" "}
                  <button
                    type="button"
                    onClick={handleLogin}
                    className="font-semibold text-blue-700 underline decoration-blue-700/40 underline-offset-4 transition-colors hover:text-blue-800 hover:decoration-blue-800"
                  >
                    Log in
                  </button>
                </p>
                <p className="text-sm text-foreground/70">
                  Access the intern management dashboard.{" "}
                  <Link
                    to="/admin/login"
                    className="font-semibold text-blue-700 underline decoration-blue-700/40 underline-offset-4 transition-colors hover:text-blue-800 hover:decoration-blue-800"
                  >
                    Admin Login
                  </Link>
                </p>
              </div>
            </div>

            {/* Right Section */}
            <HeroIllustration />
          </div>

          {/* Features */}
          <ul className="mt-5 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-8 lg:mt-6">
            {features.map((feature) => (
              <li
                key={feature}
                className="flex items-center gap-3 text-sm font-medium text-foreground/85 sm:text-base"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 ring-1 ring-emerald-100">
                  <CheckCircle2
                    className="size-5 text-emerald-600"
                    aria-hidden="true"
                  />
                </span>

                {feature}
              </li>
            ))}
          </ul>
        </div>
      </main>
    </div>
  );
}