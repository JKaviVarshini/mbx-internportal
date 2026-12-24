import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { logoutAdmin } from "@/utils/adminAuth";

export function NavBar() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const isAdminDashboard = pathname === "/admin/dashboard";
  const actionButtonClassName = cn(
    buttonVariants({
      variant: "outline",
      size: "sm",
    }),
    "h-10 rounded-full border-white/40 bg-white/10 px-4 text-white hover:border-white hover:bg-white/20 hover:text-white sm:px-7"
  );

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logoutAdmin();
      toast.success("Logged out successfully.");
      navigate("/", { replace: true });
    } catch (error) {
      console.error("Failed to log out admin:", error);
      toast.error(error.message || "Failed to log out. Please try again.");
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-50 h-16 w-full border-b border-white/10 bg-navbar shadow-lg shadow-slate-950/10">
      <div className="mx-auto flex h-full w-full max-w-[1600px] items-center justify-between px-4 sm:px-8 lg:px-12 xl:px-16">
        {/* Logo */}
        <Link
          to="/"
          className="text-lg font-bold tracking-tight text-white transition-opacity hover:opacity-90 sm:text-xl"
        >
          Innova Launchpad
        </Link>

        {/* Navigation */}
        <nav aria-label="Main navigation" className="flex items-center gap-2 sm:gap-3">
          {isAdminDashboard ? (
            <Link to="/" className={actionButtonClassName}>
              Home
            </Link>
          ) : (
            <Link
              to="/"
              className="text-sm font-medium text-white/90 hover:text-white"
            >
              Home
            </Link>
          )}

          {isAdminDashboard ? (
            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className={actionButtonClassName}
            >
              <LogOut aria-hidden="true" />
              {isLoggingOut ? "Logging out..." : "Logout"}
            </button>
          ) : (
            <Link to="/onboarding" className={actionButtonClassName}>
              Register
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}