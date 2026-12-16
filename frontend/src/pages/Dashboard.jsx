import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client";
import StatusPill from "../components/StatusPill";

export default function Dashboard() {
  const [subscriptions, setSubscriptions] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [wallet, setWallet] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [insights, setInsights] = useState({ profile: null, renewals: [] });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    api.get("/api/subscriptions").then((res) => setSubscriptions(res.data.subscriptions));
    api.get("/api/deliveries").then((res) => setDeliveries(res.data.deliveries));
    api.get("/api/account/wallet").then((res) => setWallet(res.data));
    api.get("/api/account/addresses").then((res) => setAddresses(res.data.addresses));
    api.get("/api/account/insights").then((res) => setInsights(res.data));
  }, []);

  const todayKey = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}-${String(new Date().getDate()).padStart(2, "0")}`;
  const today = deliveries.find((row) => {
    const date = new Date(row.deliveryDate);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    return key === todayKey;
  });

  async function reload() {
    const [subs, dels] = await Promise.all([api.get("/api/subscriptions"), api.get("/api/deliveries")]);
    setSubscriptions(subs.data.subscriptions);
    setDeliveries(dels.data.deliveries);
  }

  function cutoffError(err) {
    return err.response?.data?.error || err.response?.data?.message || "Could not update this dabba";
  }

  async function skip(sub, when = "tomorrow") {
    setError("");
    const skipDate = new Date();
    if (when === "tomorrow") skipDate.setDate(skipDate.getDate() + 1);
    try {
      await api.post(`/api/subscriptions/${sub.id}/skip`, {
        skipDate: skipDate.toISOString(),
        targetDate: skipDate.toISOString(),
        mealType: sub.mealType === "BOTH" ? "LUNCH" : sub.mealType,
      });
      await reload();
    } catch (err) {
      setError(cutoffError(err));
    }
  }

  async function pause(sub) {
    setError("");
    const start = new Date();
    const end = new Date();
    end.setDate(end.getDate() + 5);
    try {
      await api.post(`/api/subscriptions/${sub.id}/pause`, {
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        targetDate: start.toISOString(),
        mealType: sub.mealType === "BOTH" ? "LUNCH" : sub.mealType,
        reason: window.prompt("Pause reason", "Vacation") || "Personal",
      });
      await reload();
    } catch (err) {
      setError(cutoffError(err));
    }
  }

  async function moveToday(sub, addressId, acceptSurcharge = false) {
    setError("");
    try {
      await api.post(`/api/subscriptions/${sub.id}/address`, {
        targetDate: new Date().toISOString(),
        mealType: today?.mealType || sub.mealType,
        addressId,
        acceptSurcharge,
      });
      await reload();
    } catch (err) {
      if (err.response?.data?.code === "OUT_OF_AREA") {
        const fee = err.response.data.extraCharge;
        if (window.confirm(`${err.response.data.message}\n\nPay ₹${fee} extra for today?`)) {
          return moveToday(sub, addressId, true);
        }
      }
      setError(cutoffError(err));
    }
  }

  function currentPauseEnd(sub) {
    const ends = (sub.pauses || []).map((row) => new Date(row.endDate)).sort((a, b) => b - a);
    return ends[0] || null;
  }

  async function extendPause(sub) {
    setError("");
    setNotice("");
    const answer = window.prompt("Extend the pause by how many days?", "3");
    if (answer === null) return;
    const days = Number(answer);
    if (!Number.isInteger(days) || days < 1) {
      setError("Enter a whole number of days, like 3");
      return;
    }
    try {
      const { data } = await api.post(`/api/subscriptions/${sub.id}/pause/extend`, { days });
      setNotice(data.message);
      await reload();
    } catch (err) {
      setError(cutoffError(err));
    }
  }

  async function resume(id) {
    setError("");
    setNotice("");
    try {
      await api.post(`/api/subscriptions/${id}/resume`);
      await reload();
    } catch (err) {
      setError(cutoffError(err));
    }
  }

  async function cancel(sub) {
    setError("");
    setNotice("");
    const ok = window.confirm(
      `Cancel ${sub.provider.businessName}?\n\nFuture deliveries stop and unserved days are refunded to your wallet. Today's meal is still delivered if its cutoff has passed. This can't be undone.`,
    );
    if (!ok) return;
    try {
      const { data } = await api.post(`/api/subscriptions/${sub.id}/cancel`);
      setNotice(data.message);
      const [subs, dels, walletRes] = await Promise.all([
        api.get("/api/subscriptions"),
        api.get("/api/deliveries"),
        api.get("/api/account/wallet"),
      ]);
      setSubscriptions(subs.data.subscriptions);
      setDeliveries(dels.data.deliveries);
      setWallet(walletRes.data);
    } catch (err) {
      setError(cutoffError(err));
    }
  }

  async function renew(subscriptionId) {
    setError("");
    try {
      await api.post(`/api/subscriptions/${subscriptionId}/renew`);
      const [subs, walletRes, insightRes] = await Promise.all([
        api.get("/api/subscriptions"),
        api.get("/api/account/wallet"),
        api.get("/api/account/insights"),
      ]);
      setSubscriptions(subs.data.subscriptions);
      setWallet(walletRes.data);
      setInsights(insightRes.data);
    } catch (err) {
      setError(cutoffError(err));
    }
  }

  async function rateToday(tone) {
    if (!today) return;
    setError("");
    try {
      await api.post(`/api/deliveries/${today.id}/feedback`, { tone });
      await reload();
      const { data } = await api.get("/api/account/insights");
      setInsights(data);
    } catch (err) {
      setError(cutoffError(err));
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-rust">Customer desk</p>
          <h1 className="mt-2 font-display text-4xl">Your dabba month</h1>
        </div>
        <p className="text-sm text-ink/60">Wallet ₹{wallet?.balance ?? 0}</p>
      </div>
      {error && <p className="rounded-2xl bg-rust/10 px-4 py-3 text-sm text-rust">{error}</p>}
      {notice && <p className="rounded-2xl bg-leaf/10 px-4 py-3 text-sm text-leaf">{notice}</p>}
      <p className="text-sm text-ink/50">Lunch edits close at 10:00 AM. Dinner edits close at 4:00 PM.</p>

      {insights.renewals?.map((rec) => (
        <section key={rec.subscriptionId} className="rounded-3xl bg-leaf/10 p-6">
          <p className="text-xs uppercase tracking-[0.2em] text-leaf">Smart renewal</p>
          <h2 className="mt-2 font-display text-2xl">{rec.businessName} ends in {rec.daysLeft} days</h2>
          <p className="mt-2 text-sm text-ink/70">{rec.message}</p>
          <button
            type="button"
            onClick={() => renew(rec.subscriptionId)}
            className="mt-4 rounded-full bg-ink px-5 py-2 text-sm text-cream"
          >
            Renew now{rec.price ? ` · ₹${rec.price}` : ""}
          </button>
        </section>
      ))}

      {insights.profile && (
        <section className="paper-card rounded-3xl p-6">
          <p className="text-xs uppercase tracking-[0.2em] text-rust">Learned palate</p>
          <p className="mt-3 text-sm"><span className="font-medium">Likes:</span> {insights.profile.likes.join(", ") || "—"}</p>
          <p className="mt-1 text-sm"><span className="font-medium">Dislikes:</span> {insights.profile.dislikes.join(", ") || "—"}</p>
          <p className="mt-1 text-sm"><span className="font-medium">Frequently skips:</span> {insights.profile.frequentlySkips.join(", ") || "—"}</p>
        </section>
      )}

      {today && (
        <section className="paper-card rounded-3xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl">Today · {today.mealType}</h2>
            <StatusPill value={today.status} />
          </div>
          <p className="mt-2 text-sm text-ink/60">
            {today.address?.label} · {today.address?.area} {today.address?.pincode}
          </p>
          <p className="mt-3 text-sm">{today.menu?.items?.join(" · ") || "Menu not posted"}</p>
          {today.substitutedItems && Object.keys(today.substitutedItems).length > 0 && (
            <p className="mt-3 text-sm text-leaf">
              Allergy swaps: {Object.entries(today.substitutedItems).map(([from, to]) => `${from} → ${to}`).join(" · ")}
            </p>
          )}
          {today.isConflict && (
            <div className="mt-3 rounded-2xl bg-sand px-4 py-3 text-sm">
              <p>This menu includes something you dislike. Allergens were already swapped. Confirm or skip.</p>
              <button
                type="button"
                onClick={async () => {
                  await api.post(`/api/deliveries/${today.id}/confirm-dislike`);
                  await reload();
                }}
                className="mt-2 rounded-full bg-ink px-4 py-1.5 text-xs text-cream"
              >
                Confirm I still want this meal
              </button>
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => rateToday("POSITIVE")} className="rounded-full border border-ink/10 px-4 py-2 text-sm">
              Meal was good
            </button>
            <button type="button" onClick={() => rateToday("NEGATIVE")} className="rounded-full border border-ink/10 px-4 py-2 text-sm">
              Not great
            </button>
          </div>
        </section>
      )}

      <section className="space-y-4">
        {subscriptions.map((sub) => (
          <article key={sub.id} className="paper-card rounded-3xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl">{sub.provider.businessName}</h2>
                <p className="text-sm text-ink/55">
                  {sub.mealType} · {String(sub.startDate).slice(0, 10)} to {String(sub.endDate).slice(0, 10)}
                </p>
              </div>
              <StatusPill value={sub.status} />
            </div>
            {sub.status === "PAUSED" && currentPauseEnd(sub) && (
              <p className="mt-3 text-sm text-ink/65">
                Paused until {currentPauseEnd(sub).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}
              </p>
            )}
            <p className="mt-3 text-sm text-ink/65">
              {sub.foodPreference || "VEG"} · {sub.quantity || "4 Roti"} · {sub.timeSlot || "12:00-12:30"} · {sub.autoRenew ? "Auto renew" : "Manual renew"}
            </p>
            <p className="mt-1 text-sm text-ink/65">
              Likes {sub.likes.join(", ") || "—"} · Dislikes {sub.dislikes.join(", ") || "—"} · {sub.spicePreference}
            </p>
            {["ACTIVE", "PAUSED"].includes(sub.status) && (
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={() => skip(sub, "today")} className="rounded-full border border-ink/10 px-4 py-2 text-sm">
                Skip today
              </button>
              <button type="button" onClick={() => skip(sub, "tomorrow")} className="rounded-full border border-ink/10 px-4 py-2 text-sm">
                Skip tomorrow
              </button>
              {sub.status === "PAUSED" ? (
                <>
                  <button type="button" onClick={() => resume(sub.id)} className="rounded-full bg-ink px-4 py-2 text-sm text-cream">
                    Resume
                  </button>
                  <button type="button" onClick={() => extendPause(sub)} className="rounded-full border border-ink/10 px-4 py-2 text-sm">
                    Extend pause
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => pause(sub)} className="rounded-full border border-ink/10 px-4 py-2 text-sm">
                  Pause 5 days
                </button>
              )}
              {addresses.filter((row) => !row.isDefault).map((address) => (
                <button
                  key={address.id}
                  type="button"
                  onClick={() => moveToday(sub, address.id)}
                  className="rounded-full border border-ink/10 px-4 py-2 text-sm"
                >
                  Send today to {address.label}
                </button>
              ))}
              <button
                type="button"
                onClick={async () => {
                  const item = window.prompt("Add-on for today", "Extra Roti");
                  if (!item) return;
                  try {
                    await api.post(`/api/subscriptions/${sub.id}/addons`, {
                      item,
                      price: 30,
                      targetDate: new Date().toISOString(),
                      mealType: sub.mealType === "BOTH" ? "LUNCH" : sub.mealType,
                    });
                    await reload();
                  } catch (err) {
                    setError(cutoffError(err));
                  }
                }}
                className="rounded-full border border-ink/10 px-4 py-2 text-sm"
              >
                Add-on
              </button>
              <Link to="/complaints" className="rounded-full border border-ink/10 px-4 py-2 text-sm">
                Complaints
              </Link>
              <button
                type="button"
                onClick={() => cancel(sub)}
                className="rounded-full border border-rust/30 px-4 py-2 text-sm text-rust"
              >
                Cancel subscription
              </button>
            </div>
            )}
          </article>
        ))}
        {subscriptions.length === 0 && (
          <p className="paper-card rounded-3xl p-8 text-ink/60">
            No plan yet. <Link to="/providers" className="text-rust">Pick a kitchen</Link>.
          </p>
        )}
      </section>
    </div>
  );
}
