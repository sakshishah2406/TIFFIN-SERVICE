export default function ProfileIcon({ user, size = "md" }) {
  const initials = String(user?.name || "C")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
  const box = size === "lg" ? "h-20 w-20 text-2xl" : "h-9 w-9 text-xs";

  if (user?.avatarUrl) {
    return (
      <img
        src={user.avatarUrl}
        alt={user.name}
        className={`${box} rounded-full object-cover border border-ink/10 bg-white`}
      />
    );
  }

  return (
    <span className={`${box} inline-flex items-center justify-center rounded-full bg-rust text-white font-semibold`}>
      {initials || "C"}
    </span>
  );
}
