import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { kitchenImage } from "../lib/kitchenImages";
import ReviewSection from "../components/ReviewSection";

export default function ProviderDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [form, setForm] = useState({
    planId: "",
    addressId: "",
    likes: "Sambar, Curd",
    dislikes: "Baingan",
    spicePreference: "Medium",
    quantity: "4 Roti",
    foodPreference: "VEG",
    timeSlot: "12:00-12:30",
    autoRenew: false,
  });
  const [addresses, setAddresses] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get(`/api/providers/${id}`).then((res) => {
      setData(res.data);
      setForm((current) => ({ ...current, planId: res.data.provider.plans[0]?.id || "" }));
    });
    if (user?.role === "CUSTOMER") {
      api.get("/api/account/addresses").then((res) => {
        setAddresses(res.data.addresses);
        const fallback = res.data.addresses.find((row) => row.isDefault) || res.data.addresses[0];
        if (fallback) setForm((current) => ({ ...current, addressId: fallback.id }));
      });
    }
  }, [id, user]);

  if (!data) return <p className="py-16 text-center text-ink/50">Finding that kitchen…</p>;
  const { provider, menus, broadcasts } = data;

  async function subscribe(event) {
    event.preventDefault();
    if (!user) {
      navigate("/login", { state: { from: `/providers/${id}` } });
      return;
    }
    setError("");
    try {
      await api.post("/api/subscriptions", {
        providerId: provider.id,
        planId: form.planId,
        addressId: form.addressId,
        likes: form.likes.split(",").map((item) => item.trim()).filter(Boolean),
        dislikes: form.dislikes.split(",").map((item) => item.trim()).filter(Boolean),
        spicePreference: form.spicePreference,
        quantity: form.quantity,
        foodPreference: form.foodPreference,
        timeSlot: form.timeSlot,
        autoRenew: form.autoRenew,
      });
      navigate("/dashboard");
    } catch (err) {
      setError(err.response?.data?.message || "Could not start subscription");
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
      <section>
        <img
          src={kitchenImage(provider)}
          alt={provider.businessName}
          className="h-56 w-full rounded-[2rem] object-cover"
          onError={(event) => {
            event.currentTarget.onerror = null;
            event.currentTarget.src = "https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=1200&q=80";
          }}
        />
        <h1 className="mt-4 font-display text-4xl">{provider.businessName}</h1>
        <p className="mt-3 leading-7 text-ink/70">{provider.description}</p>
        <p className="mt-4 text-sm text-ink/50">
          {provider.cuisine || "Home kitchen"} · {provider.foodType || "VEG"} · {provider.rating || "4.6"}★ · Lunch cap {provider.lunchCapacity} · {provider.pincodesServed.join(", ")}
        </p>
        <ReviewSection
          key={`${provider.id}-${user?.id || "guest"}`}
          provider={provider}
          user={user}
          onSaved={async () => {
            const res = await api.get(`/api/providers/${id}`);
            setData(res.data);
          }}
        />
        <h2 className="mt-8 font-display text-2xl">Weekly menu</h2>
        <div className="mt-4 space-y-3">
          {menus.map((menu) => (
            <article key={menu.id} className="paper-card rounded-3xl p-5">
              <p className="text-xs uppercase tracking-wider text-rust">
                {String(menu.date).slice(0, 10)} · {menu.mealType}
              </p>
              <p className="mt-2 text-sm">{menu.items.join(" · ")}</p>
            </article>
          ))}
        </div>
        {broadcasts[0] && (
          <p className="mt-6 rounded-2xl bg-leaf/10 px-4 py-3 text-sm text-leaf">{broadcasts[0].message}</p>
        )}
      </section>

      <form onSubmit={subscribe} className="paper-card h-fit rounded-3xl p-6 shadow-ticket">
        <h2 className="font-display text-2xl">Start a dummy plan</h2>
        <label className="mt-4 block text-sm">
          Plan
          <select
            value={form.planId}
            onChange={(e) => setForm({ ...form, planId: e.target.value })}
            className="mt-2 w-full rounded-2xl border border-ink/10 bg-white/80 px-4 py-3"
          >
            {provider.plans.map((plan) => (
              <option key={plan.id} value={plan.id}>
                {plan.title} · ₹{plan.price} · {plan.durationDays} days
              </option>
            ))}
          </select>
        </label>
        {user?.role === "CUSTOMER" && (
          <label className="mt-4 block text-sm">
            Address
            <select
              required
              value={form.addressId}
              onChange={(e) => setForm({ ...form, addressId: e.target.value })}
              className="mt-2 w-full rounded-2xl border border-ink/10 bg-white/80 px-4 py-3"
            >
              {addresses.map((address) => (
                <option key={address.id} value={address.id}>
                  {address.label} · {address.pincode}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="mt-4 block text-sm">
          Likes
          <input value={form.likes} onChange={(e) => setForm({ ...form, likes: e.target.value })} className="mt-2 w-full rounded-2xl border border-ink/10 bg-white/80 px-4 py-3" />
        </label>
        <label className="mt-4 block text-sm">
          Dislikes
          <input value={form.dislikes} onChange={(e) => setForm({ ...form, dislikes: e.target.value })} className="mt-2 w-full rounded-2xl border border-ink/10 bg-white/80 px-4 py-3" />
        </label>
        <label className="mt-4 block text-sm">
          Roti quantity
          <select value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} className="mt-2 w-full rounded-2xl border border-ink/10 bg-white/80 px-4 py-3">
            <option>4 Roti</option>
            <option>6 Roti</option>
          </select>
        </label>
        <label className="mt-4 block text-sm">
          Food preference
          <select value={form.foodPreference} onChange={(e) => setForm({ ...form, foodPreference: e.target.value })} className="mt-2 w-full rounded-2xl border border-ink/10 bg-white/80 px-4 py-3">
            <option value="VEG">Veg</option>
            <option value="JAIN">Jain</option>
            <option value="NON_VEG">Non-veg</option>
            <option value="VEGAN">Vegan</option>
          </select>
        </label>
        <label className="mt-4 block text-sm">
          Lunch slot
          <select value={form.timeSlot} onChange={(e) => setForm({ ...form, timeSlot: e.target.value })} className="mt-2 w-full rounded-2xl border border-ink/10 bg-white/80 px-4 py-3">
            <option>12:00-12:30</option>
            <option>12:30-13:00</option>
          </select>
        </label>
        <label className="mt-4 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.autoRenew} onChange={(e) => setForm({ ...form, autoRenew: e.target.checked })} />
          Auto renew
        </label>
        <label className="mt-4 block text-sm">
          Spice
          <select value={form.spicePreference} onChange={(e) => setForm({ ...form, spicePreference: e.target.value })} className="mt-2 w-full rounded-2xl border border-ink/10 bg-white/80 px-4 py-3">
            <option>Mild</option>
            <option>Medium</option>
            <option>Spicy</option>
          </select>
        </label>
        {error && <p className="mt-3 text-sm text-rust">{error}</p>}
        <button type="submit" className="mt-5 w-full rounded-full bg-rust py-3 text-white">
          Subscribe from wallet
        </button>
      </form>
    </div>
  );
}
