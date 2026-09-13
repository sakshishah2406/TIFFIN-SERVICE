import React, { useEffect, useState } from "react";
import api from "../api/axiosInstance";
import { ChefHat, Flame, ShieldAlert, PackageCheck } from "lucide-react";

export default function MealPlannerPage({ providerId }) {
  const [planner, setPlanner] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPlanner = async () => {
      try {
        const response = await api.get(`/providers/${providerId}/cooking-planner`);
        setPlanner(response.data.breakdown);
      } catch (err) {
        console.error("Failed loading kitchen manifest", err);
      } finally {
        setLoading(false);
      }
    };
    if (providerId) fetchPlanner();
  }, [providerId]);

  if (loading) return <div className="p-6 text-gray-500 font-medium">Loading Kitchen Prep Engine...</div>;

  return (
    <div className="max-w-6xl mx-auto p-6 bg-slate-50 min-h-screen rounded-[2rem]">
      <div className="flex items-center justify-between mb-8 bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
        <div className="flex items-center gap-4">
          <div className="bg-orange-500 p-3 rounded-xl text-white shadow-lg shadow-orange-500/20">
            <ChefHat size={32} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Kitchen Cooking Manifest</h1>
            <p className="text-slate-500 text-sm">Prep counts for the selected day, plus tomorrow&apos;s ingredient forecast.</p>
          </div>
        </div>
        <div className="bg-emerald-50 text-emerald-700 px-4 py-2 rounded-full font-semibold text-sm border border-emerald-200">
          ● Cutoff Locked
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
          <div className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">Total Meals Required</div>
          <div className="text-3xl font-extrabold text-slate-800">{planner?.totalMeals || 0}</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
          <div className="text-amber-500 text-xs font-bold uppercase tracking-wider mb-1">Lunch Prep</div>
          <div className="text-3xl font-extrabold text-slate-800">{planner?.lunchCount || 0}</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
          <div className="text-indigo-500 text-xs font-bold uppercase tracking-wider mb-1">Dinner Prep</div>
          <div className="text-3xl font-extrabold text-slate-800">{planner?.dinnerCount || 0}</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
          <div className="text-rose-500 text-xs font-bold uppercase tracking-wider mb-1">Allergy Substitutions</div>
          <div className="text-3xl font-extrabold text-slate-800 flex items-center gap-2">
            {planner?.substitutedCount || 0}
            <ShieldAlert size={20} className="text-rose-500" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
          <div className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">Meal satisfaction</div>
          <div className="text-3xl font-extrabold text-slate-800">{planner?.satisfaction?.score ?? "—"}<span className="text-base font-medium text-slate-400">/100</span></div>
          <p className="mt-2 text-xs text-slate-500">Delivered + no complaint + no next-day skip + positive feedback</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-rose-100 shadow-sm">
          <div className="text-rose-500 text-xs font-bold uppercase tracking-wider mb-1">Likely to dislike tomorrow</div>
          <div className="text-3xl font-extrabold text-slate-800">{planner?.dislikeRisk?.count ?? 0}</div>
          <p className="mt-2 text-xs text-slate-500">{planner?.dislikeRisk?.menuItems?.join(" · ") || "No menu posted"}</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-emerald-100 shadow-sm">
          <div className="text-emerald-600 text-xs font-bold uppercase tracking-wider mb-1">Tomorrow forecast</div>
          <p className="mt-2 text-sm text-slate-700">Rice <span className="font-bold">{planner?.forecast?.riceKg ?? 0} kg</span></p>
          <p className="text-sm text-slate-700">Dal <span className="font-bold">{planner?.forecast?.dalKg ?? 0} kg</span></p>
          <p className="text-sm text-slate-700">Rotis <span className="font-bold">{planner?.forecast?.rotiPieces ?? 0}</span></p>
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm mb-8">
        <h3 className="text-lg font-bold text-slate-800 mb-4">Food preference breakdown</h3>
        <div className="grid grid-cols-4 gap-4 text-center">
          {["VEG", "JAIN", "NON_VEG", "VEGAN"].map((key) => (
            <div key={key} className="bg-slate-50 p-4 rounded-xl border border-slate-100">
              <span className="text-sm text-slate-500 font-medium">{key.replace("_", "-")}</span>
              <div className="text-xl font-bold text-slate-800 mt-1">{planner?.foodPreference?.[key] || 0}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
          <Flame className="text-orange-500" size={20} /> Spice Preference Breakdown
        </h3>
        <div className="grid grid-cols-3 gap-4 text-center">
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
            <span className="text-sm text-slate-500 font-medium">Mild</span>
            <div className="text-xl font-bold text-slate-800 mt-1">{planner?.spiceLevels?.Mild}</div>
          </div>
          <div className="bg-orange-50 p-4 rounded-xl border border-orange-100">
            <span className="text-sm text-orange-600 font-medium">Medium</span>
            <div className="text-xl font-bold text-orange-900 mt-1">{planner?.spiceLevels?.Medium}</div>
          </div>
          <div className="bg-rose-50 p-4 rounded-xl border border-rose-100">
            <span className="text-sm text-rose-600 font-medium">Spicy</span>
            <div className="text-xl font-bold text-rose-900 mt-1">{planner?.spiceLevels?.Spicy}</div>
          </div>
        </div>
      </div>

      <p className="mt-6 flex items-center gap-2 text-sm text-slate-500">
        <PackageCheck size={16} className="text-emerald-600" />
        Counts exclude skipped and paused dabbas. Capacity lunch {planner?.lunchCapacity || "—"} / dinner {planner?.dinnerCapacity || "—"}.
      </p>
    </div>
  );
}
