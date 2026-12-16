import { useNavigate } from "react-router-dom";
import { ChefHat, UtensilsCrossed } from "lucide-react";
import { setIntent } from "../lib/intent";
import DabbaMark from "../components/DabbaMark";

export default function Welcome() {
  const navigate = useNavigate();

  function choose(intent) {
    setIntent(intent);
    navigate(intent === "PROVIDER" ? "/register?role=PROVIDER" : "/register?role=CUSTOMER");
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-3xl flex-col justify-center">
      <div className="flex items-center gap-3">
        <DabbaMark className="h-12 w-12" />
        <div>
          <p className="font-display text-2xl">DabbaFlow</p>
          <p className="text-[11px] uppercase tracking-[0.18em] text-ink/50">subscription kitchen</p>
        </div>
      </div>
      <h1 className="mt-8 font-display text-4xl leading-tight md:text-5xl">Who are you here as?</h1>
      <p className="mt-3 max-w-xl text-ink/65">
        Pick one to start. Customers subscribe to daily tiffin. Kitchens list plans and cook the month.
      </p>

      <div className="mt-10 grid gap-4 md:grid-cols-2">
        <button
          type="button"
          onClick={() => choose("CUSTOMER")}
          className="paper-card rounded-[2rem] p-8 text-left shadow-ticket transition hover:-translate-y-0.5"
        >
          <UtensilsCrossed className="text-rust" size={28} />
          <h2 className="mt-4 font-display text-3xl">I want tiffin</h2>
          <p className="mt-2 text-sm leading-6 text-ink/65">
            Browse home kitchens, subscribe once, skip or pause days, and get a dabba generated every day.
          </p>
        </button>
        <button
          type="button"
          onClick={() => choose("PROVIDER")}
          className="paper-card rounded-[2rem] p-8 text-left shadow-ticket transition hover:-translate-y-0.5"
        >
          <ChefHat className="text-leaf" size={28} />
          <h2 className="mt-4 font-display text-3xl">I cook and deliver</h2>
          <p className="mt-2 text-sm leading-6 text-ink/65">
            Put your kitchen on DabbaFlow. Post menus, set capacity, and manage subscribers and deliveries.
          </p>
        </button>
      </div>

      <button
        type="button"
        onClick={() => navigate("/login")}
        className="mt-8 text-left text-sm text-ink/55"
      >
        I already have an account — sign in
      </button>
    </div>
  );
}
