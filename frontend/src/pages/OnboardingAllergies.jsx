import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import AllergyPicker, { collectAllergyChoices } from "../components/AllergyPicker";

export default function OnboardingAllergies() {
  const { refresh } = useAuth();
  const navigate = useNavigate();
  const [picked, setPicked] = useState([]);
  const [none, setNone] = useState(false);
  const [otherOn, setOtherOn] = useState(false);
  const [otherText, setOtherText] = useState("");
  const [error, setError] = useState("");

  function toggle(id) {
    setNone(false);
    setPicked((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  async function save() {
    const next = collectAllergyChoices({ picked, otherOn, otherText, none });
    if (next.error) {
      setError(next.error);
      return;
    }
    setError("");
    await api.post("/api/account/allergies/onboard", { allergies: next.none ? [] : next.allergies });
    await refresh();
    navigate("/dashboard");
  }

  return (
    <div className="mx-auto max-w-lg">
      <p className="text-xs uppercase tracking-[0.2em] text-rust">Safety first</p>
      <h1 className="mt-2 font-display text-4xl">Any food allergies?</h1>
      <p className="mt-3 text-sm leading-6 text-ink/65">
        Allergies are a hard safety rule, not a preference. If a menu has your allergen, DabbaFlow
        auto-substitutes a safe item. If there is no safe substitute, that meal is skipped and your
        wallet is credited. Dislikes only ask you to confirm.
      </p>
      <div className="mt-6">
        <AllergyPicker
          picked={picked}
          onToggle={toggle}
          none={none}
          onNone={() => {
            setNone(true);
            setPicked([]);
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
      </div>
      {error && <p className="mt-3 text-sm text-rust">{error}</p>}
      <button type="button" onClick={save} className="mt-6 w-full rounded-full bg-ink py-3 text-cream">
        Save and continue
      </button>
    </div>
  );
}
