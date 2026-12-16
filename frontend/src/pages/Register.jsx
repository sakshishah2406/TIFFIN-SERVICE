import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { setIntent } from "../lib/intent";
import AllergyPicker, { collectAllergyChoices } from "../components/AllergyPicker";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const roleFromQuery = params.get("role") === "PROVIDER" ? "PROVIDER" : "CUSTOMER";
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", role: roleFromQuery });
  const [error, setError] = useState("");
  const [step, setStep] = useState("account");
  const [allergies, setAllergies] = useState([]);
  const [none, setNone] = useState(false);
  const [otherOn, setOtherOn] = useState(false);
  const [otherText, setOtherText] = useState("");

  useEffect(() => {
    setForm((current) => ({ ...current, role: roleFromQuery }));
    setStep("account");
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
            subtitle: "Create a customer account. Wallet starts at ₹0. Next we ask allergies for safety.",
            action: "Continue to allergies",
          },
    [form.role],
  );

  function toggleAllergy(id) {
    setNone(false);
    setAllergies((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  async function createAccount(allergiesToSave, noAllergies) {
    setIntent(form.role);
    const user = await register({
      ...form,
      allergies: noAllergies ? [] : allergiesToSave,
      noneAllergies: noAllergies,
      allergyOnboarded: true,
    });
    navigate(user.role === "PROVIDER" ? "/kitchen" : "/dashboard");
  }

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    try {
      if (form.role === "CUSTOMER" && step === "account") {
        setStep("allergies");
        return;
      }
      await createAccount(allergies, none);
    } catch (err) {
      setError(err.response?.data?.message || "Could not create account");
    }
  }

  async function finishAllergies() {
    const next = collectAllergyChoices({ picked: allergies, otherOn, otherText, none });
    if (next.error) {
      setError(next.error);
      return;
    }
    setError("");
    try {
      await createAccount(next.allergies, next.none);
    } catch (err) {
      setError(err.response?.data?.message || "Could not create account");
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <p className="text-xs uppercase tracking-[0.2em] text-rust">
        {form.role === "PROVIDER" ? "Kitchen signup" : step === "allergies" ? "Allergy safety" : "Customer signup"}
      </p>
      <h1 className="mt-2 font-display text-4xl">
        {step === "allergies" ? "Any food allergies?" : copy.title}
      </h1>
      <p className="mt-2 text-sm text-ink/60">
        {step === "allergies"
          ? "This is a hard safety rule. If a kitchen menu has your allergen, we auto-substitute a safe item. If none is safe, that meal is skipped and your wallet is credited. Dislikes only ask for confirmation."
          : copy.subtitle}
      </p>

      {step === "account" && (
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
      )}

      {step === "allergies" && (
        <div className="mt-6">
          <AllergyPicker
            picked={allergies}
            onToggle={toggleAllergy}
            none={none}
            onNone={() => {
              setNone(true);
              setAllergies([]);
              setOtherOn(false);
              setOtherText("");
            }}
            otherOn={otherOn}
            onOther={() => {
              setNone(false);
              setOtherOn((value) => !value);
            }}
            otherText={otherText}
            onOtherText={(value) => {
              setNone(false);
              setOtherOn(true);
              setOtherText(value);
            }}
          />
          {error && <p className="pt-3 text-sm text-rust">{error}</p>}
          <button type="button" onClick={finishAllergies} className="mt-4 w-full rounded-full bg-ink py-3 text-cream">
            Create customer account
          </button>
          <button type="button" onClick={() => setStep("account")} className="w-full text-sm text-ink/50">
            Back
          </button>
        </div>
      )}

      {step === "account" && (
        <>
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
            {form.role === "PROVIDER" ? "I am here for tiffin, not to list a kitchen" : "I want to put my kitchen on DabbaFlow"}
          </button>
        </>
      )}
    </div>
  );
}
