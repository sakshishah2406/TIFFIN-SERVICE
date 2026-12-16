import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import api from "../api/client";
import StatusPill from "../components/StatusPill";
import ComplaintCard from "../components/ComplaintCard";
import AdminUsers from "../components/AdminUsers";

export default function Admin() {
  const [board, setBoard] = useState(null);
  const [summary, setSummary] = useState("");
  const [error, setError] = useState("");
  const [running, setRunning] = useState(false);

  async function load() {
    const { data } = await api.get("/api/admin/board");
    setBoard(data);
  }

  useEffect(() => {
    load();
  }, []);

  async function approve(id, isApproved) {
    await api.patch(`/api/providers/${id}/approval`, { isApproved });
    await load();
  }

  // Signed-in admins run the nightly job directly; no cron secret lives in the browser.
  async function runCron() {
    setRunning(true);
    setError("");
    try {
      const { data } = await api.post("/api/admin/run-daily");
      setSummary(data.summary);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "The daily run failed");
    } finally {
      setRunning(false);
    }
  }

  const openComplaints = board ? board.complaints.filter((row) => row.status !== "RESOLVED").length : 0;
  const pendingKitchens = board ? board.providers.filter((row) => !row.isApproved && row.isOperating !== false).length : 0;


  if (!board) return <p className="py-16 text-center text-ink/50">Opening admin…</p>;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-rust">Admin</p>
          <h1 className="mt-2 font-display text-4xl">Control room</h1>
        </div>
        <button
          type="button"
          onClick={runCron}
          disabled={running}
          className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm text-cream disabled:opacity-60"
        >
          <RefreshCw size={16} className={running ? "animate-spin" : ""} />
          {running ? "Running…" : "Run daily job"}
        </button>
      </div>
      {summary && <p className="rounded-2xl bg-leaf/10 px-4 py-3 text-sm text-leaf">{summary}</p>}
      {error && <p className="rounded-2xl bg-rust/10 px-4 py-3 text-sm text-rust">{error}</p>}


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
        <h2 className="font-display text-2xl">Users</h2>
        <div className="mt-4">
          <AdminUsers />
        </div>
      </section>

      <section>
        <h2 className="font-display text-2xl">
          Kitchens
          {pendingKitchens > 0 && <span className="ml-2 align-middle rounded-full bg-rust/10 px-2 py-0.5 text-sm text-rust">{pendingKitchens} pending</span>}
        </h2>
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
        <h2 className="font-display text-2xl">
          Complaints
          {openComplaints > 0 && <span className="ml-2 align-middle rounded-full bg-rust/10 px-2 py-0.5 text-sm text-rust">{openComplaints} open</span>}
        </h2>
        <div className="mt-4 space-y-3">
          {board.complaints.map((complaint) => (
            <ComplaintCard key={complaint.id} complaint={complaint} canManage onChange={load} />
          ))}
          {board.complaints.length === 0 && <p className="text-sm text-ink/50">No complaints.</p>}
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
