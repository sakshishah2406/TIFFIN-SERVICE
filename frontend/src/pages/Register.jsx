import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { setIntent } from "../lib/intent";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const roleFromQuery = params.get("role") === "PROVIDER" ? "PROVIDER" : "CUSTOMER";
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", role: roleFromQuery });
  const [error, setError] = useState("");

  useEffect(() => {
    setForm((current) => ({ ...current, role: roleFromQuery }));
  }, [roleFromQuery]);

  const copy = useMemo(
    () =>
      form.role === "PROVIDER"
        ? {
            title: "List your kitchen",
            subtitle: "Create a provider account, then add your FSSAI, menus, and capacity.",
            action: "Create kitchen account",
          }
        : {
            title: "Get a daily dabba",
            subtitle: "Create a customer account, add an address, and subscribe to a kitchen.",
            action: "Create customer account",
          },
    [form.role],
  );

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    try {
      setIntent(form.role);
      const user = await register(form);
      navigate(user.role === "PROVIDER" ? "/kitchen" : "/dashboard");
    } catch (err) {
      setError(err.response?.data?.message || "Could not create account");
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <p className="text-xs uppercase tracking-[0.2em] text-rust">
        {form.role === "PROVIDER" ? "Kitchen signup" : "Customer signup"}
      </p>
      <h1 className="mt-2 font-display text-4xl">{copy.title}</h1>
      <p className="mt-2 text-sm text-ink/60">{copy.subtitle}</p>
      <form onSubmit={onSubmit} className="paper-card mt-6 space-y-4 rounded-3xl p-6">
        {[["name", "Name", "text"], ["email", "Email", "email"], ["phone", "Phone", "tel"], ["password", "Password", "password"]].map(([key, label, type]) => (
          <label key={key} className="block text-sm">
            {label}
            <input
              type={type}
              required
              value={form[key]}
              onChange={(e) => setForm({ ...form, [key]: e.target.value })}
              className="mt-2 w-full rounded-2xl border border-ink/10 bg-white/80 px-4 py-3"
            />
          </label>
        ))}
        {error && <p className="text-sm text-rust">{error}</p>}
        <button type="submit" className="w-full rounded-full bg-ink py-3 text-cream">{copy.action}</button>
      </form>
      <p className="mt-4 text-sm text-ink/60">
        Already have one? <Link to="/login" className="text-rust">Sign in</Link>
      </p>
      <button
        type="button"
        className="mt-3 text-sm text-ink/50"
        onClick={() => {
          const next = form.role === "PROVIDER" ? "CUSTOMER" : "PROVIDER";
          setIntent(next);
          setForm({ ...form, role: next });
          navigate(`/register?role=${next}`, { replace: true });
        }}
      >
        {form.role === "PROVIDER" ? "I am here for tiffin, not to list a kitchen" : "I want to put my kitchen on Dabba"}
      </button>
    </div>
  );
}
