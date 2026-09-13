import { useEffect, useState } from "react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import StatusPill from "../components/StatusPill";

export default function Deliveries() {
  const { user } = useAuth();
  const [deliveries, setDeliveries] = useState([]);

  useEffect(() => {
    api.get("/api/deliveries").then((res) => setDeliveries(res.data.deliveries));
  }, []);

  return (
    <div>
      <p className="text-xs uppercase tracking-[0.2em] text-rust">Slips</p>
      <h1 className="mt-2 font-display text-4xl">Deliveries</h1>
      <div className="mt-8 space-y-4">
        {deliveries.map((delivery) => (
          <article key={delivery.id} className="paper-card rounded-3xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-display text-2xl">{delivery.subscription?.provider?.businessName}</p>
                <p className="text-sm text-ink/55">
                  {String(delivery.deliveryDate).slice(0, 10)} · {delivery.mealType}
                </p>
              </div>
              <StatusPill value={delivery.status} />
            </div>
            <p className="mt-3 text-sm">{delivery.address?.building}, {delivery.address?.area}</p>
            {delivery.isConflict && <p className="mt-2 text-sm text-rust">Dislike conflict flagged</p>}
            {delivery.notes && <p className="mt-1 text-sm text-ink/50">{delivery.notes}</p>}
            {user?.role === "CUSTOMER" && !delivery.feedback && (
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await api.post(`/api/deliveries/${delivery.id}/feedback`, { tone: "POSITIVE" });
                    const { data } = await api.get("/api/deliveries");
                    setDeliveries(data.deliveries);
                  }}
                  className="rounded-full border border-ink/10 px-3 py-1.5 text-xs"
                >
                  Good meal
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await api.post(`/api/deliveries/${delivery.id}/feedback`, { tone: "NEGATIVE" });
                    const { data } = await api.get("/api/deliveries");
                    setDeliveries(data.deliveries);
                  }}
                  className="rounded-full border border-ink/10 px-3 py-1.5 text-xs"
                >
                  Issue
                </button>
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
