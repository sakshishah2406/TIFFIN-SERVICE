const tones = {
  ACTIVE: "bg-leaf/10 text-leaf",
  PAUSED: "bg-sand text-ink",
  EXPIRED: "bg-ink/5 text-ink/60",
  CANCELLED: "bg-rust/10 text-rust",
  SCHEDULED: "bg-sand text-ink",
  PREPARING: "bg-saffron/15 text-saffron",
  OUT_FOR_DELIVERY: "bg-leaf/10 text-leaf",
  DELIVERED: "bg-ink/5 text-ink/70",
  SKIPPED: "bg-ink/5 text-ink/50",
  MISSED: "bg-rust/10 text-rust",
  OPEN: "bg-rust/10 text-rust",
  IN_PROGRESS: "bg-saffron/15 text-saffron",
  RESOLVED: "bg-leaf/10 text-leaf",
};

export default function StatusPill({ value }) {
  return (
    <span className={`rounded-full px-3 py-1 text-[11px] uppercase tracking-wider ${tones[value] || "bg-ink/5"}`}>
      {String(value || "").replaceAll("_", " ")}
    </span>
  );
}
