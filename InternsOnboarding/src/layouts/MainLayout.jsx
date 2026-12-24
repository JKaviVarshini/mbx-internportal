import { Outlet } from "react-router-dom";
import { NavBar } from "@/components/NavBar";
import { HeroBackground } from "@/components/HeroBackground";

export default function MainLayout() {
  return (
    <div className="relative flex h-svh flex-col overflow-hidden bg-background">
      <HeroBackground />
      <NavBar />

      <main className="relative z-10 flex-1 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
}