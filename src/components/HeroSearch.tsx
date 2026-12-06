import React from 'react';
import { Calendar, MapPin, Search } from 'lucide-react';
import { BRAND_NAME, BRAND_TAGLINE, CITIES } from '../constants.ts';
import type { City } from '../types.ts';
import { calculateRentalDays } from '../utils/ist.ts';

interface HeroSearchProps {
  selectedCity: 'All' | City;
  pickupDate: string;
  returnDate: string;
  todayIst: string;
  onCityChange: (city: 'All' | City) => void;
  onPickupDateChange: (date: string) => void;
  onReturnDateChange: (date: string) => void;
  onSearchSubmit: () => void;
}

export const HeroSearch: React.FC<HeroSearchProps> = ({
  selectedCity,
  pickupDate,
  returnDate,
  todayIst,
  onCityChange,
  onPickupDateChange,
  onReturnDateChange,
  onSearchSubmit,
}) => {
  const days = pickupDate && returnDate ? calculateRentalDays(pickupDate, returnDate) : 1;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchSubmit();
  };

  return (
    <section className="bg-[#101827] text-white pt-10 pb-14 sm:pt-14 sm:pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="max-w-3xl space-y-4">
          <p className="text-sm font-medium text-[#F5A623] tracking-wide">
            {BRAND_NAME} · Gwalior · Indore · Agra
          </p>
          <h1 className="font-display font-extrabold text-[clamp(2.25rem,4.8vw,3.75rem)] leading-[1.08] tracking-tight text-white [text-wrap:balance]">
            Find your ride. Feel the freedom.
          </h1>
          <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
            {BRAND_TAGLINE}. Self-drive hatchbacks, sedans, SUVs, bikes and scooters with upfront daily rates, transparent refundable deposits, and instant online agreements.
          </p>
        </div>

        {/* White Rounded Search Card */}
        <form
          onSubmit={handleSubmit}
          className="mt-8 sm:mt-10 bg-white text-[#101827] rounded-2xl p-4 sm:p-6 shadow-xl shadow-black/20"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
            <div className="space-y-1.5">
              <label htmlFor="hero-city" className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <MapPin className="w-3.5 h-3.5 text-[#101827]" />
                Pickup City
              </label>
              <select
                id="hero-city"
                value={selectedCity}
                onChange={(e) => onCityChange(e.target.value as 'All' | City)}
                className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-[#101827] focus:outline-none focus:ring-2 focus:ring-[#F5A623] focus:border-[#F5A623]"
              >
                <option value="All">All Cities (Gwalior, Indore, Agra)</option>
                {CITIES.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="hero-pickup" className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <Calendar className="w-3.5 h-3.5 text-[#101827]" />
                Pickup Date (IST)
              </label>
              <input
                id="hero-pickup"
                type="date"
                min={todayIst}
                value={pickupDate}
                onChange={(e) => onPickupDateChange(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-[#101827] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#F5A623] focus:border-[#F5A623]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="hero-return" className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <Calendar className="w-3.5 h-3.5 text-[#101827]" />
                Return Date (IST)
              </label>
              <input
                id="hero-return"
                type="date"
                min={pickupDate || todayIst}
                value={returnDate}
                onChange={(e) => onReturnDateChange(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-[#101827] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#F5A623] focus:border-[#F5A623]"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[46px] px-5 py-3 rounded-xl bg-[#F5A623] hover:bg-[#e59819] active:scale-[0.99] text-[#101827] font-bold text-sm flex items-center justify-center gap-2 transition-all whitespace-nowrap cursor-pointer"
            >
              <Search className="w-4 h-4" />
              Search Rides
            </button>
          </div>

          <div className="mt-3.5 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              All dates follow India Standard Time (IST). Double-booked vehicles are automatically filtered out.
            </span>
            <span className="font-medium text-[#101827] tabular-nums">
              Selected duration: {days} day{days > 1 ? 's' : ''}
            </span>
          </div>
        </form>
      </div>
    </section>
  );
};
