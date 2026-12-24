import { BrowserRouter, Routes, Route } from "react-router-dom";

import MainLayout from "./layouts/MainLayout";

import LandingPage from "./pages/LandingPage";
import OnboardingPage from "./pages/Onboarding/OnboardingPage";
import RegistrationSuccessPage from "./pages/Onboarding/RegistrationSuccessPage";
import AssessmentPage from "./pages/Onboarding/AssessmentPage";

import AdminLoginPage from "./pages/Admin/AdminLoginPage";
import AdminDashboard from "./pages/Admin/AdminDashboard";
import AdminInternPage from "./pages/Admin/AdminInternPage";

import AdminRoute from "./Routes/AdminRoute";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<MainLayout />}>
          {/* Public Routes */}
          <Route
            path="/"
            element={<LandingPage />}
          />

          <Route
            path="/onboarding"
            element={<OnboardingPage />}
          />

          <Route
            path="/registration-success"
            element={<RegistrationSuccessPage />}
          />

          <Route
            path="/assessment"
            element={<AssessmentPage />}
          />

          {/* Admin Login */}
          <Route
            path="/admin/login"
            element={<AdminLoginPage />}
          />

          {/* Protected Admin Routes */}
          <Route element={<AdminRoute />}>
            <Route
              path="/admin/dashboard"
              element={<AdminDashboard />}
            />

            <Route
              path="/admin/intern/:userId"
              element={<AdminInternPage />}
            />
          </Route>
        </Route>

        {/* Catch-all Route */}
        <Route
          path="*"
          element={<LandingPage />}
        />
      </Routes>
    </BrowserRouter>
  );
}