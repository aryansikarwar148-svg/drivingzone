import { useCallback, useEffect, useState } from 'react';
import { AdminPanel } from './components/AdminPanel.tsx';
import { BookingModal } from './components/BookingModal.tsx';
import { BookingStatusModal } from './components/BookingStatusModal.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { FleetSection, type FleetVehicle } from './components/FleetSection.tsx';
import { Footer } from './components/Footer.tsx';
import { Header } from './components/Header.tsx';
import { HeroSearch } from './components/HeroSearch.tsx';
import { HowItWorksSection } from './components/HowItWorksSection.tsx';
import { ListVehicleSection } from './components/ListVehicleSection.tsx';
import { PrivacyPolicyPage } from './components/PrivacyPolicyPage.tsx';
import { TermsSection } from './components/TermsSection.tsx';
import { DEFAULT_LOGO_URL } from './constants.ts';
import { testFirestoreConnection } from './firebase.ts';
import type { AvailabilityBlock, City, Vehicle, VehicleType } from './types.ts';
import { addDaysToDateString, getTodayIstDate } from './utils/ist.ts';

type RouteView = 'home' | 'privacy' | 'admin';

function resolveRoute(pathname: string): RouteView {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/admin') return 'admin';
  if (clean === '/privacy') return 'privacy';
  return 'home';
}

