import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../api/client";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [identifier, setIdentifier] = useState("ananya@dabba.test");
  const [password, setPassword] = useState("password123");
  const [error, setError] = useState(() => {
    const reason = sessionStorage.getItem("dabba_signout_reason") || "";
    sessionStorage.removeItem("dabba_signout_reason");
    return reason;
  });

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    try {
      const user = await login(identifier, password);
      const fallback = user.role === "ADMIN" ? "/admin" : user.role === "PROVIDER" ? "/kitchen" : "/dashboard";
      navigate(location.state?.from || fallback);
    } catch (err) {
      setError(err.response?.data?.message || "Could not sign in");
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="font-display text-4xl">Welcome back</h1>
      <p className="mt-2 text-sm text-ink/60">
        Email, phone, or account ID — ananya@dabba.test / 9876543210 · password123
      </p>
      <form onSubmit={onSubmit} className="paper-card mt-6 space-y-4 rounded-3xl p-6">
        <label className="block text-sm">
          Email or user ID
          <input
            type="text"
            autoComplete="username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="Email, phone, or account ID"
            className="mt-2 w-full rounded-2xl border border-ink/10 bg-white/80 px-4 py-3"
          />
        </label>
        <label className="block text-sm">
          Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-2 w-full rounded-2xl border border-ink/10 bg-white/80 px-4 py-3" />
        </label>
        {error && <p className="text-sm text-rust">{error}</p>}
        <button type="submit" className="w-full rounded-full bg-ink py-3 text-cream">Sign in</button>
        <button
          type="button"
          onClick={async () => {
            setError("");
            const { data } = await api.post("/api/auth/forgot-password", { identifier, email: identifier });
            if (data.resetToken) {
              const next = window.prompt("Reset code received. Enter a new password.", "password123");
              if (!next) return;
              await api.post("/api/auth/reset-password", { token: data.resetToken, password: next });
              setPassword(next);
              setError("Password updated. Sign in with the new password.");
            }
          }}
          className="w-full text-sm text-ink/60"
        >
          Forgot password
        </button>
      </form>
      <p className="mt-4 text-sm text-ink/60">
        New here? <Link to="/welcome" className="text-rust">Create an account</Link>
      </p>
    </div>
  );
}
