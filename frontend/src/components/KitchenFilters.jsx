import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, SlidersHorizontal, X } from "lucide-react";

const DEFS = [
  {
    key: "cuisine",
    label: "Cuisine",
    type: "select",
    options: ["Gujarati", "Punjabi", "South Indian", "Jain", "Maharashtrian"],
  },
  {
    key: "foodType",
    label: "Food type",
    type: "select",
    options: ["VEG", "NON_VEG", "JAIN", "VEGAN"],
  },
  {
    key: "minRating",
    label: "Rating",
    type: "select",
    options: [
      { value: "4", label: "4 stars+" },
      { value: "4.5", label: "4.5 stars+" },
    ],
  },
  { key: "pincode", label: "Pincode", type: "text", placeholder: "380015" },
  { key: "price", label: "Price", type: "price" },
];

function optionValue(option) {
  return typeof option === "string" ? option : option.value;
}

function optionLabel(option) {
  return typeof option === "string" ? option : option.label;
}

function chipLabel(filters) {
  const chips = [];
  if (filters.cuisine) chips.push({ keys: ["cuisine"], text: filters.cuisine });
  if (filters.foodType) chips.push({ keys: ["foodType"], text: filters.foodType.replace("_", " ") });
  if (filters.minRating) chips.push({ keys: ["minRating"], text: `${filters.minRating}+` });
  if (filters.pincode) chips.push({ keys: ["pincode"], text: filters.pincode });
  if (filters.minPrice || filters.maxPrice) {
    const min = filters.minPrice ? `₹${filters.minPrice}` : "₹0";
    const max = filters.maxPrice ? `₹${filters.maxPrice}` : "any";
    chips.push({ keys: ["minPrice", "maxPrice"], text: `${min}–${max}` });
  }
  return chips;
}

export default function KitchenFilters({ filters, onChange }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState([]);
  const panelRef = useRef(null);

  const chips = useMemo(() => chipLabel(filters), [filters]);
  const used = new Set(draft);
  const unused = DEFS.filter((def) => {
    if (def.key === "price") return !used.has("price");
    return !used.has(def.key);
  });

  useEffect(() => {
    if (!open) return;
    const next = [];
    if (filters.cuisine) next.push("cuisine");
    if (filters.foodType) next.push("foodType");
    if (filters.minRating) next.push("minRating");
    if (filters.pincode) next.push("pincode");
    if (filters.minPrice || filters.maxPrice) next.push("price");
    setDraft(next);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    function onDoc(event) {
      if (panelRef.current && !panelRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  function setValue(key, value) {
    onChange({ ...filters, [key]: value });
  }

  function addFilter(key) {
    setDraft((current) => (current.includes(key) ? current : [...current, key]));
  }

  function removeFilter(keys) {
    const next = { ...filters };
    keys.forEach((key) => {
      if (key !== "price") next[key] = "";
    });
    onChange(next);
    setDraft((current) =>
      current.filter((item) => {
        if (item === "price") return !keys.includes("minPrice") && !keys.includes("price");
        return !keys.includes(item);
      }),
    );
  }

  function clearAll() {
    onChange({ cuisine: "", foodType: "", minRating: "", pincode: "", minPrice: "", maxPrice: "" });
    setDraft([]);
  }

  return (
    <div className="relative mt-6 flex flex-wrap items-center gap-2" ref={panelRef}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="inline-flex items-center gap-2 rounded-full border border-ink/10 bg-white/80 px-3 py-1.5 text-sm text-ink/80"
        aria-expanded={open}
      >
        <SlidersHorizontal size={14} />
        Filters
        {chips.length > 0 && (
          <span className="rounded-full bg-rust px-1.5 text-[11px] text-white">{chips.length}</span>
        )}
      </button>

      {chips.map((chip) => (
        <button
          key={chip.keys.join("-")}
          type="button"
          onClick={() => removeFilter(chip.keys)}
          className="inline-flex items-center gap-1 rounded-full border border-ink/10 bg-white/80 px-3 py-1.5 text-xs text-ink/70"
        >
          {chip.text}
          <X size={12} />
        </button>
      ))}

      {open && (
        <div className="absolute left-0 top-11 z-20 w-[min(22rem,calc(100vw-2.5rem))] rounded-3xl border border-ink/10 bg-cream p-4 shadow-ticket">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">Add filters</p>
            {chips.length > 0 && (
              <button type="button" onClick={clearAll} className="text-xs text-rust">
                Clear all
              </button>
            )}
          </div>

          {unused.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {unused.map((def) => (
                <button
                  key={def.key}
                  type="button"
                  onClick={() => addFilter(def.key)}
                  className="inline-flex items-center gap-1 rounded-full border border-dashed border-ink/20 px-3 py-1.5 text-xs text-ink/70"
                >
                  <Plus size={12} />
                  {def.label}
                </button>
              ))}
            </div>
          )}

          {draft.length > 0 && (
            <div className="mt-4 space-y-3">
              {draft.map((key) => {
                const def = DEFS.find((item) => item.key === key);
                if (!def) return null;
                return (
                  <label key={def.key} className="block text-xs text-ink/60">
                    <span className="mb-1 flex items-center justify-between">
                      {def.label}
                      <button
                        type="button"
                        onClick={() => removeFilter(def.key === "price" ? ["minPrice", "maxPrice", "price"] : [def.key])}
                        className="text-ink/40"
                        aria-label={`Remove ${def.label}`}
                      >
                        <X size={12} />
                      </button>
                    </span>
                    {def.type === "select" && (
                      <select
                        value={filters[def.key]}
                        onChange={(event) => setValue(def.key, event.target.value)}
                        className="w-full rounded-2xl border border-ink/10 bg-white/80 px-3 py-2 text-sm text-ink"
                      >
                        <option value="">Select {def.label.toLowerCase()}</option>
                        {def.options.map((option) => (
                          <option key={optionValue(option)} value={optionValue(option)}>
                            {optionLabel(option)}
                          </option>
                        ))}
                      </select>
                    )}
                    {def.type === "text" && (
                      <input
                        value={filters[def.key]}
                        onChange={(event) => setValue(def.key, event.target.value)}
                        placeholder={def.placeholder}
                        className="w-full rounded-2xl border border-ink/10 bg-white/80 px-3 py-2 text-sm text-ink"
                      />
                    )}
                    {def.type === "price" && (
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          value={filters.minPrice}
                          onChange={(event) => setValue("minPrice", event.target.value)}
                          placeholder="Min ₹"
                          inputMode="numeric"
                          className="w-full rounded-2xl border border-ink/10 bg-white/80 px-3 py-2 text-sm text-ink"
                        />
                        <input
                          value={filters.maxPrice}
                          onChange={(event) => setValue("maxPrice", event.target.value)}
                          placeholder="Max ₹"
                          inputMode="numeric"
                          className="w-full rounded-2xl border border-ink/10 bg-white/80 px-3 py-2 text-sm text-ink"
                        />
                      </div>
                    )}
                  </label>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={() => setOpen(false)}
            className="mt-4 w-full rounded-full bg-ink py-2 text-sm text-cream"
          >
            Done
          </button>
        </div>
      )}
    </div>
  );
}
