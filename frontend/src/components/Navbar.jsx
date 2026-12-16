import { Link, NavLink } from "react-router-dom";
import { Bell, LogOut, UtensilsCrossed } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { homePath } from "../lib/intent";
import DabbaMark from "./DabbaMark";
import ProfileIcon from "./ProfileIcon";

const linkClass = ({ isActive }) =>
  `text-sm ${isActive ? "text-rust font-semibold" : "text-ink/70 hover:text-ink"}`;

export default function Navbar() {
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-20 border-b border-ink/10 bg-cream/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4">
        <Link to={homePath(user)} className="flex items-center gap-3">
          <DabbaMark className="h-10 w-10" />
          <div>
            <p className="font-display text-xl leading-none text-ink">DabbaFlow</p>
            <p className="text-[11px] uppercase tracking-[0.18em] text-ink/50">subscription kitchen</p>
          </div>
        </Link>

        <nav className="flex flex-wrap items-center gap-4">
          <NavLink to="/providers" className={linkClass}>
            Kitchens
          </NavLink>
          {user?.role === "CUSTOMER" && (
            <>
              <NavLink to="/dashboard" className={linkClass}>
                My dabba
              </NavLink>
              <NavLink to="/deliveries" className={linkClass}>
                Deliveries
              </NavLink>
              <NavLink to="/wallet" className={linkClass}>
                Wallet
              </NavLink>
            </>
          )}
          {user?.role === "PROVIDER" && (
            <>
              <NavLink to="/kitchen" className={linkClass}>
                Kitchen
              </NavLink>
              <NavLink to="/kitchen/planner" className={linkClass}>
                Manifest
              </NavLink>
            </>
          )}
          {user?.role === "ADMIN" && (
            <NavLink to="/admin" className={linkClass}>
              Admin
            </NavLink>
          )}
        </nav>

        <div className="flex items-center gap-3">
          {user ? (
            <>
              <Link to="/notifications" className="rounded-full border border-ink/10 bg-white/70 p-2">
                <Bell size={16} />
              </Link>
              <Link to="/profile" className="flex items-center gap-2" aria-label="Open profile">
                <ProfileIcon user={user} />
                <span className="hidden text-sm text-ink/70 sm:block">{user.name.split(" ")[0]}</span>
              </Link>
              <button type="button" onClick={logout} className="rounded-full border border-ink/10 bg-white/70 p-2" aria-label="Sign out">
                <LogOut size={16} />
              </button>
            </>
          ) : (
            <>
              <Link to="/welcome" className="text-sm text-ink/70">
                Get started
              </Link>
              <Link to="/login" className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm text-cream">
                <UtensilsCrossed size={14} />
                Sign in
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
