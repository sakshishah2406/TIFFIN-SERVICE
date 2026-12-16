import { useState } from "react";
import { Link } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import Admin from "./Admin";

const HOME = { CUSTOMER: "/dashboard", PROVIDER: "/kitchen" };

/**
 * /admin: an admin sign-in form when signed out, the admin portal once an admin is signed in.
 * Customer and kitchen accounts are turned away here rather than sent elsewhere.
 */
export default function AdminPortal() {
  const { user, loading, logout } = useAuth();

  if (loading) return <p className="py-20 text-center text-ink/50">Opening admin…</p>;
  if (user?.role === "ADMIN") return <Admin />;

  if (user) {
    return (
      <div className="mx-auto max-w-md py-10 text-center">
        <ShieldCheck size={32} className="mx-auto text-rust" />
        <h1 className="mt-4 font-display text-3xl">Admins only</h1>
        <p className="mt-3 text-sm text-ink/60">
          You're signed in as {user.name} ({user.role.toLowerCase()}). Sign out to use an admin account.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to={HOME[user.role] || "/"} className="rounded-full border border-ink/10 px-5 py-2.5 text-sm">
            Go to my page
          </Link>
          <button type="button" onClick={logout} className="rounded-full bg-ink px-5 py-2.5 text-sm text-cream">
            Sign out
          </button>
        </div>
      </div>
    );
  }

  return <AdminSignIn />;
}

function AdminSignIn() {
  const { login, logout } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(() => {
    const reason = sessionStorage.getItem("dabba_signout_reason") || "";
    sessionStorage.removeItem("dabba_signout_reason");
    return reason;
  });

  async function onSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const signedIn = await login(identifier, password);
      if (signedIn.role !== "ADMIN") {
        // Don't leave a customer or kitchen signed in from the admin form.
        logout();
        setError("That account isn't an admin. Customers and kitchens sign in from the main sign-in page.");
      }
    } catch (err) {
      setError(err.response?.data?.message || "Could not sign in");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-6">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-ink text-cream">
          <ShieldCheck size={20} />
        </span>
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-rust">DabbaFlow admin</p>
          <h1 className="font-display text-3xl">Admin sign in</h1>
        </div>
      </div>
      <form onSubmit={onSubmit} className="paper-card mt-6 space-y-4 rounded-3xl p-6">
        <label className="block text-sm">
          Email, phone or account ID
          <input
            required
            autoComplete="username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            className="mt-2 w-full rounded-2xl border border-ink/10 bg-white/80 px-4 py-3"
          />
        </label>
        <label className="block text-sm">
          Password
          <input
            required
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-2 w-full rounded-2xl border border-ink/10 bg-white/80 px-4 py-3"
          />
        </label>
        {error && <p className="text-sm text-rust">{error}</p>}
        <button type="submit" disabled={busy} className="w-full rounded-full bg-ink py-3 text-cream disabled:opacity-60">
          {busy ? "Signing in…" : "Sign in to admin"}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-ink/50">
        Not an admin? <Link to="/welcome" className="text-rust">Go to DabbaFlow</Link>
      </p>
    </div>
  );
}
