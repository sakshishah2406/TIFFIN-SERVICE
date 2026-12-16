import { FOOD_ALLERGIES } from "../lib/allergens";

export function collectAllergyChoices({ picked, otherOn, otherText, none }) {
  if (none) return { allergies: [], none: true, error: "" };
  const extras = otherOn
    ? String(otherText || "")
        .split(/[,/]+/)
        .map((item) => item.trim())
        .filter(Boolean)
    : [];
  const allergies = [...picked, ...extras];
  if (!allergies.length) {
    return {
      allergies: [],
      none: false,
      error: otherOn
        ? "Type the other allergy, or pick one of the listed ones."
        : "Select your allergies, add Other, or confirm you have none.",
    };
  }
  return { allergies, none: false, error: "" };
}

export default function AllergyPicker({ picked, onToggle, none, onNone, otherOn, onOther, otherText, onOtherText }) {
  return (
    <div className="space-y-2">
      {FOOD_ALLERGIES.map((item) => {
        const on = picked.includes(item.id);
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onToggle(item.id)}
            className={`w-full rounded-3xl border px-4 py-3 text-left ${on ? "border-rust bg-rust/5" : "border-ink/10 bg-white/80"}`}
          >
            <p className="font-medium">{item.label}</p>
            <p className="text-xs text-ink/50">{item.hint}</p>
          </button>
        );
      })}
      <button
        type="button"
        onClick={onOther}
        className={`w-full rounded-3xl border px-4 py-3 text-left ${otherOn ? "border-rust bg-rust/5" : "border-ink/10 bg-white/80"}`}
      >
        <p className="font-medium">Other</p>
        <p className="text-xs text-ink/50">Cashew, sesame, egg, mustard — type any uncommon allergy</p>
      </button>
      {otherOn && (
        <input
          value={otherText}
          onChange={(event) => onOtherText(event.target.value)}
          placeholder="e.g. Cashew, Sesame, Egg"
          className="w-full rounded-2xl border border-ink/10 bg-white/80 px-4 py-3 text-sm"
        />
      )}
      <button
        type="button"
        onClick={onNone}
        className={`w-full rounded-3xl border px-4 py-3 text-left ${none ? "border-leaf bg-leaf/5" : "border-ink/10 bg-white/80"}`}
      >
        I have no food allergies
      </button>
    </div>
  );
}
