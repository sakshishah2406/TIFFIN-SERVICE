import { useState } from "react";
import api from "../api/client";
import StatusPill from "./StatusPill";

/** One complaint, with Open → In progress → Resolved actions for kitchens and admins. */
export default function ComplaintCard({ complaint, canManage, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const status = complaint.status || (complaint.isResolved ? "RESOLVED" : "OPEN");
  const kitchen = complaint.delivery?.subscription?.provider?.businessName;
  const date = complaint.delivery?.deliveryDate ? String(complaint.delivery.deliveryDate).slice(0, 10) : null;

  async function move(next) {
    setBusy(true);
    setError("");
    try {
      await api.post(`/api/complaints/${complaint.id}/status/${next}`);
      await onChange?.();
    } catch (err) {
      setError(err.response?.data?.message || "Could not update this complaint");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="paper-card rounded-3xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs uppercase tracking-wider text-rust">{complaint.category.replaceAll("_", " ")}</p>
        <StatusPill value={status} />
      </div>
      <p className="mt-2 text-sm">{complaint.description}</p>
      {(kitchen || date) && (
        <p className="mt-2 text-xs text-ink/50">{[kitchen, date && `Delivery ${date}`].filter(Boolean).join(" · ")}</p>
      )}
      {canManage && status !== "RESOLVED" && (
        <div className="mt-3 flex flex-wrap gap-2">
          {status === "OPEN" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => move("IN_PROGRESS")}
              className="rounded-full border border-ink/15 px-3 py-1.5 text-xs disabled:opacity-50"
            >
              Mark in progress
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => move("RESOLVED")}
            className="rounded-full bg-ink px-3 py-1.5 text-xs text-cream disabled:opacity-50"
          >
            Resolve
          </button>
        </div>
      )}
      {error && <p className="mt-2 text-xs text-rust">{error}</p>}
    </article>
  );
}
