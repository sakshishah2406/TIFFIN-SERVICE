export default function DabbaMark({ className = "w-12 h-12" }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
      <rect width="80" height="80" rx="20" fill="#C2410C" />
      <ellipse cx="40" cy="26" rx="24" ry="9" fill="#F8EBD8" />
      <rect x="16" y="26" width="48" height="30" rx="6" fill="#FFF6EB" />
      <ellipse cx="40" cy="56" rx="24" ry="9" fill="#E8C9A0" />
      <ellipse cx="40" cy="26" rx="12" ry="4.5" fill="#E05A1A" />
      <rect x="22" y="36" width="36" height="3" rx="1.5" fill="#E8C9A0" />
      <rect x="22" y="44" width="36" height="3" rx="1.5" fill="#E8C9A0" />
    </svg>
  );
}
