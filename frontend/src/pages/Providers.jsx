import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client";
import KitchenFilters from "../components/KitchenFilters";
import ProviderCard from "../components/ProviderCard";

const empty = { cuisine: "", foodType: "", minRating: "", pincode: "", minPrice: "", maxPrice: "" };

export default function Providers() {
  const [providers, setProviders] = useState([]);
  const [filters, setFilters] = useState(empty);

  async function load(next = filters) {
    const params = new URLSearchParams();
    Object.entries(next).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });
    const { data } = await api.get(`/api/providers?${params.toString()}`);
    setProviders(data.providers);
  }

  useEffect(() => {
    load();
  }, []);

  function apply(next) {
    setFilters(next);
    load(next);
  }

  return (
    <div>
      <p className="text-xs uppercase tracking-[0.2em] text-rust">Kitchens</p>
      <h1 className="mt-2 font-display text-4xl">Home kitchens on DabbaFlow</h1>
      <KitchenFilters filters={filters} onChange={apply} />
      <div className="mt-8 grid gap-5 md:grid-cols-2">
        {providers.map((provider) => (
          <Link key={provider.id} to={`/providers/${provider.id}`}>
            <ProviderCard provider={provider} allProviders={providers} />
          </Link>
        ))}
        {providers.length === 0 && <p className="text-sm text-ink/50">No kitchens match those filters.</p>}
      </div>
    </div>
  );
}
