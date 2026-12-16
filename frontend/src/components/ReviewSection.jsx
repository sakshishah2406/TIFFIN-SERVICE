import { useState } from "react";
import { Star } from "lucide-react";
import api from "../api/client";

/** Kitchen reviews, plus a form for customers who have received a dabba from this kitchen. */
export default function ReviewSection({ provider, user, onSaved }) {
  const reviews = provider.reviews || [];
  const mine = user ? reviews.find((row) => row.customerId === user.id) : null;
  const [stars, setStars] = useState(mine?.stars || 0);
  const [comment, setComment] = useState(mine?.comment || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [showAll, setShowAll] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (!stars) {
      setError("Tap a star rating first");
      return;
    }
    setBusy(true);
    setError("");
    setDone("");
    try {
      await api.post(`/api/providers/${provider.id}/reviews`, { stars, comment });
      setDone(mine ? "Review updated." : "Thanks for the review!");
      await onSaved?.();
    } catch (err) {
      setError(err.response?.data?.message || "Could not save your review");
    } finally {
      setBusy(false);
    }
  }

  const visible = showAll ? reviews : reviews.slice(0, 3);

  return (
    <section className="mt-6">
      <h2 className="font-display text-2xl">
        Reviews <span className="text-base text-ink/50">({reviews.length})</span>
      </h2>
      {reviews.length === 0 && <p className="mt-2 text-sm text-ink/50">No reviews yet.</p>}
      <div className="mt-3 space-y-2">
        {visible.map((review) => (
          <p key={review.id} className="text-sm text-ink/70">
            <span className="text-saffron">{"★".repeat(review.stars)}</span>
            <span className="text-ink/20">{"★".repeat(5 - review.stars)}</span>{" "}
            <span className="font-medium">{review.customer?.name}</span>
            {review.comment ? `: ${review.comment}` : ""}
          </p>
        ))}
      </div>
      {reviews.length > 3 && (
        <button type="button" onClick={() => setShowAll(!showAll)} className="mt-2 text-xs text-rust">
          {showAll ? "Show fewer" : `Show all ${reviews.length}`}
        </button>
      )}

      {user?.role === "CUSTOMER" && (
        <form onSubmit={submit} className="paper-card mt-4 space-y-3 rounded-3xl p-5">
          <p className="text-sm font-medium">{mine ? "Update your review" : "Write a review"}</p>
          <div className="flex gap-1" role="radiogroup" aria-label="Star rating">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={stars === value}
                aria-label={`${value} star${value === 1 ? "" : "s"}`}
                onClick={() => setStars(value)}
                className="p-0.5"
              >
                <Star size={22} className={value <= stars ? "fill-saffron text-saffron" : "text-ink/25"} />
              </button>
            ))}
          </div>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={500}
            rows="3"
            placeholder="How was the food? (optional)"
            className="w-full rounded-2xl border border-ink/10 bg-white/80 px-4 py-3 text-sm"
          />
          {error && <p className="text-sm text-rust">{error}</p>}
          {done && <p className="text-sm text-leaf">{done}</p>}
          <button type="submit" disabled={busy} className="rounded-full bg-ink px-5 py-2 text-sm text-cream disabled:opacity-50">
            {mine ? "Update review" : "Post review"}
          </button>
        </form>
      )}
    </section>
  );
}
