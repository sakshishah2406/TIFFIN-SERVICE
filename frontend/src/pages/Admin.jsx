import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import api from "../api/client";
import StatusPill from "../components/StatusPill";

export default function Admin() {
  const [board, setBoard] = useState(null);
  const [summary, setSummary] = useState("");

  async function load() {
    const { data } = await api.get("/api/cron/admin");
    setBoard(data);
  }

  useEffect(() => {
    load();
  }, []);

  async function approve(id, isApproved) {
    await api.patch(`/api/providers/${id}/approval`, { isApproved });
    await load();
  }

  async function runCron() {
    const { data } = await api.post("/api/cron/daily", null, {
      headers: { "x-cron-secret": "dabba-local-cron-secret" },
    });
    setSummary(data.summary);
    await load();
  }

  async function resolve(id) {
    await api.post(`/api/complaints/${id}/resolve`);
    await load();
  }

  if (!board) return <p className="py-16 text-center text-ink/50">Opening admin…</p>;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-rust">Admin</p>
          <h1 className="mt-2 font-display text-4xl">Dummy control room</h1>
        </div>
        <button type="button" onClick={runCron} className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm text-cream">
          <RefreshCw size={16} />
          Run daily cron
        </button>
      </div>
      {summary && <p className="rounded-2xl bg-leaf/10 px-4 py-3 text-sm text-leaf">{summary}</p>}
      {board.analytics && (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            ["Customers", board.analytics.totalCustomers],
            ["Providers", board.analytics.totalProviders],
            ["Active plans", board.analytics.activeSubscriptions],
            ["Revenue", `₹${Math.round(board.analytics.revenue)}`],
            ["Retention", `${board.analytics.retentionRate}%`],
          ].map(([label, value]) => (
            <article key={label} className="paper-card rounded-3xl p-5">
              <p className="text-xs uppercase tracking-wider text-ink/45">{label}</p>
              <p className="mt-2 font-display text-3xl">{value}</p>
            </article>
          ))}
        </section>
      )}

      <section>
        <h2 className="font-display text-2xl">Kitchens</h2>
        <div className="mt-4 space-y-3">
          {board.providers.map((provider) => (
            <article key={provider.id} className="paper-card flex flex-wrap items-center justify-between gap-3 rounded-3xl p-5">
              <div>
                <p className="font-medium">{provider.businessName}</p>
                <p className="text-sm text-ink/50">
                  {provider.isOperating === false ? "Shut down" : provider.isApproved ? "Approved" : "Pending"} · {provider.fssaiLicense}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => approve(provider.id, !provider.isApproved)}
                  className="rounded-full border border-ink/10 px-4 py-2 text-sm"
                >
                  {provider.isApproved ? "Revoke" : "Approve"}
                </button>
                {provider.isOperating !== false && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (!window.confirm(`Shut down ${provider.businessName}? Active plans will be cancelled and unused days refunded.`)) return;
                      await api.post(`/api/providers/${provider.id}/shutdown`, { reason: "Kitchen stopped operating" });
                      await load();
                    }}
                    className="rounded-full bg-rust px-4 py-2 text-sm text-white"
                  >
                    Shut down
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-display text-2xl">Complaints</h2>
        <div className="mt-4 space-y-3">
          {board.complaints.map((complaint) => (
            <article key={complaint.id} className="paper-card rounded-3xl p-5">
              <p className="text-xs uppercase tracking-wider text-rust">{complaint.category.replaceAll("_", " ")}</p>
              <p className="mt-2 text-sm">{complaint.description}</p>
              {!complaint.isResolved && (
                <button type="button" onClick={() => resolve(complaint.id)} className="mt-3 rounded-full bg-ink px-3 py-1.5 text-xs text-cream">
                  Resolve
                </button>
              )}
            </article>
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-display text-2xl">Subscriptions</h2>
        <div className="mt-4 space-y-3">
          {board.subscriptions.map((sub) => (
            <article key={sub.id} className="paper-card flex items-center justify-between rounded-3xl p-5">
              <p className="text-sm">{sub.customer?.name} → {sub.provider?.businessName}</p>
              <StatusPill value={sub.status} />
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
