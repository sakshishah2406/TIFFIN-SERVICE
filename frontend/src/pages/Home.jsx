import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { homePath } from "../lib/intent";

export default function Home() {
  const { user, loading } = useAuth();

  if (loading) {
    return <p className="py-20 text-center text-ink/50">Opening the dabba…</p>;
  }

  return <Navigate to={homePath(user)} replace />;
}
