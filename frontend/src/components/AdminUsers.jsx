import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import api from "../api/client";
import StatusPill from "./StatusPill";

const ROLE_FILTERS = [
  ["", "All roles"],
  ["CUSTOMER", "Customers"],
  ["PROVIDER", "Providers"],
  ["ADMIN", "Admins"],
];
const STATUS_FILTERS = [
  ["", "Any status"],
  ["active", "Active"],
  ["suspended", "Suspended"],
];

const fmtDate = (value) =>
  value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";
const rupees = (value) => `₹${Math.round(Number(value) || 0).toLocaleString("en-IN")}`;

function RoleTag({ role }) {
  const tone = role === "ADMIN" ? "bg-ink text-cream" : role === "PROVIDER" ? "bg-saffron/15 text-saffron" : "bg-leaf/10 text-leaf";
  return <span className={`rounded-full px-2.5 py-0.5 text-[11px] uppercase tracking-wider ${tone}`}>{role.toLowerCase()}</span>;
}

export default function AdminUsers() {
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState("");

  // Search after a short pause in typing.
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(query.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  const load = useCallback(async () => {
    setError("");
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: "20" });
      if (search) params.set("q", search);
      if (role) params.set("role", role);
      if (status) params.set("status", status);
      const { data } = await api.get(`/api/admin/users?${params}`);
      setResult(data);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load users");
    }
  }, [page, search, role, status]);

  useEffect(() => {
    load();
  }, [load]);

  const pages = result ? Math.max(1, Math.ceil(result.total / result.pageSize)) : 1;

  return (
    <section className="space-y-4">
      {result?.counts && (
        <div className="grid gap-3 sm:grid-cols-5">
          {[
            ["All", result.counts.all],
            ["Customers", result.counts.customers],
            ["Providers", result.counts.providers],
            ["Admins", result.counts.admins],
            ["Suspended", result.counts.suspended],
          ].map(([label, value]) => (
            <article key={label} className="paper-card rounded-2xl px-4 py-3">
              <p className="text-[11px] uppercase tracking-wider text-ink/45">{label}</p>
              <p className="font-display text-2xl">{value}</p>
            </article>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <label className="relative min-w-[16rem] flex-1">
          <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink/40" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, email or phone"
            aria-label="Search users"
            className="w-full rounded-full border border-ink/10 bg-white/80 py-2.5 pl-10 pr-4 text-sm"
          />
        </label>
        <select
          value={role}
          onChange={(e) => { setRole(e.target.value); setPage(1); }}
          aria-label="Filter by role"
          className="rounded-full border border-ink/10 bg-white/80 px-4 py-2.5 text-sm"
        >
          {ROLE_FILTERS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <select
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}
          aria-label="Filter by status"
          className="rounded-full border border-ink/10 bg-white/80 px-4 py-2.5 text-sm"
        >
          {STATUS_FILTERS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>

      {error && <p className="rounded-2xl bg-rust/10 px-4 py-3 text-sm text-rust">{error}</p>}

      <div className="paper-card overflow-x-auto rounded-3xl">
        <table className="w-full min-w-[44rem] text-left text-sm">
          <thead className="text-[11px] uppercase tracking-wider text-ink/45">
            <tr className="border-b border-ink/5">
              <th className="px-5 py-3 font-normal">User</th>
              <th className="px-3 py-3 font-normal">Role</th>
              <th className="px-3 py-3 font-normal">Kitchen / plans</th>
              <th className="px-3 py-3 text-right font-normal">Wallet</th>
              <th className="px-3 py-3 font-normal">Joined</th>
              <th className="px-5 py-3 font-normal">Status</th>
            </tr>
          </thead>
          <tbody>
            {result?.users.map((user) => (
              <tr
                key={user.id}
                onClick={() => setOpenId(user.id)}
                className="cursor-pointer border-b border-ink/5 last:border-0 hover:bg-sand/40"
              >
                <td className="px-5 py-3">
                  <button type="button" className="text-left" onClick={(e) => { e.stopPropagation(); setOpenId(user.id); }}>
                    <span className="block font-medium">{user.name}</span>
                    <span className="block text-xs text-ink/50">{user.email} · {user.phone}</span>
                  </button>
                </td>
                <td className="px-3 py-3"><RoleTag role={user.role} /></td>
                <td className="px-3 py-3 text-ink/70">
                  {user.role === "PROVIDER"
                    ? user.kitchen?.businessName || "No kitchen yet"
                    : user.role === "CUSTOMER"
                      ? `${user.livePlans} live · ${user.totalPlans} total`
                      : "—"}
                </td>
                <td className="px-3 py-3 text-right tabular-nums">{user.role === "CUSTOMER" ? rupees(user.walletBalance) : "—"}</td>
                <td className="px-3 py-3 text-ink/60">{fmtDate(user.createdAt)}</td>
                <td className="px-5 py-3">
                  {user.suspendedAt
                    ? <span className="rounded-full bg-rust/10 px-3 py-1 text-[11px] uppercase tracking-wider text-rust">Suspended</span>
                    : <span className="text-xs text-ink/50">Active</span>}
                </td>
              </tr>
            ))}
            {result && result.users.length === 0 && (
              <tr><td colSpan="6" className="px-5 py-8 text-center text-ink/50">No users match.</td></tr>
            )}
            {!result && !error && (
              <tr><td colSpan="6" className="px-5 py-8 text-center text-ink/50">Loading users…</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {result && result.total > result.pageSize && (
        <div className="flex items-center justify-end gap-3 text-sm">
          <span className="text-ink/50">
            {(page - 1) * result.pageSize + 1}–{Math.min(page * result.pageSize, result.total)} of {result.total}
          </span>
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Previous page" className="rounded-full border border-ink/10 p-2 disabled:opacity-40">
            <ChevronLeft size={16} />
          </button>
          <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)} aria-label="Next page" className="rounded-full border border-ink/10 p-2 disabled:opacity-40">
            <ChevronRight size={16} />
          </button>
        </div>
      )}

      {openId && <UserPanel id={openId} onClose={() => setOpenId("")} onChanged={load} />}
    </section>
  );
}

function UserPanel({ id, onClose, onChanged }) {
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const { data } = await api.get(`/api/admin/users/${id}`);
      setDetail(data);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load this user");
    }
  }, [id]);

  useEffect(() => {
    setDetail(null);
    setReason("");
    load();
  }, [load]);

  useEffect(() => {
    const onKey = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function act(path, body) {
    setBusy(true);
    setError("");
    try {
      await api.post(`/api/admin/users/${id}/${path}`, body);
      setReason("");
      await Promise.all([load(), onChanged()]);
    } catch (err) {
      setError(err.response?.data?.message || "Could not update this account");
    } finally {
      setBusy(false);
    }
  }

  const user = detail?.user;
  const kitchen = detail?.kitchen;

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-ink/30" onClick={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="User details"
        onClick={(e) => e.stopPropagation()}
        className="h-full w-full max-w-lg space-y-6 overflow-y-auto bg-cream p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-rust">User</p>
            <h2 className="mt-1 font-display text-3xl">{user?.name || "…"}</h2>
            {user && <p className="mt-1 text-sm text-ink/60">{user.email} · {user.phone}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full border border-ink/10 p-2">
            <X size={16} />
          </button>
        </div>

        {error && <p className="rounded-2xl bg-rust/10 px-4 py-3 text-sm text-rust">{error}</p>}
        {!detail && !error && <p className="text-sm text-ink/50">Loading…</p>}

        {user && (
          <>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <RoleTag role={user.role} />
              <span className="text-ink/50">Joined {fmtDate(user.createdAt)}</span>
              {user.role === "CUSTOMER" && <span className="text-ink/50">· Wallet {rupees(user.walletBalance)}</span>}
            </div>

            {user.role !== "ADMIN" && (
              <section className={`rounded-3xl p-5 ${user.suspendedAt ? "bg-rust/10" : "paper-card"}`}>
                {user.suspendedAt ? (
                  <>
                    <p className="font-medium text-rust">Suspended since {fmtDate(user.suspendedAt)}</p>
                    <p className="mt-1 text-sm text-ink/70">Reason: {user.suspendedReason}</p>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => act("unsuspend")}
                      className="mt-3 rounded-full bg-ink px-4 py-2 text-sm text-cream disabled:opacity-50"
                    >
                      Restore account
                    </button>
                  </>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const extra = user.role === "PROVIDER"
                        ? "\n\nTheir kitchen will be hidden from customers. Deliveries already scheduled continue; use Shut down on the Kitchens tab to stop service."
                        : "\n\nTheir plans keep running; they just can't sign in.";
                      if (window.confirm(`Suspend ${user.name}? They will be signed out and can't sign in.${extra}`)) {
                        act("suspend", { reason });
                      }
                    }}
                    className="space-y-3"
                  >
                    <p className="font-medium">Suspend account</p>
                    <input
                      required
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      maxLength={300}
                      placeholder="Reason (shown to admins only)"
                      className="w-full rounded-2xl border border-ink/10 bg-white/80 px-4 py-2.5 text-sm"
                    />
                    <button type="submit" disabled={busy} className="rounded-full bg-rust px-4 py-2 text-sm text-white disabled:opacity-50">
                      Suspend
                    </button>
                  </form>
                )}
              </section>
            )}

            {kitchen && (
              <Section title="Kitchen">
                <p className="font-medium">{kitchen.businessName}</p>
                <p className="text-sm text-ink/60">
                  {kitchen.isOperating === false ? "Shut down" : kitchen.isApproved ? "Approved" : "Pending approval"} · {kitchen.rating}★ · {kitchen.liveSubscribers} live subscriber{kitchen.liveSubscribers === 1 ? "" : "s"}
                </p>
                <p className="text-sm text-ink/60">Serves {kitchen.pincodesServed.join(", ") || "—"}</p>
                <p className="text-sm text-ink/60">{kitchen.plans.map((plan) => `${plan.title} ${rupees(plan.price)}`).join(" · ") || "No plans"}</p>
              </Section>
            )}

            {user.role === "CUSTOMER" && (
              <>
                <Section title={`Plans (${user.subscriptions.length})`}>
                  {user.subscriptions.length === 0 && <Empty />}
                  {user.subscriptions.map((sub) => (
                    <div key={sub.id} className="flex items-center justify-between gap-3 py-1.5 text-sm">
                      <span>
                        {sub.provider.businessName} · {sub.mealType.toLowerCase()}
                        <span className="block text-xs text-ink/50">{fmtDate(sub.startDate)} – {fmtDate(sub.endDate)}{sub.autoRenew ? " · auto-renew" : ""}</span>
                      </span>
                      <StatusPill value={sub.status} />
                    </div>
                  ))}
                </Section>

                <Section title="Recent wallet activity">
                  {user.walletLogs.length === 0 && <Empty />}
                  {user.walletLogs.map((log) => (
                    <div key={log.id} className="flex justify-between gap-3 py-1 text-sm">
                      <span className="text-ink/70">
                        {log.reason}
                        <span className="block text-xs text-ink/45">{fmtDate(log.createdAt)}</span>
                      </span>
                      <span className={`tabular-nums ${log.type === "CREDIT" ? "text-leaf" : "text-ink"}`}>
                        {log.type === "CREDIT" ? "+" : "−"}{rupees(log.amount)}
                      </span>
                    </div>
                  ))}
                </Section>

                <Section title="Complaints">
                  {user.complaints.length === 0 && <Empty />}
                  {user.complaints.map((row) => (
                    <div key={row.id} className="flex items-center justify-between gap-3 py-1 text-sm">
                      <span>
                        {row.category.replaceAll("_", " ").toLowerCase()}
                        <span className="block text-xs text-ink/45">{fmtDate(row.createdAt)}</span>
                      </span>
                      <StatusPill value={row.status} />
                    </div>
                  ))}
                </Section>

                <Section title="Addresses">
                  {user.addresses.length === 0 && <Empty />}
                  {user.addresses.map((row) => (
                    <p key={row.id} className="py-1 text-sm text-ink/70">
                      <span className="font-medium text-ink">{row.label}{row.isDefault ? " (default)" : ""}</span> · {row.building}, {row.area}, {row.city} {row.pincode}
                    </p>
                  ))}
                </Section>

                <Section title="Allergies">
                  <p className="text-sm text-ink/70">
                    {user.allergies.length ? user.allergies.map((row) => row.allergen).join(", ") : "None recorded"}
                  </p>
                </Section>
              </>
            )}
          </>
        )}
      </aside>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section>
      <h3 className="text-xs uppercase tracking-[0.2em] text-ink/45">{title}</h3>
      <div className="mt-2 divide-y divide-ink/5">{children}</div>
    </section>
  );
}

function Empty() {
  return <p className="py-1 text-sm text-ink/45">None yet.</p>;
}
