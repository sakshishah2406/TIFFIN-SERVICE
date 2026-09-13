import React from "react";
import { Star, Clock, ShieldCheck, MapPin } from "lucide-react";

export default function ProviderCard({ provider }) {
  return (
    <div className="bg-white rounded-2xl overflow-hidden border border-slate-100 shadow-sm hover:shadow-xl transition-all duration-300 group cursor-pointer">
      <div className="relative h-48 bg-slate-200 overflow-hidden">
        <img
          src={provider.imageUrl || "https://images.unsplash.com/photo-1546069901-ba9599a7e63c"}
          alt={provider.businessName}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute top-3 right-3 bg-white/90 backdrop-blur-md px-2.5 py-1 rounded-full text-xs font-bold text-slate-800 flex items-center gap-1 shadow-sm">
          <Star size={14} className="fill-amber-400 text-amber-400" />
          {provider.rating || "4.8"}
        </div>
      </div>

      <div className="p-5">
        <div className="flex justify-between items-start mb-2">
          <h3 className="text-lg font-bold text-slate-800 group-hover:text-orange-500 transition-colors">
            {provider.businessName}
          </h3>
          {provider.isApproved && (
            <span className="text-emerald-600 bg-emerald-50 p-1 rounded-full" title="FSSAI Verified">
              <ShieldCheck size={18} />
            </span>
          )}
        </div>

        <p className="text-slate-500 text-sm line-clamp-2 mb-4">
          {provider.description}
        </p>

        <div className="flex items-center gap-4 text-xs font-medium text-slate-500 pt-3 border-t border-slate-100">
          <div className="flex items-center gap-1">
            <Clock size={14} className="text-orange-500" />
            <span>Daily Lunch & Dinner</span>
          </div>
          <div className="flex items-center gap-1">
            <MapPin size={14} className="text-slate-400" />
            <span>{provider.pincodesServed?.length || 0} Pincodes</span>
          </div>
        </div>
      </div>
    </div>
  );
}