export default function App() {
  const [route, setRoute] = useState<RouteView>(() => resolveRoute(window.location.pathname));
  const [logoUrl, setLogoUrl] = useState<string>(DEFAULT_LOGO_URL);
  const [hasRazorpay, setHasRazorpay] = useState(false);
  const [todayIst, setTodayIst] = useState<string>(() => getTodayIstDate());

  // Fleet & Search state
  const [selectedCity, setSelectedCity] = useState<'All' | City>('All');
  const [selectedType, setSelectedType] = useState<'All' | VehicleType>('All');
  const [pickupDate, setPickupDate] = useState<string>(() => getTodayIstDate());
  const [returnDate, setReturnDate] = useState<string>(() =>
    addDaysToDateString(getTodayIstDate(), 1),
  );
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [vehicles, setVehicles] = useState<FleetVehicle[]>([]);
  const [availabilityBlocks, setAvailabilityBlocks] = useState<AvailabilityBlock[]>([]);
  const [loadingFleet, setLoadingFleet] = useState(true);

  // Modals state
  const [bookingVehicle, setBookingVehicle] = useState<Vehicle | null>(null);
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [statusPrefill, setStatusPrefill] = useState<{ ref: string; mobile: string }>({
    ref: '',
    mobile: '',
  });

  const navigateTo = useCallback((nextPath: string) => {
    window.history.pushState({}, '', nextPath);
    setRoute(resolveRoute(nextPath));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => setRoute(resolveRoute(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Boot Firestore connection check & brand config
  useEffect(() => {
    testFirestoreConnection();
    fetch('/api/brand/config')
      .then((r) => r.json())
      .then((data) => {
        if (data.logoUrl) setLogoUrl(data.logoUrl);
        setHasRazorpay(Boolean(data.hasRazorpay));
        if (data.todayIst) {
          setTodayIst(data.todayIst);
          setPickupDate((prev) => (prev < data.todayIst ? data.todayIst : prev));
          setReturnDate((prev) =>
            prev < data.todayIst ? addDaysToDateString(data.todayIst, 1) : prev,
          );
        }
      })
      .catch(() => {
        // Keep defaults
      });
  }, []);

  // Keep browser favicon synced with brand logo
  useEffect(() => {
    const existing = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (existing) {
      existing.href = logoUrl;
    }
  }, [logoUrl]);

  const fetchVehicles = useCallback(async () => {
    setLoadingFleet(true);
    try {
      const params = new URLSearchParams();
      if (selectedCity !== 'All') params.set('city', selectedCity);
      if (selectedType !== 'All') params.set('type', selectedType);
      if (pickupDate) params.set('pickupDate', pickupDate);
      if (returnDate) params.set('returnDate', returnDate);

      const resp = await fetch(`/api/vehicles?${params.toString()}`);
      const data = await resp.json();
      setVehicles(data.vehicles || []);
      setAvailabilityBlocks(data.availabilityBlocks || []);
    } catch {
      setVehicles([]);
    } finally {
      setLoadingFleet(false);
    }
  }, [selectedCity, selectedType, pickupDate, returnDate]);

  useEffect(() => {
    if (route === 'home') {
      fetchVehicles();
    }
  }, [route, fetchVehicles]);

  const handleScrollToSection = (sectionId: string) => {
    if (route !== 'home') {
      navigateTo('/');
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
      return;
    }
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
  };

  if (route === 'admin') {
    return (
      <ErrorBoundary>
        <AdminPanel
          logoUrl={logoUrl}
          onLogoUpdated={(url) => setLogoUrl(url)}
          onBackToSite={() => navigateTo('/')}
        />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#F3F4F6] text-[#101827]">
        <Header
          logoUrl={logoUrl}
          onNavigateHome={() => navigateTo('/')}
          onOpenStatusModal={() => {
            setStatusPrefill({ ref: '', mobile: '' });
            setStatusModalOpen(true);
          }}
          onScrollToSection={handleScrollToSection}
        />

        {route === 'privacy' ? (
          <div className="flex-1">
            <PrivacyPolicyPage onBackHome={() => navigateTo('/')} />
          </div>
        ) : (
          <main className="flex-1">
            <HeroSearch
              selectedCity={selectedCity}
              pickupDate={pickupDate}
              returnDate={returnDate}
              todayIst={todayIst}
              onCityChange={setSelectedCity}
              onPickupDateChange={(next) => {
                setPickupDate(next);
                if (returnDate < next) setReturnDate(next);
              }}
              onReturnDateChange={setReturnDate}
              onSearchSubmit={() => {
                setOnlyAvailable(true);
                handleScrollToSection('fleet');
              }}
            />

            <FleetSection
              vehicles={vehicles}
              loading={loadingFleet}
              selectedCity={selectedCity}
              selectedType={selectedType}
              pickupDate={pickupDate}
              returnDate={returnDate}
              onlyAvailable={onlyAvailable}
              onSelectType={setSelectedType}
              onToggleOnlyAvailable={setOnlyAvailable}
              onResetFilters={() => {
                setSelectedCity('All');
                setSelectedType('All');
                setOnlyAvailable(false);
              }}
              onBookVehicle={(v) => setBookingVehicle(v)}
            />

            <HowItWorksSection />
            <ListVehicleSection />
            <TermsSection />
          </main>
        )}

        <Footer
          logoUrl={logoUrl}
          onScrollToSection={handleScrollToSection}
          onOpenStatusModal={() => {
            setStatusPrefill({ ref: '', mobile: '' });
            setStatusModalOpen(true);
          }}
          onOpenPrivacy={() => navigateTo('/privacy')}
        />

        {bookingVehicle && (
          <BookingModal
            vehicle={bookingVehicle}
            initialPickupDate={pickupDate}
            initialReturnDate={returnDate}
            todayIst={todayIst}
            logoUrl={logoUrl}
            hasRazorpay={hasRazorpay}
            availabilityBlocks={availabilityBlocks}
            onClose={() => setBookingVehicle(null)}
            onBookingCreated={() => {
              fetchVehicles();
            }}
            onOpenStatusForRef={(ref, mobile) => {
              setStatusPrefill({ ref, mobile });
              setStatusModalOpen(true);
            }}
          />
        )}

        {statusModalOpen && (
          <BookingStatusModal
            logoUrl={logoUrl}
            initialRef={statusPrefill.ref}
            initialMobile={statusPrefill.mobile}
            onClose={() => setStatusModalOpen(false)}
          />
        )}
      </div>
    </ErrorBoundary>
  );
}
