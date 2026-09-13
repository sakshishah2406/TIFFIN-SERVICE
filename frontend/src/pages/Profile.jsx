import { useEffect, useState } from "react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function Profile() {
  const { user } = useAuth();
  const [addresses, setAddresses] = useState([]);
  const [allergies, setAllergies] = useState([]);
  const [allergen, setAllergen] = useState("Gluten");
  const [profileInsights, setProfileInsights] = useState(null);
  const [address, setAddress] = useState({
    label: "Home",
    building: "",
    street: "",
    area: "",
    city: "Bengaluru",
    pincode: "560034",
    landmark: "",
    isDefault: true,
  });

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
    load();
  }, [user]);

  async function addAddress(event) {
    event.preventDefault();
    await api.post("/api/account/addresses", address);
    await load();
  }

  async function addAllergy(event) {
    event.preventDefault();
    await api.post("/api/account/allergies", { allergen });
    await load();
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-4xl">{user?.name}</h1>
        <p className="mt-2 text-sm text-ink/55">{user?.email} · {user?.phone} · {user?.role}</p>
        {user?.role === "CUSTOMER" && (
          <form
            className="mt-4 flex gap-2"
            onSubmit={async (event) => {
              event.preventDefault();
              const avatarUrl = event.target.avatarUrl.value;
              await api.patch("/api/auth/me", { avatarUrl });
            }}
          >
            <input name="avatarUrl" defaultValue={user?.avatarUrl || ""} placeholder="Profile photo URL" className="flex-1 rounded-2xl border border-ink/10 bg-white/80 px-4 py-2 text-sm" />
            <button type="submit" className="rounded-full bg-ink px-4 text-sm text-cream">Save photo</button>
          </form>
        )}
      </div>

      {user?.role === "CUSTOMER" && profileInsights && (
        <section className="paper-card rounded-3xl p-6">
          <h2 className="font-display text-2xl">Learned preferences</h2>
          <p className="mt-3 text-sm">Likes: {profileInsights.likes.join(", ") || "—"}</p>
          <p className="mt-1 text-sm">Dislikes: {profileInsights.dislikes.join(", ") || "—"}</p>
          <p className="mt-1 text-sm">Frequently skips: {profileInsights.frequentlySkips.join(", ") || "—"}</p>
        </section>
      )}

      {user?.role === "CUSTOMER" && (
        <div className="grid gap-8 lg:grid-cols-2">
          <section>
            <h2 className="font-display text-2xl">Addresses</h2>
            <ul className="mt-4 space-y-2">
              {addresses.map((row) => (
                <li key={row.id} className="paper-card rounded-2xl px-4 py-3 text-sm">
                  {row.label} · {row.building}, {row.area} {row.pincode}
                </li>
              ))}
            </ul>
            <form onSubmit={addAddress} className="paper-card mt-4 space-y-3 rounded-3xl p-5">
              {["label", "building", "street", "area", "city", "pincode", "landmark"].map((key) => (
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
          <section>
            <h2 className="font-display text-2xl">Allergies</h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {allergies.map((row) => (
                <li key={row.id} className="stamp rounded-full px-3 py-1 text-sm text-rust">{row.allergen}</li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-ink/50">Allergies apply to every kitchen. They are auto-substituted; dislikes only ask for confirmation.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {["Peanut", "Dairy", "Gluten", "Soy", "Shellfish"].map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={async () => {
                    await api.post("/api/account/allergies", { allergen: item });
                    await load();
                  }}
                  className="rounded-full border border-ink/10 px-3 py-1 text-xs"
                >
                  {item} allergy
                </button>
              ))}
            </div>
            <form onSubmit={addAllergy} className="mt-4 flex gap-2">
              <input value={allergen} onChange={(e) => setAllergen(e.target.value)} className="flex-1 rounded-2xl border border-ink/10 bg-white/80 px-4 py-3 text-sm" />
              <button type="submit" className="rounded-full bg-ink px-4 text-sm text-cream">Add</button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
