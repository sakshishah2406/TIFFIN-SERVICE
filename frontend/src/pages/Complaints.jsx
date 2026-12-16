import { useEffect, useState } from "react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import ComplaintCard from "../components/ComplaintCard";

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
  const [error, setError] = useState("");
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
    setError("");
    try {
      await api.post("/api/complaints", form);
      setForm({ ...form, description: "" });
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Could not file this complaint");
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <section>
        <h1 className="font-display text-4xl">Complaints</h1>
        <div className="mt-6 space-y-3">
          {complaints.map((complaint) => (
            <ComplaintCard key={complaint.id} complaint={complaint} canManage={user?.role !== "CUSTOMER"} onChange={load} />
          ))}
        </div>
      </section>
      {user?.role === "CUSTOMER" && (
        <form onSubmit={submit} className="paper-card h-fit rounded-3xl p-6">
          <h2 className="font-display text-2xl">File a complaint</h2>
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
          {error && <p className="mt-4 text-sm text-rust">{error}</p>}
          <button type="submit" className="mt-5 w-full rounded-full bg-rust py-3 text-white">Submit</button>
        </form>
      )}
    </div>
  );
}
