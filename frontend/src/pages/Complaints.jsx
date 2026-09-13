import { useEffect, useState } from "react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";

const categories = [
  "LATE_DELIVERY",
  "MISSING_ITEM",
  "WRONG_ITEM",
  "FOOD_QUALITY_ISSUE",
  "PACKAGING_ISSUE",
  "DELIVERY_NOT_RECEIVED",
];

export default function Complaints() {
  const { user } = useAuth();
  const [complaints, setComplaints] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [form, setForm] = useState({ deliveryId: "", category: "LATE_DELIVERY", description: "" });

  async function load() {
    const [c, d] = await Promise.all([api.get("/api/complaints"), api.get("/api/deliveries")]);
    setComplaints(c.data.complaints);
    setDeliveries(d.data.deliveries);
    if (d.data.deliveries[0]) setForm((current) => ({ ...current, deliveryId: current.deliveryId || d.data.deliveries[0].id }));
  }

  useEffect(() => {
    load();
  }, []);

  async function submit(event) {
    event.preventDefault();
    await api.post("/api/complaints", form);
    setForm({ ...form, description: "" });
    await load();
  }

  async function resolve(id) {
    await api.post(`/api/complaints/${id}/resolve`);
    await load();
  }

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <section>
        <h1 className="font-display text-4xl">Complaints</h1>
        <div className="mt-6 space-y-3">
          {complaints.map((complaint) => (
            <article key={complaint.id} className="paper-card rounded-3xl p-5">
              <p className="text-xs uppercase tracking-wider text-rust">{complaint.category.replaceAll("_", " ")}</p>
              <p className="mt-2 text-sm">{complaint.description}</p>
              <p className="mt-2 text-xs text-ink/50">{complaint.isResolved ? "Resolved" : "Open"}</p>
              {user?.role !== "CUSTOMER" && !complaint.isResolved && (
                <button type="button" onClick={() => resolve(complaint.id)} className="mt-3 rounded-full bg-ink px-3 py-1.5 text-xs text-cream">
                  Resolve
                </button>
              )}
            </article>
          ))}
        </div>
      </section>
      {user?.role === "CUSTOMER" && (
        <form onSubmit={submit} className="paper-card h-fit rounded-3xl p-6">
          <h2 className="font-display text-2xl">File a dummy ticket</h2>
          <label className="mt-4 block text-sm">
            Delivery
            <select value={form.deliveryId} onChange={(e) => setForm({ ...form, deliveryId: e.target.value })} className="mt-2 w-full rounded-2xl border border-ink/10 bg-white/80 px-4 py-3">
              {deliveries.map((delivery) => (
                <option key={delivery.id} value={delivery.id}>
                  {String(delivery.deliveryDate).slice(0, 10)} · {delivery.mealType}
                </option>
              ))}
            </select>
          </label>
          <label className="mt-4 block text-sm">
            Category
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="mt-2 w-full rounded-2xl border border-ink/10 bg-white/80 px-4 py-3">
              {categories.map((category) => (
                <option key={category} value={category}>{category.replaceAll("_", " ")}</option>
              ))}
            </select>
          </label>
          <label className="mt-4 block text-sm">
            What happened
            <textarea required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-2 w-full rounded-2xl border border-ink/10 bg-white/80 px-4 py-3" rows="4" />
          </label>
          <button type="submit" className="mt-5 w-full rounded-full bg-rust py-3 text-white">Submit</button>
        </form>
      )}
    </div>
  );
}
