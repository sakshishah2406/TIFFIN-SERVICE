import { useEffect, useState } from "react";
import { Pencil } from "lucide-react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import ProfileIcon from "../components/ProfileIcon";
import { FOOD_ALLERGIES } from "../lib/allergens";

const ADDRESS_FIELDS = ["label", "building", "street", "area", "city", "pincode", "landmark"];
const blankAddress = {
  label: "Home",
  building: "",
  street: "",
  area: "",
  city: "Mumbai",
  pincode: "400001",
  landmark: "",
  isDefault: false,
};

export default function Profile() {
  const { user, refresh } = useAuth();
  const [addresses, setAddresses] = useState([]);
  const [allergies, setAllergies] = useState([]);
  const [profileInsights, setProfileInsights] = useState(null);
  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [otherAllergy, setOtherAllergy] = useState("");
  const [addressError, setAddressError] = useState("");
  const [addressWarning, setAddressWarning] = useState("");
  const [removingId, setRemovingId] = useState("");
  const [editingId, setEditingId] = useState("");
  const [savingId, setSavingId] = useState("");
  const [draft, setDraft] = useState(blankAddress);
  const [address, setAddress] = useState({ ...blankAddress, isDefault: true });

  async function load() {
    if (user?.role !== "CUSTOMER") return;
    const [a, b, c] = await Promise.all([
      api.get("/api/account/addresses"),
      api.get("/api/account/allergies"),
      api.get("/api/account/insights"),
    ]);
    setAddresses(a.data.addresses);
    setAllergies(b.data.allergies);
    setProfileInsights(c.data.profile);
  }

  useEffect(() => {
    setName(user?.name || "");
    setPhone(user?.phone || "");
    load();
  }, [user]);

  async function saveDetails(event) {
    event.preventDefault();
    await api.patch("/api/auth/me", { name, phone });
    await refresh();
  }

  async function addAddress(event) {
    event.preventDefault();
    setAddressError("");
    setAddressWarning("");
    const { data } = await api.post("/api/account/addresses", address);
    setAddressWarning(data.warning || "");
    setAddress({ ...blankAddress, isDefault: addresses.length === 0 });
    await load();
  }

  function startEdit(row) {
    setAddressError("");
    setEditingId(row.id);
    setDraft({
      label: row.label || "",
      building: row.building || "",
      street: row.street || "",
      area: row.area || "",
      city: row.city || "",
      pincode: row.pincode || "",
      landmark: row.landmark || "",
      isDefault: Boolean(row.isDefault),
    });
  }

  async function saveEdit(event) {
    event.preventDefault();
    if (!editingId) return;
    setAddressError("");
    setSavingId(editingId);
    try {
      setAddressWarning("");
      const { data } = await api.patch(`/api/account/addresses/${editingId}`, draft);
      setAddressWarning(data.warning || "");
      setEditingId("");
      await load();
    } catch (error) {
      setAddressError(error.response?.data?.message || "Could not update that address");
    } finally {
      setSavingId("");
    }
  }

  async function removeAddress(id) {
    setAddressError("");
    setRemovingId(id);
    try {
      await api.delete(`/api/account/addresses/${id}`);
      await load();
    } catch (error) {
      setAddressError(error.response?.data?.message || "Could not remove that address");
    } finally {
      setRemovingId("");
    }
  }

  async function addAllergy(allergen) {
    await api.post("/api/account/allergies", { allergen, severity: "HIGH" });
    await load();
  }

  return (
    <div className="space-y-8">
      <section className="paper-card flex flex-wrap items-center gap-5 rounded-[2rem] p-6">
        <ProfileIcon user={user} size="lg" />
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-rust">
            {user?.role === "CUSTOMER" ? "Food profile" : user?.role}
          </p>
          <h1 className="mt-1 font-display text-4xl">{user?.name}</h1>
          <p className="mt-2 text-sm text-ink/55">{user?.email} · {user?.phone}</p>
        </div>
      </section>

      <form onSubmit={saveDetails} className="paper-card grid gap-3 rounded-3xl p-6 md:grid-cols-2">
        <label className="block text-sm">
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} className="mt-2 w-full rounded-2xl border border-ink/10 bg-white/80 px-4 py-3" />
        </label>
        <label className="block text-sm">
          Phone
          <input value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-2 w-full rounded-2xl border border-ink/10 bg-white/80 px-4 py-3" />
        </label>
        <button type="submit" className="rounded-full bg-ink py-3 text-sm text-cream md:col-span-2">Save profile</button>
      </form>

      {user?.role === "CUSTOMER" && (
        <section className="paper-card rounded-3xl p-6">
          <h2 className="font-display text-2xl">Allergy warning</h2>
          <p className="mt-2 text-sm leading-6 text-ink/65">
            Allergies apply to every kitchen. Before a dabba is finalized we check today&apos;s menu
            against this list. An allergen is auto-substituted (peanut chutney → coconut chutney).
            If no safe substitute exists, that meal is skipped and ₹100 is credited. A dislike only
            asks you to confirm.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {allergies.map((row) => (
              <button
                key={row.id}
                type="button"
                onClick={async () => {
                  await api.delete(`/api/account/allergies/${row.id}`);
                  await load();
                }}
                className="stamp rounded-full px-3 py-1 text-sm text-rust"
              >
                {row.allergen} allergy · remove
              </button>
            ))}
            {allergies.length === 0 && <p className="text-sm text-ink/50">No allergies on this profile.</p>}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {FOOD_ALLERGIES.filter((item) => !allergies.some((row) => row.allergen.toLowerCase() === item.id.toLowerCase())).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => addAllergy(item.id)}
                className="rounded-full border border-ink/10 px-3 py-1 text-xs"
              >
                Add {item.label}
              </button>
            ))}
          </div>
          <form
            className="mt-4 flex flex-wrap gap-2"
            onSubmit={async (event) => {
              event.preventDefault();
              const value = otherAllergy.trim();
              if (!value) return;
              await addAllergy(value);
              setOtherAllergy("");
            }}
          >
            <input
              value={otherAllergy}
              onChange={(event) => setOtherAllergy(event.target.value)}
              placeholder="Other allergy (cashew, sesame, egg…)"
              className="min-w-[12rem] flex-1 rounded-2xl border border-ink/10 bg-white/80 px-4 py-2 text-sm"
            />
            <button type="submit" className="rounded-full bg-ink px-4 py-2 text-sm text-cream">Add other</button>
          </form>
        </section>
      )}

      {user?.role === "CUSTOMER" && profileInsights && (
        <section className="paper-card rounded-3xl p-6">
          <h2 className="font-display text-2xl">Learned tastes</h2>
          <p className="mt-3 text-sm">Likes: {profileInsights.likes.join(", ") || "—"}</p>
          <p className="mt-1 text-sm">Dislikes: {profileInsights.dislikes.join(", ") || "—"}</p>
          <p className="mt-1 text-sm">Frequently skips: {profileInsights.frequentlySkips.join(", ") || "—"}</p>
        </section>
      )}

      {user?.role === "CUSTOMER" && (
        <section>
          <h2 className="font-display text-2xl">Addresses</h2>
          {addressError && <p className="mt-3 text-sm text-rust">{addressError}</p>}
          {addressWarning && <p className="mt-3 rounded-2xl bg-saffron/10 px-4 py-3 text-sm text-ink">{addressWarning}</p>}
          <ul className="mt-4 space-y-2">
            {addresses.map((row) => (
              <li key={row.id} className="paper-card rounded-2xl px-4 py-3 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <p>
                    {row.label} · {row.building}, {row.area} {row.pincode}
                    {row.isDefault ? " · default" : ""}
                  </p>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      aria-label={`Edit ${row.label}`}
                      onClick={() => (editingId === row.id ? setEditingId("") : startEdit(row))}
                      className={`rounded-full border p-1.5 ${editingId === row.id ? "border-ink bg-ink text-cream" : "border-ink/10 text-ink/70"}`}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      disabled={removingId === row.id}
                      onClick={() => removeAddress(row.id)}
                      className="rounded-full border border-ink/10 px-3 py-1 text-xs text-rust disabled:opacity-50"
                    >
                      {removingId === row.id ? "Removing…" : "Remove"}
                    </button>
                  </div>
                </div>
                {editingId === row.id && (
                  <form onSubmit={saveEdit} className="mt-3 space-y-2 border-t border-ink/10 pt-3">
                    {ADDRESS_FIELDS.map((key) => (
                      <input
                        key={key}
                        required={key !== "landmark"}
                        placeholder={key}
                        value={draft[key]}
                        onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                        className="w-full rounded-2xl border border-ink/10 bg-white/80 px-4 py-2.5 text-sm"
                      />
                    ))}
                    <label className="flex items-center gap-2 text-xs text-ink/70">
                      <input
                        type="checkbox"
                        checked={draft.isDefault}
                        onChange={(e) => setDraft({ ...draft, isDefault: e.target.checked })}
                      />
                      Use as default delivery address
                    </label>
                    <div className="flex gap-2">
                      <button type="submit" disabled={savingId === row.id} className="rounded-full bg-ink px-4 py-2 text-xs text-cream disabled:opacity-50">
                        {savingId === row.id ? "Saving…" : "Save"}
                      </button>
                      <button type="button" onClick={() => setEditingId("")} className="rounded-full border border-ink/10 px-4 py-2 text-xs">
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </li>
            ))}
            {addresses.length === 0 && <p className="text-sm text-ink/50">No saved addresses yet.</p>}
          </ul>
          <form onSubmit={addAddress} className="paper-card mt-4 space-y-3 rounded-3xl p-5">
            {ADDRESS_FIELDS.map((key) => (
              <input
                key={key}
                required={key !== "landmark"}
                placeholder={key}
                value={address[key]}
                onChange={(e) => setAddress({ ...address, [key]: e.target.value })}
                className="w-full rounded-2xl border border-ink/10 bg-white/80 px-4 py-3 text-sm"
              />
            ))}
            <button type="submit" className="w-full rounded-full bg-ink py-2.5 text-sm text-cream">Add address</button>
          </form>
        </section>
      )}
    </div>
  );
}
