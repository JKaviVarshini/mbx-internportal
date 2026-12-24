import { Navigate, Outlet } from "react-router-dom";
import { isAdminLoggedIn } from "@/utils/adminAuth";

export default function AdminRoute() {
  
  if (!isAdminLoggedIn()) {
    return <Navigate to="/admin/login" replace />;
  }

  return <Outlet />;
}