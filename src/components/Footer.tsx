import React from 'react';
import { BRAND_NAME, BRAND_TAGLINE, CITIES, CITY_HUBS } from '../constants.ts';

interface FooterProps {
  logoUrl: string;
  onScrollToSection: (sectionId: string) => void;
  onOpenStatusModal: () => void;
  onOpenPrivacy: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  logoUrl,
  onScrollToSection,
  onOpenStatusModal,
  onOpenPrivacy,
}) => {
  return (
    <footer className="bg-[#101827] text-slate-300 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-12 gap-8">
        <div className="md:col-span-5 space-y-4">
          <div className="inline-flex items-center gap-3">
            <span className="bg-white rounded-xl p-1.5 flex items-center justify-center">
              <img
                src={logoUrl}
                alt={`${BRAND_NAME} logo`}
                referrerPolicy="no-referrer"
                className="h-11 w-11 object-contain"
              />
            </span>
            <div>
              <p className="font-display font-bold text-lg text-white leading-tight">
                {BRAND_NAME}
              </p>
              <p className="text-xs text-[#F5A623]">{BRAND_TAGLINE}</p>
            </div>
          </div>
          <p className="text-sm text-slate-400 max-w-sm leading-relaxed">
            Reliable self-drive cars, bikes, and scooters across Gwalior, Indore, and Agra with upfront daily pricing and transparent refundable deposits.
          </p>
        </div>

        <div className="md:col-span-4 space-y-3">
          <h3 className="font-display font-semibold text-sm text-white">Pickup Hubs</h3>
          <ul className="space-y-2.5 text-sm text-slate-400">
            {CITIES.map((city) => (
              <li key={city}>
                <span className="font-medium text-slate-200">{city}:</span> {CITY_HUBS[city].hub}
              </li>
            ))}
          </ul>
        </div>

        <div className="md:col-span-3 space-y-3">
          <h3 className="font-display font-semibold text-sm text-white">Quick Links</h3>
          <ul className="space-y-2 text-sm">
            <li>
              <button
                type="button"
                onClick={() => onScrollToSection('fleet')}
                className="text-slate-300 hover:text-[#F5A623] transition-colors cursor-pointer"
              >
                Browse Fleet
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onScrollToSection('how-it-works')}
                className="text-slate-300 hover:text-[#F5A623] transition-colors cursor-pointer"
              >
                How It Works
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onScrollToSection('list-vehicle')}
                className="text-slate-300 hover:text-[#F5A623] transition-colors cursor-pointer"
              >
                List Your Vehicle
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={onOpenStatusModal}
                className="text-slate-300 hover:text-[#F5A623] transition-colors cursor-pointer"
              >
                Check Booking Status
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onScrollToSection('terms')}
                className="text-slate-300 hover:text-[#F5A623] transition-colors cursor-pointer"
              >
                Terms &amp; Refunds
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={onOpenPrivacy}
                className="text-slate-300 hover:text-[#F5A623] transition-colors cursor-pointer"
              >
                Privacy Policy
              </button>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} {BRAND_NAME}. All rights reserved.</p>
          <p>Gwalior · Indore · Agra (India Standard Time — IST)</p>
        </div>
      </div>
    </footer>
  );
};
