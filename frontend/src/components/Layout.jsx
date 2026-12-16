import { Outlet } from "react-router-dom";
import Navbar from "./Navbar";

export default function Layout() {
  return (
    <div className="min-h-screen text-ink">
      <Navbar />
      <main className="mx-auto max-w-6xl px-5 py-8">
        <Outlet />
      </main>
      <footer className="border-t border-ink/10 px-5 py-8 text-center text-xs text-ink/50">
        DabbaFlow — subscribe once, get a daily dabba. Customers and home kitchens.
      </footer>
    </div>
  );
}
