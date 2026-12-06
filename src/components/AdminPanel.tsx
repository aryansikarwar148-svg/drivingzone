import React, { useCallback, useEffect, useState } from 'react';
import {
  CloudUpload,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import {
  ALL_BOOKING_STATUSES,
  BRAND_NAME,
  CITIES,
} from '../constants.ts';
import {
  auth,
  signInAdminWithGoogle,
  syncVehicleToFirestore,
} from '../firebase.ts';
import type {
  Booking,
  BookingStage,
  City,
  EnquiryStatus,
  FuelType,
  GearType,
  NotificationLog,
  OwnerEnquiry,
  RefundStatus,
  Vehicle,
  VehicleType,
} from '../types.ts';
import { downloadAgreementPdf } from '../utils/agreementPdf.ts';
import { formatDisplayDate, formatInr } from '../utils/ist.ts';

interface AdminPanelProps {
  logoUrl: string;
  onLogoUpdated: (newUrl: string) => void;
  onBackToSite: () => void;
}

type AdminTab = 'bookings' | 'vehicles' | 'enquiries' | 'notifications';

export const AdminPanel: React.FC<AdminPanelProps> = ({
  logoUrl,
  onLogoUpdated,
  onBackToSite,
}) => {
  const [setupRequired, setSetupRequired] = useState<boolean | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('bookings');
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [enquiries, setEnquiries] = useState<OwnerEnquiry[]>([]);
  const [notifications, setNotifications] = useState<NotificationLog[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [actionBanner, setActionBanner] = useState<string | null>(null);

  // Selected booking modal (agreement & refund editor)
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [editStatus, setEditStatus] = useState<BookingStage>('Enquiry received');
  const [editPaymentStatus, setEditPaymentStatus] = useState<Booking['paymentStatus']>('Pay at Pickup');
  const [editDeduction, setEditDeduction] = useState<string>('0');
  const [editRefundStatus, setEditRefundStatus] = useState<RefundStatus>('Not Due');
  const [editRefundRef, setEditRefundRef] = useState('');
  const [editRefundNote, setEditRefundNote] = useState('');
  const [savingBooking, setSavingBooking] = useState(false);

  // Private KYC Document viewer state
  const [kycPreviewUrl, setKycPreviewUrl] = useState<string | null>(null);
  const [kycPreviewMime, setKycPreviewMime] = useState<string>('');
  const [kycPreviewTitle, setKycPreviewTitle] = useState<string>('');

  // Add Vehicle Form state
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<VehicleType>('Hatchback');
  const [newCity, setNewCity] = useState<City>('Gwalior');
  const [newSeats, setNewSeats] = useState('5');
  const [newFuel, setNewFuel] = useState<FuelType>('Petrol');
  const [newGear, setNewGear] = useState<GearType>('Manual');
  const [newRate, setNewRate] = useState('1500');
  const [newDeposit, setNewDeposit] = useState('3000');
  const [newReg, setNewReg] = useState('');
  const [creatingVehicle, setCreatingVehicle] = useState(false);

  // Firestore Cloud Sync state
  const [cloudSyncing, setCloudSyncing] = useState(false);

  useEffect(() => {
    fetch('/api/admin/status')
      .then((r) => r.json())
      .then((d) => setSetupRequired(Boolean(d.setupRequired)))
      .catch(() => setSetupRequired(false));
  }, []);

  const loadDashboard = useCallback(async (token: string) => {
    setLoadingData(true);
    try {
      const resp = await fetch('/api/admin/dashboard', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resp.status === 401 || resp.status === 403) {
        setAdminToken(null);
        return;
      }
      const data = await resp.json();
      setVehicles(data.vehicles || []);
      setBookings(data.bookings || []);
      setEnquiries(data.enquiries || []);
      setNotifications(data.notifications || []);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (adminToken) {
      loadDashboard(adminToken);
    }
  }, [adminToken, loadDashboard]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (setupRequired) {
      if (password.length < 8) {
        setAuthError('Choose a strong password of at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setAuthError('Passwords do not match.');
        return;
      }
    }

    setAuthLoading(true);
    try {
      const endpoint = setupRequired ? '/api/admin/setup' : '/api/admin/login';
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setAuthError(data.error || 'Authentication failed.');
        return;
      }
      setAdminToken(data.token);
      setSetupRequired(false);
      setPassword('');
      setConfirmPassword('');
    } catch {
      setAuthError('Network error during authentication.');
    } finally {
      setAuthLoading(false);
    }
  };

  const openBookingEditor = (booking: Booking) => {
    setSelectedBooking(booking);
    setEditStatus(booking.status);
    setEditPaymentStatus(booking.paymentStatus);
    setEditDeduction(String(booking.deductionAmount || 0));
    setEditRefundStatus(booking.refundStatus);
    setEditRefundRef(booking.refundReference || '');
    setEditRefundNote(booking.refundNote || '');
  };

  const handleSaveBookingUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBooking || !adminToken) return;
    setSavingBooking(true);
    setActionBanner(null);
    try {
      const resp = await fetch(`/api/admin/bookings/${encodeURIComponent(selectedBooking.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          status: editStatus,
          paymentStatus: editPaymentStatus,
          deductionAmount: Number(editDeduction) || 0,
          refundStatus: editRefundStatus,
          refundReference: editRefundRef,
          refundNote: editRefundNote,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setActionBanner(data.error || 'Could not update booking.');
        return;
      }
      setSelectedBooking(data.booking);
      await loadDashboard(adminToken);
      setActionBanner(
        `Updated ${data.booking.bookingRef} to "${data.booking.status}" and queued WhatsApp/SMS notifications.`,
      );
    } finally {
      setSavingBooking(false);
    }
  };

  const handleViewPrivateKyc = async (fileId: string, label: string) => {
    if (!adminToken) return;
    try {
      const resp = await fetch(`/api/admin/uploads/${encodeURIComponent(fileId)}`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!resp.ok) {
        setActionBanner('Could not open private KYC document.');
        return;
      }
      const blob = await resp.blob();
      if (kycPreviewUrl) URL.revokeObjectURL(kycPreviewUrl);
      setKycPreviewUrl(URL.createObjectURL(blob));
      setKycPreviewMime(blob.type);
      setKycPreviewTitle(label);
    } catch {
      setActionBanner('Failed to load private document.');
    }
  };

  const handleCreateVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setCreatingVehicle(true);
    setActionBanner(null);
    try {
      const resp = await fetch('/api/admin/vehicles', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          name: newName,
          type: newType,
          city: newCity,
          seats: Number(newSeats),
          fuel: newFuel,
          gear: newGear,
          dailyRate: Number(newRate),
          deposit: Number(newDeposit),
          registrationNumber: newReg.toUpperCase(),
          active: true,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setActionBanner(data.error || 'Could not add vehicle.');
        return;
      }
      setNewName('');
      setNewReg('');
      await loadDashboard(adminToken);
      setActionBanner(`Added ${data.vehicle.name} (${data.vehicle.city}) to fleet.`);
    } finally {
      setCreatingVehicle(false);
    }
  };

  const handleQuickVehiclePatch = async (
    vehicleId: string,
    patch: Partial<Pick<Vehicle, 'dailyRate' | 'deposit' | 'active'>>,
  ) => {
    if (!adminToken) return;
    const resp = await fetch(`/api/admin/vehicles/${encodeURIComponent(vehicleId)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(patch),
    });
    if (resp.ok) {
      await loadDashboard(adminToken);
      setActionBanner('Vehicle pricing/availability updated.');
    }
  };

  const handleDeleteVehicle = async (vehicleId: string) => {
    if (!adminToken) return;
    const resp = await fetch(`/api/admin/vehicles/${encodeURIComponent(vehicleId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (resp.ok) {
      await loadDashboard(adminToken);
      setActionBanner('Vehicle removed from fleet.');
    }
  };

  const handleUpdateEnquiryStatus = async (enquiryId: string, status: EnquiryStatus) => {
    if (!adminToken) return;
    const resp = await fetch(`/api/admin/enquiries/${encodeURIComponent(enquiryId)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status }),
    });
    if (resp.ok) {
      await loadDashboard(adminToken);
      setActionBanner(`Enquiry updated to ${status}.`);
    }
  };

  const handleLogoUpload = async (file: File | undefined) => {
    if (!file || !adminToken) return;
    const fd = new FormData();
    fd.append('logo', file);
    const resp = await fetch('/api/admin/logo', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: fd,
    });
    const data = await resp.json();
    if (!resp.ok) {
      setActionBanner(data.error || 'Could not update brand logo.');
      return;
    }
    onLogoUpdated(data.logoUrl);
    setActionBanner('Brand logo updated across header, footer, favicon, and PDF agreements.');
  };

  const handleSyncToFirestore = async () => {
    setCloudSyncing(true);
    setActionBanner(null);
    try {
      if (!auth.currentUser) {
        await signInAdminWithGoogle();
      }
      for (const v of vehicles) {
        await syncVehicleToFirestore(v);
      }
      setActionBanner(`Synced ${vehicles.length} fleet vehicles to Cloud Firestore.`);
    } catch (err) {
      setActionBanner(
        err instanceof Error
          ? `Cloud Firestore sync note: ${err.message}`
          : 'Could not sync to Cloud Firestore.',
      );
    } finally {
      setCloudSyncing(false);
    }
  };

  // --- Auth Gate ---
  if (!adminToken) {
    return (
      <div className="min-h-screen bg-[#101827] flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl max-w-md w-full p-6 sm:p-8 space-y-6 shadow-2xl">
          <div className="flex items-center gap-3">
            <span className="bg-[#F3F4F6] rounded-xl p-1.5 border border-slate-200">
              <img
                src={logoUrl}
                alt={`${BRAND_NAME} logo`}
                referrerPolicy="no-referrer"
                className="w-10 h-10 object-contain"
              />
            </span>
            <div>
              <h1 className="font-display font-bold text-xl text-[#101827]">
                {BRAND_NAME} Admin
              </h1>
              <p className="text-xs text-slate-500">
                {setupRequired
                  ? 'First-run password setup (one-time claim)'
                  : 'Authorized Fleet & Operations Console'}
              </p>
            </div>
          </div>

          {authError && (
            <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
              {authError}
            </div>
          )}

          {setupRequired === null ? (
            <p className="text-sm text-slate-500">Checking admin configuration...</p>
          ) : (
            <form onSubmit={handleAuthSubmit} className="space-y-4">
              {setupRequired && (
                <p className="text-xs text-slate-600 bg-amber-50 border border-amber-200 rounded-xl p-3">
                  No <code>ADMIN_PASSWORD</code> secret is configured yet. Create your first admin password now to lock the admin panel (or set <code>ADMIN_PASSWORD</code> in Secrets anytime).
                </p>
              )}

              <div className="space-y-1.5">
                <label htmlFor="adm-pwd" className="block text-xs font-semibold text-slate-700">
                  {setupRequired ? 'Create Admin Password (min 8 chars)' : 'Admin Password'}
                </label>
                <input
                  id="adm-pwd"
                  type="password"
                  required
                  autoComplete={setupRequired ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 text-sm text-[#101827] focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                />
              </div>

              {setupRequired && (
                <div className="space-y-1.5">
                  <label htmlFor="adm-pwd2" className="block text-xs font-semibold text-slate-700">
                    Confirm Admin Password
                  </label>
                  <input
                    id="adm-pwd2"
                    type="password"
                    required
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 text-sm text-[#101827] focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full min-h-[46px] rounded-xl bg-[#F5A623] hover:bg-[#e59819] disabled:opacity-60 text-[#101827] font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                {authLoading
                  ? 'Verifying...'
                  : setupRequired
                    ? 'Claim Admin Password & Open Panel'
                    : 'Sign In to Admin Panel'}
              </button>
            </form>
          )}

          <button
            type="button"
            onClick={onBackToSite}
            className="w-full text-center text-xs font-medium text-slate-500 hover:text-[#101827] cursor-pointer"
          >
            Return to Public Website
          </button>
        </div>
      </div>
    );
  }

  // --- Authenticated Admin Console ---
  const pendingRefundsCount = bookings.filter(
    (b) => b.refundStatus === 'Pending' || b.refundStatus === 'Initiated',
  ).length;
  const activeRentalsCount = bookings.filter(
    (b) => b.status === 'Confirmed' || b.status === 'Vehicle handed over',
  ).length;

  return (
    <div className="min-h-screen bg-[#F3F4F6] text-[#101827]">
      <header className="bg-[#101827] text-white sticky top-0 z-30 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="bg-white rounded-lg p-1">
              <img
                src={logoUrl}
                alt={`${BRAND_NAME} logo`}
                referrerPolicy="no-referrer"
                className="w-8 h-8 object-contain"
              />
            </span>
            <span className="font-display font-bold text-base whitespace-nowrap">
              DrivingZone Admin Console
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadDashboard(adminToken)}
              className="min-h-[40px] px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={onBackToSite}
              className="min-h-[40px] px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold cursor-pointer hidden sm:inline-flex items-center"
            >
              Public Site
            </button>
            <button
              type="button"
              onClick={() => setAdminToken(null)}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#F5A623] text-[#101827] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Lock
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs text-slate-500">Total Bookings</p>
            <p className="font-display font-extrabold text-2xl mt-1">{bookings.length}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs text-slate-500">Active / Confirmed</p>
            <p className="font-display font-extrabold text-2xl mt-1">{activeRentalsCount}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs text-slate-500">Deposit Refunds Due</p>
            <p className="font-display font-extrabold text-2xl mt-1">{pendingRefundsCount}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs text-slate-500">Owner Listing Enquiries</p>
            <p className="font-display font-extrabold text-2xl mt-1">{enquiries.length}</p>
          </div>
        </div>

        {actionBanner && (
          <div className="bg-white border border-[#F5A623] rounded-xl px-4 py-3 text-sm text-[#101827] flex items-center justify-between gap-3">
            <span>{actionBanner}</span>
            <button
              type="button"
              onClick={() => setActionBanner(null)}
              className="text-xs font-semibold text-slate-500 hover:text-[#101827] cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Section Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {(
            [
              { id: 'bookings', label: `Bookings & Refunds (${bookings.length})` },
              { id: 'vehicles', label: `Vehicles & Prices (${vehicles.length})` },
              { id: 'enquiries', label: `Owner Enquiries (${enquiries.length})` },
              { id: 'notifications', label: `WhatsApp / SMS & Logo (${notifications.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#101827] text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:text-[#101827]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB 1: BOOKINGS, AGREEMENTS & REFUNDS */}
        {activeTab === 'bookings' && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            {bookings.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No customer bookings recorded yet. Bookings made on the public website will appear here immediately with signed agreements and KYC documents.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F9FAFB] border-b border-slate-200 text-xs text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Booking Ref &amp; Dates</th>
                      <th className="px-4 py-3 font-semibold">Customer</th>
                      <th className="px-4 py-3 font-semibold">Vehicle</th>
                      <th className="px-4 py-3 font-semibold">Amount / Payment</th>
                      <th className="px-4 py-3 font-semibold">Stage &amp; Refund</th>
                      <th className="px-4 py-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {bookings.map((b) => (
                      <tr key={b.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3.5">
                          <p className="font-mono font-bold text-xs text-[#101827]">
                            {b.bookingRef}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {formatDisplayDate(b.pickupDate)} → {formatDisplayDate(b.returnDate)} ({b.days}d)
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-[#101827]">{b.customerName}</p>
                          <p className="text-xs text-slate-500 font-mono">
                            +91 {b.customerMobile} · {b.drivingLicenceNumber}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-[#101827]">{b.vehicleName}</p>
                          <p className="text-xs text-slate-500">
                            {b.city} · {b.registrationNumber}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-bold text-[#101827]">{formatInr(b.totalAmount)}</p>
                          <p className="text-xs text-slate-500">
                            {b.paymentStatus} · Dep {formatInr(b.depositAmount)}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-[#101827]">{b.status}</p>
                          <p className="text-xs text-slate-500">
                            Refund: {b.refundStatus}
                            {b.refundAmount > 0 ? ` (${formatInr(b.refundAmount)})` : ''}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => openBookingEditor(b)}
                            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#F5A623] hover:bg-[#e59819] text-[#101827] font-bold text-xs cursor-pointer"
                          >
                            Manage &amp; Agreement
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: VEHICLES & PRICES */}
        {activeTab === 'vehicles' && (
          <div className="space-y-6">
            <form
              onSubmit={handleCreateVehicle}
              className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display font-bold text-base text-[#101827]">
                  Add New Vehicle to Fleet
                </h2>
                <button
                  type="button"
                  onClick={handleSyncToFirestore}
                  disabled={cloudSyncing}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold text-[#101827] hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CloudUpload className="w-3.5 h-3.5" />
                  {cloudSyncing ? 'Syncing to Cloud...' : 'Sync Fleet to Cloud Firestore'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Vehicle Name (e.g. Swift ZXi)"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="min-h-[42px] rounded-xl border border-slate-300 px-3 text-sm"
                />
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as VehicleType)}
                  className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="Hatchback">Hatchback</option>
                  <option value="Sedan">Sedan</option>
                  <option value="SUV">SUV</option>
                  <option value="Bike">Bike</option>
                  <option value="Scooter">Scooter</option>
                </select>
                <select
                  value={newCity}
                  onChange={(e) => setNewCity(e.target.value as City)}
                  className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                >
                  {CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  placeholder="Reg No (MP07 AB 1234)"
                  value={newReg}
                  onChange={(e) => setNewReg(e.target.value.toUpperCase())}
                  className="min-h-[42px] rounded-xl border border-slate-300 px-3 text-sm font-mono uppercase"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    required
                    min={1}
                    max={12}
                    placeholder="Seats"
                    value={newSeats}
                    onChange={(e) => setNewSeats(e.target.value)}
                    className="min-h-[42px] rounded-xl border border-slate-300 px-3 text-sm tabular-nums"
                  />
                  <select
                    value={newFuel}
                    onChange={(e) => setNewFuel(e.target.value as FuelType)}
                    className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-2 text-sm"
                  >
                    <option value="Petrol">Petrol</option>
                    <option value="Diesel">Diesel</option>
                    <option value="CNG">CNG</option>
                    <option value="Electric">Electric</option>
                  </select>
                </div>
                <select
                  value={newGear}
                  onChange={(e) => setNewGear(e.target.value as GearType)}
                  className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="Manual">Manual</option>
                  <option value="Automatic">Automatic</option>
                </select>
                <input
                  type="number"
                  required
                  min={100}
                  max={50000}
                  placeholder="Daily Rate (₹)"
                  value={newRate}
                  onChange={(e) => setNewRate(e.target.value)}
                  className="min-h-[42px] rounded-xl border border-slate-300 px-3 text-sm tabular-nums"
                />
                <input
                  type="number"
                  required
                  min={0}
                  max={100000}
                  placeholder="Deposit (₹)"
                  value={newDeposit}
                  onChange={(e) => setNewDeposit(e.target.value)}
                  className="min-h-[42px] rounded-xl border border-slate-300 px-3 text-sm tabular-nums"
                />
                <button
                  type="submit"
                  disabled={creatingVehicle}
                  className="sm:col-span-2 min-h-[42px] rounded-xl bg-[#F5A623] hover:bg-[#e59819] text-[#101827] font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {creatingVehicle ? 'Adding...' : 'Add Vehicle'}
                </button>
              </div>
            </form>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F9FAFB] border-b border-slate-200 text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Vehicle</th>
                    <th className="px-4 py-3 font-semibold">City &amp; Specs</th>
                    <th className="px-4 py-3 font-semibold">Daily Rate (₹)</th>
                    <th className="px-4 py-3 font-semibold">Deposit (₹)</th>
                    <th className="px-4 py-3 font-semibold">Visibility</th>
                    <th className="px-4 py-3 font-semibold text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {vehicles.map((v) => (
                    <tr key={v.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#101827]">{v.name}</p>
                        <p className="text-xs font-mono text-slate-500">{v.registrationNumber}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {v.city} · {v.type} · {v.seats}S · {v.fuel} · {v.gear}
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          defaultValue={v.dailyRate}
                          min={100}
                          max={50000}
                          onBlur={(e) => {
                            const val = Number(e.target.value);
                            if (val >= 100 && val !== v.dailyRate) {
                              handleQuickVehiclePatch(v.id, { dailyRate: val });
                            }
                          }}
                          className="w-24 min-h-[36px] rounded-lg border border-slate-300 px-2.5 text-sm font-semibold"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          defaultValue={v.deposit}
                          min={0}
                          max={100000}
                          onBlur={(e) => {
                            const val = Number(e.target.value);
                            if (val >= 0 && val !== v.deposit) {
                              handleQuickVehiclePatch(v.id, { deposit: val });
                            }
                          }}
                          className="w-24 min-h-[36px] rounded-lg border border-slate-300 px-2.5 text-sm font-semibold"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => handleQuickVehiclePatch(v.id, { active: !v.active })}
                          className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                            v.active
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {v.active ? 'Active' : 'Paused'}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteVehicle(v.id)}
                          aria-label={`Delete ${v.name}`}
                          className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: OWNER ENQUIRIES */}
        {activeTab === 'enquiries' && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
            {enquiries.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No owner vehicle listing enquiries yet.
              </div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F9FAFB] border-b border-slate-200 text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Owner</th>
                    <th className="px-4 py-3 font-semibold">City &amp; Vehicle</th>
                    <th className="px-4 py-3 font-semibold">Registration</th>
                    <th className="px-4 py-3 font-semibold">Submitted (IST)</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {enquiries.map((enq) => (
                    <tr key={enq.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#101827]">{enq.ownerName}</p>
                        <p className="text-xs font-mono text-slate-500">+91 {enq.mobile}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#101827]">{enq.model}</p>
                        <p className="text-xs text-slate-500">{enq.city}</p>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{enq.registrationNumber}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">{enq.createdAtIst}</td>
                      <td className="px-4 py-3">
                        <select
                          value={enq.status}
                          onChange={(e) =>
                            handleUpdateEnquiryStatus(enq.id, e.target.value as EnquiryStatus)
                          }
                          className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold"
                        >
                          <option value="New">New</option>
                          <option value="Contacted">Contacted</option>
                          <option value="Approved">Approved</option>
                          <option value="Closed">Closed</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* TAB 4: WHATSAPP / SMS LOG & BRAND LOGO UPLOAD */}
        {activeTab === 'notifications' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="bg-[#F3F4F6] border border-slate-200 rounded-xl p-1.5">
                  <img
                    src={logoUrl}
                    alt={`${BRAND_NAME} logo`}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 object-contain"
                  />
                </span>
                <div>
                  <h3 className="font-display font-bold text-base text-[#101827]">
                    DrivingZone Brand Logo
                  </h3>
                  <p className="text-xs text-slate-500">
                    Used in the header, footer, browser favicon, and downloadable PDF rental agreements.
                  </p>
                </div>
              </div>
              <label className="min-h-[42px] px-4 py-2 rounded-xl bg-[#101827] hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer shrink-0">
                <CloudUpload className="w-4 h-4 text-[#F5A623]" />
                Upload Custom Logo
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => handleLogoUpload(e.target.files?.[0])}
                />
              </label>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100">
                <h3 className="font-display font-bold text-sm text-[#101827]">
                  WhatsApp &amp; SMS Dispatch Log
                </h3>
              </div>
              {notifications.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No notifications logged yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1 max-w-2xl">
                        <p className="font-semibold text-[#101827]">
                          {n.recipientRole} ({n.recipientMobile}) · {n.event} · {n.channel} ({n.deliveryMode})
                        </p>
                        <p className="text-slate-600 leading-relaxed">{n.message}</p>
                        <p className="text-slate-400">{n.createdAtIst}</p>
                      </div>
                      <a
                        href={n.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[38px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[#101827] font-semibold inline-flex items-center gap-1.5 shrink-0"
                      >
                        Send via WhatsApp
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Booking Status, Refund & Signed Agreement Drawer Modal */}
      {selectedBooking && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-[#F3F4F6] w-full sm:max-w-2xl rounded-t-3xl sm:rounded-2xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="bg-[#101827] text-white px-5 py-4 flex items-center justify-between">
              <div>
                <p className="font-mono text-xs text-[#F5A623]">{selectedBooking.bookingRef}</p>
                <h3 className="font-display font-bold text-lg">
                  {selectedBooking.customerName} · {selectedBooking.vehicleName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto p-5 space-y-5">
              {/* Status & Refund Form */}
              <form
                onSubmit={handleSaveBookingUpdate}
                className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
              >
                <h4 className="font-display font-bold text-sm text-[#101827]">
                  Update Booking Stage &amp; Deposit Refund
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600">Booking Stage</label>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as BookingStage)}
                      className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                    >
                      {ALL_BOOKING_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600">Payment Status</label>
                    <select
                      value={editPaymentStatus}
                      onChange={(e) =>
                        setEditPaymentStatus(e.target.value as Booking['paymentStatus'])
                      }
                      className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                    >
                      <option value="Pending">Pending</option>
                      <option value="Pay at Pickup">Pay at Pickup</option>
                      <option value="Paid">Paid</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600">
                      Deposit Deduction (₹, max {formatInr(selectedBooking.depositAmount)})
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={selectedBooking.depositAmount}
                      value={editDeduction}
                      onChange={(e) => setEditDeduction(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3 text-sm tabular-nums"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600">Refund Status</label>
                    <select
                      value={editRefundStatus}
                      onChange={(e) => setEditRefundStatus(e.target.value as RefundStatus)}
                      className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                    >
                      <option value="Not Due">Not Due</option>
                      <option value="Pending">Pending</option>
                      <option value="Initiated">Initiated</option>
                      <option value="Refunded">Refunded</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600">
                      Refund UTR / Reference
                    </label>
                    <input
                      type="text"
                      placeholder="UPI / IMPS UTR"
                      value={editRefundRef}
                      onChange={(e) => setEditRefundRef(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3 text-sm font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600">
                      Deduction / Refund Note
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Fuel difference or full refund"
                      value={editRefundNote}
                      onChange={(e) => setEditRefundNote(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3 text-sm"
                    />
                  </div>
                </div>

                <p className="text-xs text-slate-600 tabular-nums">
                  Net Deposit Refundable:{' '}
                  <span className="font-bold text-[#101827]">
                    {formatInr(
                      Math.max(0, selectedBooking.depositAmount - (Number(editDeduction) || 0)),
                    )}
                  </span>
                </p>

                <button
                  type="submit"
                  disabled={savingBooking}
                  className="w-full min-h-[44px] rounded-xl bg-[#F5A623] hover:bg-[#e59819] text-[#101827] font-bold text-sm cursor-pointer"
                >
                  {savingBooking ? 'Saving & Notifying...' : 'Save Status & Notify Customer/Owner'}
                </button>
              </form>

              {/* Private Licence & ID Uploads */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h4 className="font-display font-bold text-sm text-[#101827]">
                  Private KYC Documents (Admin Only)
                </h4>
                <div className="flex flex-wrap gap-3">
                  {selectedBooking.kycLicenceFileId ? (
                    <button
                      type="button"
                      onClick={() =>
                        handleViewPrivateKyc(
                          selectedBooking.kycLicenceFileId!,
                          `Driving Licence — ${selectedBooking.customerName}`,
                        )
                      }
                      className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                      View Driving Licence ({selectedBooking.kycLicenceName})
                    </button>
                  ) : (
                    <span className="text-xs text-slate-500">No driving licence file uploaded</span>
                  )}

                  {selectedBooking.kycIdFileId ? (
                    <button
                      type="button"
                      onClick={() =>
                        handleViewPrivateKyc(
                          selectedBooking.kycIdFileId!,
                          `Govt ID — ${selectedBooking.customerName}`,
                        )
                      }
                      className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 cursor-pointer"
                    >
                      <FileText className="w-4 h-4" />
                      View Govt ID ({selectedBooking.kycIdName})
                    </button>
                  ) : (
                    <span className="text-xs text-slate-500">No Govt ID file uploaded</span>
                  )}
                </div>
              </div>

              {/* Signed Agreement Preview & PDF */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h4 className="font-display font-bold text-sm text-[#101827]">
                      Signed Rental Agreement
                    </h4>
                    <p className="text-xs text-slate-500">
                      Signed on {selectedBooking.agreement.signedAtIst}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadAgreementPdf(selectedBooking.agreement, logoUrl)}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#101827] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[#F5A623]" />
                    Download PDF
                  </button>
                </div>

                <div className="rounded-xl border border-slate-200 bg-[#F9FAFB] p-3">
                  <p className="text-[11px] text-slate-500 mb-2">Captured Customer Signature:</p>
                  <img
                    src={selectedBooking.agreement.signatureDataUrl}
                    alt={`Signature of ${selectedBooking.customerName}`}
                    className="max-h-24 object-contain bg-white rounded-lg border border-slate-200 p-2"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Private KYC Document Preview Modal */}
      {kycPreviewUrl && (
        <div
          className="fixed inset-0 z-[60] bg-black/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl">
            <div className="bg-[#101827] text-white px-4 py-3 flex items-center justify-between">
              <span className="text-sm font-semibold">{kycPreviewTitle}</span>
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(kycPreviewUrl);
                  setKycPreviewUrl(null);
                }}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-[#F3F4F6] flex items-center justify-center max-h-[75vh] overflow-auto">
              {kycPreviewMime === 'application/pdf' ? (
                <iframe
                  src={kycPreviewUrl}
                  title={kycPreviewTitle}
                  className="w-full h-[65vh] rounded-lg bg-white"
                />
              ) : (
                <img
                  src={kycPreviewUrl}
                  alt={kycPreviewTitle}
                  className="max-h-[68vh] object-contain rounded-lg"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
