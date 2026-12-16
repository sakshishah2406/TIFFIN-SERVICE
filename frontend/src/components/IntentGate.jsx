import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getIntent } from "../lib/intent";

// /admin has its own sign-in, so signed-out visitors stay on it instead of going to /welcome.
const OPEN = ["/welcome", "/login", "/register", "/admin"];

export default function IntentGate() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <p className="py-20 text-center text-ink/50">Opening the dabba…</p>;
  }

  if (user?.role === "CUSTOMER" && user.allergyOnboarded === false && location.pathname !== "/onboarding/allergies") {
    return <Navigate to="/onboarding/allergies" replace />;
  }

  if (user && location.pathname === "/welcome") {
    const home = user.role === "PROVIDER" ? "/kitchen" : user.role === "ADMIN" ? "/admin" : "/dashboard";
    return <Navigate to={home} replace />;
  }

  if (!user && !getIntent() && !OPEN.includes(location.pathname)) {
    return <Navigate to="/welcome" replace />;
  }

  return <Outlet />;
}
