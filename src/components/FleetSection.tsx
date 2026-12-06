import React, { useState } from 'react';
import { CarFront, CalendarX2 } from 'lucide-react';
import { VEHICLE_FILTERS } from '../constants.ts';
import type { City, Vehicle, VehicleType } from '../types.ts';
import { calculateRentalDays, formatDisplayDate, formatInr } from '../utils/ist.ts';

export interface FleetVehicle extends Vehicle {
  isAvailableForDates?: boolean;
}

interface FleetSectionProps {
  vehicles: FleetVehicle[];
  loading: boolean;
  selectedCity: 'All' | City;
  selectedType: 'All' | VehicleType;
  pickupDate: string;
  returnDate: string;
  onlyAvailable: boolean;
  onSelectType: (type: 'All' | VehicleType) => void;
  onToggleOnlyAvailable: (v: boolean) => void;
  onResetFilters: () => void;
  onBookVehicle: (vehicle: FleetVehicle) => void;
}

const VehiclePhoto: React.FC<{ src: string; alt: string; type: VehicleType }> = ({
  src,
  alt,
  type,
}) => {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div className="aspect-[4/3] w-full bg-slate-100 flex flex-col items-center justify-center gap-2 text-slate-400">
        <CarFront className="w-10 h-10" />
        <span className="text-xs font-medium text-slate-500">{type}</span>
      </div>
    );
  }

  return (
    <div className="aspect-[4/3] w-full bg-[#ECEEF2] overflow-hidden">
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
      />
    </div>
  );
};

export const FleetSection: React.FC<FleetSectionProps> = ({
  vehicles,
  loading,
  selectedCity,
  selectedType,
  pickupDate,
  returnDate,
  onlyAvailable,
  onSelectType,
  onToggleOnlyAvailable,
  onResetFilters,
  onBookVehicle,
}) => {
  const days = pickupDate && returnDate ? calculateRentalDays(pickupDate, returnDate) : 1;

  const visibleVehicles = onlyAvailable
    ? vehicles.filter((v) => v.isAvailableForDates !== false)
    : vehicles;

  return (
    <section id="fleet" className="py-12 sm:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#101827] tracking-tight">
              Self-Drive Fleet
            </h2>
            <p className="text-sm text-slate-600">
              {selectedCity === 'All' ? 'Gwalior, Indore & Agra' : `${selectedCity} Fleet`}
              {pickupDate && returnDate ? (
                <>
                  {' · '}
                  {formatDisplayDate(pickupDate)} to {formatDisplayDate(returnDate)} ({days} day
                  {days > 1 ? 's' : ''})
                </>
              ) : null}
            </p>
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={onlyAvailable}
              onChange={(e) => onToggleOnlyAvailable(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 accent-[#101827]"
            />
            Show available only
          </label>
        </div>

        {/* Interactive Category Filter Bar */}
        <div
          role="tablist"
          aria-label="Filter vehicles by category"
          className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0"
        >
          {VEHICLE_FILTERS.map((category) => {
            const active = selectedType === category;
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectType(category)}
                className={`min-h-[42px] px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#101827] text-white'
                    : 'bg-white text-slate-700 border border-slate-200 hover:border-slate-300 hover:text-[#101827]'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>

        {/* Fleet Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden animate-pulse"
              >
                <div className="aspect-[4/3] bg-slate-200" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-28 bg-slate-200 rounded" />
                  <div className="h-5 w-48 bg-slate-200 rounded" />
                  <div className="h-3 w-40 bg-slate-200 rounded" />
                  <div className="h-11 w-full bg-slate-200 rounded-xl mt-4" />
                </div>
              </div>
            ))}
          </div>
        ) : visibleVehicles.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-12 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
              <CalendarX2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="font-display font-bold text-lg text-[#101827]">
                No vehicles match your search
              </h3>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                Try switching the vehicle category, checking another city, or adjusting your pickup and return dates.
              </p>
            </div>
            <button
              type="button"
              onClick={onResetFilters}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#F5A623] hover:bg-[#e59819] text-[#101827] font-semibold text-sm transition-colors cursor-pointer"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleVehicles.map((vehicle) => {
              const available = vehicle.isAvailableForDates !== false;
              const estRent = vehicle.dailyRate * days;
              return (
                <article
                  key={vehicle.id}
                  className="group bg-white rounded-2xl border border-slate-200/80 overflow-hidden flex flex-col justify-between transition-shadow hover:shadow-md"
                >
                  <div>
                    <VehiclePhoto
                      src={vehicle.imageUrl}
                      alt={`${vehicle.name} ${vehicle.type} in ${vehicle.city}`}
                      type={vehicle.type}
                    />
                    <div className="p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span>
                          {vehicle.type} · {vehicle.city}
                        </span>
                      </div>

                      <h3 className="font-display font-bold text-lg text-[#101827] leading-snug">
                        {vehicle.name}
                      </h3>

                      <p className="text-sm text-slate-600">
                        {vehicle.seats} Seats · {vehicle.fuel} · {vehicle.gear}
                      </p>

                      <div className="pt-3 border-t border-slate-100 flex items-baseline justify-between gap-2">
                        <div>
                          <span className="font-display font-extrabold text-xl text-[#101827] tabular-nums">
                            {formatInr(vehicle.dailyRate)}
                          </span>
                          <span className="text-xs text-slate-500"> / day</span>
                        </div>
                        <div className="text-right text-xs text-slate-600 tabular-nums">
                          Deposit: <span className="font-semibold text-[#101827]">{formatInr(vehicle.deposit)}</span>
                        </div>
                      </div>

                      {days > 1 && (
                        <p className="text-xs text-slate-500 tabular-nums">
                          {days} days rental: {formatInr(estRent)} + {formatInr(vehicle.deposit)} refundable deposit
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="px-5 pb-5">
                    {available ? (
                      <button
                        type="button"
                        onClick={() => onBookVehicle(vehicle)}
                        className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F5A623] hover:bg-[#e59819] active:scale-[0.99] text-[#101827] font-bold text-sm transition-all cursor-pointer"
                      >
                        Book now
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled
                        className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 text-slate-500 font-semibold text-sm cursor-not-allowed"
                      >
                        Booked for selected dates
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
