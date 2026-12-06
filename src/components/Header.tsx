import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { BRAND_NAME } from '../constants.ts';

interface HeaderProps {
  logoUrl: string;
  onNavigateHome: () => void;
  onOpenStatusModal: () => void;
  onScrollToSection: (sectionId: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  logoUrl,
  onNavigateHome,
  onOpenStatusModal,
  onScrollToSection,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (sectionId: string) => {
    setMobileMenuOpen(false);
    onScrollToSection(sectionId);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#101827] text-white border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Brand logo on white box */}
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onNavigateHome();
          }}
          className="flex items-center gap-3 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5A623] rounded-lg"
        >
          <span className="bg-white rounded-lg p-1 flex items-center justify-center shrink-0">
            <img
              src={logoUrl}
              alt={`${BRAND_NAME} logo`}
              referrerPolicy="no-referrer"
              className="h-9 w-9 object-contain"
            />
          </span>
          <span className="font-display font-bold text-base sm:text-lg tracking-tight text-white whitespace-nowrap shrink-0">
            DrivingZone
          </span>
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-200">
          <button
            type="button"
            onClick={() => handleNavClick('fleet')}
            className="hover:text-[#F5A623] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Vehicles
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('how-it-works')}
            className="hover:text-[#F5A623] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('list-vehicle')}
            className="hover:text-[#F5A623] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            List Vehicle
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('terms')}
            className="hover:text-[#F5A623] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Terms
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenStatusModal();
            }}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#F5A623] hover:bg-[#e59819] text-[#101827] font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Booking Status
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="md:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-[#101827] border-t border-white/10 px-4 py-3 space-y-1">
          <button
            type="button"
            onClick={() => handleNavClick('fleet')}
            className="w-full text-left min-h-[44px] px-3 rounded-xl text-sm font-medium text-slate-100 hover:bg-white/10 transition-colors cursor-pointer"
          >
            Vehicles
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('how-it-works')}
            className="w-full text-left min-h-[44px] px-3 rounded-xl text-sm font-medium text-slate-100 hover:bg-white/10 transition-colors cursor-pointer"
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('list-vehicle')}
            className="w-full text-left min-h-[44px] px-3 rounded-xl text-sm font-medium text-slate-100 hover:bg-white/10 transition-colors cursor-pointer"
          >
            List Your Vehicle
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('terms')}
            className="w-full text-left min-h-[44px] px-3 rounded-xl text-sm font-medium text-slate-100 hover:bg-white/10 transition-colors cursor-pointer"
          >
            Terms &amp; Refunds
          </button>
        </div>
      )}
    </header>
  );
};
