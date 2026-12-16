import { Navigate, Route, Routes } from "react-router-dom";
import IntentGate from "./components/IntentGate";
import Layout from "./components/Layout";
import Protected from "./components/Protected";
import Home from "./pages/Home";
import Welcome from "./pages/Welcome";
import Providers from "./pages/Providers";
import ProviderDetail from "./pages/ProviderDetail";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Deliveries from "./pages/Deliveries";
import Wallet from "./pages/Wallet";
import Complaints from "./pages/Complaints";
import Profile from "./pages/Profile";
import OnboardingAllergies from "./pages/OnboardingAllergies";
import Notifications from "./pages/Notifications";
import Kitchen from "./pages/Kitchen";
import MealPlannerRoute from "./pages/MealPlannerRoute";
import AdminPortal from "./pages/AdminPortal";

export default function App() {
  return (
    <Routes>
      <Route element={<IntentGate />}>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/welcome" element={<Welcome />} />
        <Route path="/providers" element={<Providers />} />
        <Route path="/providers/:id" element={<ProviderDetail />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/onboarding/allergies" element={<Protected roles={["CUSTOMER"]}><OnboardingAllergies /></Protected>} />
        <Route path="/dashboard" element={<Protected roles={["CUSTOMER"]}><Dashboard /></Protected>} />
        <Route path="/deliveries" element={<Protected roles={["CUSTOMER", "PROVIDER", "ADMIN"]}><Deliveries /></Protected>} />
        <Route path="/wallet" element={<Protected roles={["CUSTOMER"]}><Wallet /></Protected>} />
        <Route path="/complaints" element={<Protected><Complaints /></Protected>} />
        <Route path="/profile" element={<Protected><Profile /></Protected>} />
        <Route path="/notifications" element={<Protected><Notifications /></Protected>} />
        <Route path="/kitchen" element={<Protected roles={["PROVIDER"]}><Kitchen /></Protected>} />
        <Route path="/kitchen/planner" element={<Protected roles={["PROVIDER"]}><MealPlannerRoute /></Protected>} />
        {/* /admin shows its own admin sign-in when signed out, then the portal. */}
        <Route path="/admin" element={<AdminPortal />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
      </Route>
    </Routes>
  );
}
