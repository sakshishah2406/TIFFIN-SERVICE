import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client";
import StatusPill from "../components/StatusPill";

export default function Kitchen() {
  const [board, setBoard] = useState(null);
  const [planner, setPlanner] = useState(null);
  const [error, setError] = useState("");
  const [profile, setProfile] = useState({
    businessName: "",
    description: "",
    fssaiLicense: "",
    lunchCapacity: 40,
    dinnerCapacity: 40,
    pincodesServed: "560034,560001",
    cuisine: "South Indian",
    foodType: "VEG",
  });
  const [menu, setMenu] = useState({
    date: new Date().toISOString().slice(0, 10),
    mealType: "LUNCH",
    items: "Sambar rice, Poriyal, Coconut chutney",
  });
  const [broadcast, setBroadcast] = useState("");
  const [holiday, setHoliday] = useState({ date: "", reason: "" });
  const [holidayNote, setHolidayNote] = useState("");
  const [plan, setPlan] = useState({ title: "Monthly lunch", price: 2999, mealType: "LUNCH", durationDays: 30 });

  async function load() {
    try {
      const [{ data }, plannerRes] = await Promise.all([
        api.get("/api/providers/me/kitchen"),
        api.get("/api/providers/me/planner"),
      ]);
      setBoard(data);
      setPlanner(plannerRes.data.breakdown);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "");
      setBoard(null);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function createProfile(event) {
    event.preventDefault();
    await api.post("/api/providers", {
      ...profile,
      pincodesServed: profile.pincodesServed.split(",").map((item) => item.trim()),
    });
    await load();
  }

  async function addPlan(event) {
    event.preventDefault();
    await api.post("/api/providers/me/plans", plan);
    await load();
  }

  async function addMenu(event) {
    event.preventDefault();
    await api.post("/api/providers/me/menus", {
      date: menu.date,
      mealType: menu.mealType,
      items: menu.items.split(",").map((item) => item.trim()),
      substitutes: {},
    });
    await load();
  }

  async function sendBroadcast(event) {
    event.preventDefault();
    await api.post("/api/providers/me/broadcasts", { message: broadcast });
    setBroadcast("");
    await load();
  }

  async function addHoliday(event) {
    event.preventDefault();
    setHolidayNote("");
    try {
      const { data } = await api.post("/api/providers/me/holidays", holiday);
      setHoliday({ date: "", reason: "" });
      setHolidayNote(
        `Closed. ${data.notified} subscriber${data.notified === 1 ? "" : "s"} notified${data.cancelledDeliveries ? `, ${data.cancelledDeliveries} delivery ticket${data.cancelledDeliveries === 1 ? "" : "s"} cancelled` : ""}.`,
      );
      await load();
    } catch (err) {
      setHolidayNote(err.response?.data?.message || "Could not mark this day closed");
    }
  }

  async function removeHoliday(id) {
    setHolidayNote("");
    try {
      await api.delete(`/api/providers/me/holidays/${id}`);
      await load();
    } catch (err) {
      setHolidayNote(err.response?.data?.message || "Could not reopen this day");
    }
  }

  if (error && !board) {
    return (
      <div className="mx-auto max-w-lg">
        <h1 className="font-display text-4xl">Register this kitchen</h1>
        <form onSubmit={createProfile} className="paper-card mt-6 space-y-3 rounded-3xl p-6">
          {["businessName", "description", "fssaiLicense", "pincodesServed"].map((key) => (
            <input
              key={key}
              required
              placeholder={key}
              value={profile[key]}
              onChange={(e) => setProfile({ ...profile, [key]: e.target.value })}
              className="w-full rounded-2xl border border-ink/10 bg-white/80 px-4 py-3 text-sm"
            />
          ))}
          <button type="submit" className="w-full rounded-full bg-ink py-3 text-cream">Submit for admin approval</button>
        </form>
      </div>
    );
  }

  if (!board) return <p className="py-16 text-center text-ink/50">Opening the kitchen board…</p>;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-rust">Provider desk</p>
        <h1 className="mt-2 font-display text-4xl">{board.provider.businessName}</h1>
        <p className="mt-2 text-sm text-ink/55">
          {board.provider.isApproved ? "Approved — customers can see you on Kitchens" : "Waiting on admin approval before customers see this kitchen"}
          {" · "}lunch cap {board.provider.lunchCapacity}
        </p>
        <Link to="/kitchen/planner" className="mt-3 inline-block text-sm text-rust">
          Open cooking manifest →
        </Link>
      </div>

      {planner && (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Total dabbas", planner.totalMeals],
            ["Lunch", `${planner.lunchCount} / ${planner.lunchCapacity || board.provider.lunchCapacity}`],
            ["Dinner", `${planner.dinnerCount} / ${planner.dinnerCapacity || board.provider.dinnerCapacity}`],
            ["Allergy swaps", planner.substitutedCount],
            ["Satisfaction", planner.satisfaction ? `${planner.satisfaction.score}/100` : "—"],
          ].map(([label, value]) => (
            <article key={label} className="paper-card rounded-3xl p-5">
              <p className="text-xs uppercase tracking-wider text-ink/45">{label}</p>
              <p className="mt-2 font-display text-3xl">{value}</p>
            </article>
          ))}
          <article className="paper-card rounded-3xl p-5 sm:col-span-2 lg:col-span-4">
            <p className="text-xs uppercase tracking-wider text-ink/45">Spice board</p>
            <div className="mt-3 flex flex-wrap gap-3 text-sm">
              <span className="rounded-full bg-leaf/10 px-3 py-1 text-leaf">Mild {planner.spiceLevels.Mild}</span>
              <span className="rounded-full bg-sand px-3 py-1">Medium {planner.spiceLevels.Medium}</span>
              <span className="rounded-full bg-saffron/15 px-3 py-1 text-saffron">Spicy {planner.spiceLevels.Spicy}</span>
            </div>
          </article>
          {planner.dislikeRisk && (
            <article className="paper-card rounded-3xl p-5 sm:col-span-2">
              <p className="text-xs uppercase tracking-wider text-rust">Tomorrow dislike risk</p>
              <p className="mt-2 font-display text-3xl">{planner.dislikeRisk.count}</p>
              <p className="mt-1 text-sm text-ink/55">customers likely to dislike tomorrow&apos;s menu</p>
            </article>
          )}
          {planner.forecast && (
            <article className="paper-card rounded-3xl p-5 sm:col-span-2">
              <p className="text-xs uppercase tracking-wider text-ink/45">Tomorrow forecast</p>
              <p className="mt-2 text-sm">Rice {planner.forecast.riceKg} kg · Dal {planner.forecast.dalKg} kg · Rotis {planner.forecast.rotiPieces}</p>
            </article>
          )}
        </section>
      )}

      <section className="grid gap-4 md:grid-cols-2">
        {board.menus.map((row) => (
          <article key={row.id} className="paper-card rounded-3xl p-5">
            <p className="text-xs uppercase tracking-wider text-rust">{row.mealType}</p>
            <p className="mt-2 text-sm">{row.items.join(" · ")}</p>
          </article>
        ))}
      </section>

      <section>
        <h2 className="font-display text-2xl">Today's tickets</h2>
        <div className="mt-4 space-y-3">
          {board.deliveries.map((delivery) => (
            <article key={delivery.id} className="paper-card rounded-3xl p-5">
              <div className="flex justify-between gap-3">
                <p className="font-medium">{delivery.subscription?.customer?.name} · {delivery.mealType}</p>
                <StatusPill value={delivery.status} />
              </div>
              <p className="mt-1 text-sm text-ink/55">{delivery.address?.area} {delivery.address?.pincode} · {delivery.timeSlot || delivery.subscription?.timeSlot}</p>
              <p className="mt-1 text-xs text-ink/50">
                {delivery.subscription?.foodPreference} · {delivery.subscription?.spicePreference} · likes {(delivery.subscription?.likes || []).join(", ") || "—"}
              </p>
              {delivery.isConflict && <p className="mt-1 text-sm text-rust">Dislike awaiting customer confirmation</p>}
              {delivery.substitutedItems && Object.keys(delivery.substitutedItems).length > 0 && (
                <p className="mt-1 text-sm text-leaf">
                  Allergy swaps: {Object.entries(delivery.substitutedItems).map(([from, to]) => `${from} → ${to}`).join(" · ")}
                </p>
              )}
              <div className="mt-2 flex flex-wrap gap-2">
                {["PREPARING", "OUT_FOR_DELIVERY", "DELIVERED", "MISSED"].map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={async () => {
                      await api.patch(`/api/deliveries/${delivery.id}/status`, { status });
                      await load();
                    }}
                    className="rounded-full border border-ink/10 px-3 py-1 text-xs"
                  >
                    {status.replaceAll("_", " ")}
                  </button>
                ))}
              </div>
              {delivery.status === "SCHEDULED" && (
                <button
                  type="button"
                  onClick={async () => {
                    await api.post(`/api/deliveries/${delivery.id}/substitute`, { unavailable: true, originalItem: "meal" });
                    await load();
                  }}
                  className="mt-2 rounded-full border border-ink/10 px-3 py-1 text-xs"
                >
                  No safe substitute — skip and credit
                </button>
              )}
            </article>
          ))}
          {board.deliveries.length === 0 && <p className="text-sm text-ink/50">No live dabbas today.</p>}
        </div>
      </section>

      <section>
        <h2 className="font-display text-2xl">Plans customers can buy</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {(board.provider.plans || []).map((row) => (
            <article key={row.id} className="paper-card rounded-3xl p-5">
              <p className="font-medium">{row.title}</p>
              <p className="mt-1 text-sm text-ink/55">₹{row.price} · {row.mealType} · {row.durationDays} days</p>
            </article>
          ))}
        </div>
        <form onSubmit={addPlan} className="paper-card mt-4 grid gap-3 rounded-3xl p-6 md:grid-cols-2">
          <input value={plan.title} onChange={(e) => setPlan({ ...plan, title: e.target.value })} className="rounded-2xl border border-ink/10 bg-white/80 px-4 py-3 text-sm" placeholder="Plan name" />
          <input type="number" value={plan.price} onChange={(e) => setPlan({ ...plan, price: Number(e.target.value) })} className="rounded-2xl border border-ink/10 bg-white/80 px-4 py-3 text-sm" placeholder="Price" />
          <select value={plan.mealType} onChange={(e) => setPlan({ ...plan, mealType: e.target.value })} className="rounded-2xl border border-ink/10 bg-white/80 px-4 py-3 text-sm">
            <option value="LUNCH">Lunch</option>
            <option value="DINNER">Dinner</option>
            <option value="BOTH">Both</option>
          </select>
          <input type="number" value={plan.durationDays} onChange={(e) => setPlan({ ...plan, durationDays: Number(e.target.value) })} className="rounded-2xl border border-ink/10 bg-white/80 px-4 py-3 text-sm" placeholder="Days" />
          <button type="submit" className="rounded-full bg-ink py-2.5 text-sm text-cream md:col-span-2">Add plan</button>
        </form>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={addMenu} className="paper-card space-y-3 rounded-3xl p-6">
          <h2 className="font-display text-2xl">Post a menu</h2>
          <input type="date" value={menu.date} onChange={(e) => setMenu({ ...menu, date: e.target.value })} className="w-full rounded-2xl border border-ink/10 bg-white/80 px-4 py-3 text-sm" />
          <select value={menu.mealType} onChange={(e) => setMenu({ ...menu, mealType: e.target.value })} className="w-full rounded-2xl border border-ink/10 bg-white/80 px-4 py-3 text-sm">
            <option value="LUNCH">Lunch</option>
            <option value="DINNER">Dinner</option>
          </select>
          <textarea value={menu.items} onChange={(e) => setMenu({ ...menu, items: e.target.value })} className="w-full rounded-2xl border border-ink/10 bg-white/80 px-4 py-3 text-sm" rows="3" />
          <button type="submit" className="w-full rounded-full bg-ink py-2.5 text-sm text-cream">Save menu</button>
        </form>
        <form onSubmit={sendBroadcast} className="paper-card space-y-3 rounded-3xl p-6">
          <h2 className="font-display text-2xl">Broadcast</h2>
          <textarea value={broadcast} onChange={(e) => setBroadcast(e.target.value)} className="w-full rounded-2xl border border-ink/10 bg-white/80 px-4 py-3 text-sm" rows="3" placeholder="Kitchen note for subscribers" />
          <button type="submit" className="w-full rounded-full bg-ink py-2.5 text-sm text-cream">Send</button>
          <ul className="space-y-2 text-sm text-ink/60">
            {board.broadcasts.map((row) => (
              <li key={row.id}>{row.message}</li>
            ))}
          </ul>
        </form>
      </div>

      <form onSubmit={addHoliday} className="paper-card space-y-3 rounded-3xl p-6">
        <h2 className="font-display text-2xl">Kitchen closed days</h2>
        <p className="text-sm text-ink/60">
          Mark festivals, maintenance or emergencies. No deliveries are generated that day and subscribers are notified.
        </p>
        <div className="grid gap-3 sm:grid-cols-[1fr_2fr_auto]">
          <input
            type="date"
            required
            min={new Date().toLocaleDateString("en-CA")}
            value={holiday.date}
            onChange={(e) => setHoliday({ ...holiday, date: e.target.value })}
            className="rounded-2xl border border-ink/10 bg-white/80 px-4 py-3 text-sm"
          />
          <input
            required
            list="holiday-reasons"
            value={holiday.reason}
            onChange={(e) => setHoliday({ ...holiday, reason: e.target.value })}
            placeholder="Reason, e.g. Diwali"
            className="rounded-2xl border border-ink/10 bg-white/80 px-4 py-3 text-sm"
          />
          <datalist id="holiday-reasons">
            <option value="Diwali" />
            <option value="Holi" />
            <option value="Maintenance" />
            <option value="Emergency closure" />
          </datalist>
          <button type="submit" className="rounded-full bg-ink px-5 py-2.5 text-sm text-cream">Mark closed</button>
        </div>
        {holidayNote && <p className="text-sm text-ink/70">{holidayNote}</p>}
        <ul className="divide-y divide-ink/5 text-sm">
          {(board.holidays || []).map((row) => (
            <li key={row.id} className="flex items-center justify-between gap-3 py-2">
              <span>
                <span className="font-medium">
                  {new Date(row.date).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
                </span>
                <span className="text-ink/60"> · {row.reason}</span>
              </span>
              <button type="button" onClick={() => removeHoliday(row.id)} className="text-xs text-rust">
                Reopen
              </button>
            </li>
          ))}
          {(board.holidays || []).length === 0 && <li className="py-2 text-ink/50">No upcoming closures.</li>}
        </ul>
      </form>
    </div>
  );
}
