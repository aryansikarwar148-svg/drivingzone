import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Download,
  FileCheck2,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import {
  BRAND_NAME,
  BRAND_TAGLINE,
  CITIES,
  RENTAL_AGREEMENT_CLAUSES,
} from '../constants.ts';
import type { AvailabilityBlock, Booking, City, Vehicle } from '../types.ts';
import { downloadAgreementPdf } from '../utils/agreementPdf.ts';
import {
  calculateRentalDays,
  datesOverlap,
  formatDisplayDate,
  formatInr,
} from '../utils/ist.ts';
import { SignaturePad } from './SignaturePad.tsx';

interface BookingModalProps {
  vehicle: Vehicle;
  initialPickupDate: string;
  initialReturnDate: string;
  todayIst: string;
  logoUrl: string;
  hasRazorpay: boolean;
  availabilityBlocks: AvailabilityBlock[];
  onClose: () => void;
  onBookingCreated: (booking: Booking) => void;
  onOpenStatusForRef: (bookingRef: string, mobile: string) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

async function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (window.Razorpay) return true;
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export const BookingModal: React.FC<BookingModalProps> = ({
  vehicle,
  initialPickupDate,
  initialReturnDate,
  todayIst,
  logoUrl,
  hasRazorpay,
  availabilityBlocks,
  onClose,
  onBookingCreated,
  onOpenStatusForRef,
}) => {
  const [customerName, setCustomerName] = useState('');
  const [customerMobile, setCustomerMobile] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [city, setCity] = useState<City>(vehicle.city);
  const [pickupDate, setPickupDate] = useState(initialPickupDate || todayIst);
  const [returnDate, setReturnDate] = useState(
    initialReturnDate && initialReturnDate >= (initialPickupDate || todayIst)
      ? initialReturnDate
      : initialPickupDate || todayIst,
  );
  const [drivingLicenceNumber, setDrivingLicenceNumber] = useState('');

  // Private KYC upload state
  const [kycLicenceFileId, setKycLicenceFileId] = useState<string | undefined>();
  const [kycLicenceName, setKycLicenceName] = useState<string>('');
  const [kycIdFileId, setKycIdFileId] = useState<string | undefined>();
  const [kycIdName, setKycIdName] = useState<string>('');
  const [uploadingSlot, setUploadingSlot] = useState<'licence' | 'id_proof' | null>(null);

  // Agreement & Signature state
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [signatureDataUrl, setSignatureDataUrl] = useState('');
  const [signatureResetSignal, setSignatureResetSignal] = useState(0);
  const [signatureResetNotice, setSignatureResetNotice] = useState<string | null>(null);

  // Payment & Submission state
  const [paymentMode, setPaymentMode] = useState<'online' | 'pickup'>('online');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completedBooking, setCompletedBooking] = useState<Booking | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const days = useMemo(
    () => calculateRentalDays(pickupDate, returnDate),
    [pickupDate, returnDate],
  );
  const rentalAmount = vehicle.dailyRate * Math.max(1, days);
  const depositAmount = vehicle.deposit;
  const totalAmount = rentalAmount + depositAmount;

  const isDateOverlap = useMemo(() => {
    if (!pickupDate || !returnDate || returnDate < pickupDate) return false;
    return availabilityBlocks.some(
      (b) =>
        b.vehicleId === vehicle.id &&
        datesOverlap(pickupDate, returnDate, b.pickupDate, b.returnDate),
    );
  }, [availabilityBlocks, vehicle.id, pickupDate, returnDate]);

  // Clear signature automatically whenever ANY booking detail changes
  const detailsKey = `${vehicle.id}|${customerName}|${customerMobile}|${customerEmail}|${city}|${pickupDate}|${returnDate}|${drivingLicenceNumber}`;
  const prevDetailsKeyRef = useRef(detailsKey);

  useEffect(() => {
    if (prevDetailsKeyRef.current !== detailsKey) {
      prevDetailsKeyRef.current = detailsKey;
      if (signatureDataUrl || acceptedTerms) {
        setSignatureDataUrl('');
        setAcceptedTerms(false);
        setSignatureResetSignal((n) => n + 1);
        setSignatureResetNotice(
          'Booking details changed — your previous signature was cleared. Please review the updated agreement and sign again.',
        );
      }
    }
  }, [detailsKey, signatureDataUrl, acceptedTerms]);

  const handleKycUpload = async (
    file: File | undefined,
    purpose: 'licence' | 'id_proof',
  ) => {
    if (!file) return;
    setError(null);
    setUploadingSlot(purpose);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('purpose', purpose);
      if (/^[6-9]\d{9}$/.test(customerMobile)) {
        formData.append('mobile', customerMobile);
      }
      const resp = await fetch('/api/uploads/kyc', {
        method: 'POST',
        body: formData,
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'Could not upload document.');
        return;
      }
      if (purpose === 'licence') {
        setKycLicenceFileId(data.fileId);
        setKycLicenceName(data.originalName);
      } else {
        setKycIdFileId(data.fileId);
        setKycIdName(data.originalName);
      }
    } catch {
      setError('Upload failed due to a network error.');
    } finally {
      setUploadingSlot(null);
    }
  };

  const finalizeBookingRequest = async (paymentPayload?: {
    paymentOrderId: string;
    razorpayPaymentId?: string;
    razorpaySignature?: string;
  }) => {
    const resp = await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        vehicleId: vehicle.id,
        customerName: customerName.trim(),
        customerMobile: customerMobile.trim(),
        customerEmail: customerEmail.trim(),
        city,
        pickupDate,
        returnDate,
        drivingLicenceNumber: drivingLicenceNumber.trim().toUpperCase(),
        kycLicenceFileId,
        kycIdFileId,
        acceptedTerms,
        signatureDataUrl,
        paymentMode,
        ...paymentPayload,
      }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error || 'Could not complete booking.');
    }
    const created: Booking = data.booking;
    setCompletedBooking(created);
    onBookingCreated(created);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (customerName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(customerMobile.trim())) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(customerEmail.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (pickupDate < todayIst || returnDate < pickupDate) {
      setError('Pickup date must be today or later (IST), and return date must be on or after pickup date.');
      return;
    }
    if (isDateOverlap) {
      setError('This vehicle is already booked for overlapping dates. Please choose different dates.');
      return;
    }
    if (drivingLicenceNumber.trim().length < 6) {
      setError('Please enter a valid driving licence number.');
      return;
    }
    if (!acceptedTerms) {
      setError('Please tick the agreement checkbox to accept the client responsibilities.');
      return;
    }
    if (!signatureDataUrl) {
      setError('Please sign inside the signature box using your finger or mouse.');
      return;
    }

    setSubmitting(true);
    try {
      if (paymentMode === 'pickup') {
        await finalizeBookingRequest();
        return;
      }

      // Online payment flow (Razorpay live or sandbox checkout)
      const orderResp = await fetch('/api/payments/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vehicleId: vehicle.id,
          pickupDate,
          returnDate,
        }),
      });
      const orderData = await orderResp.json();
      if (!orderResp.ok) {
        throw new Error(orderData.error || 'Could not initialize payment order.');
      }

      if (orderData.mode === 'razorpay' && orderData.keyId) {
        const loaded = await loadRazorpayCheckoutScript();
        if (!loaded || !window.Razorpay) {
          throw new Error('Could not load Razorpay checkout. Please try again or pay at pickup.');
        }

        await new Promise<void>((resolve, reject) => {
          const rzp = new window.Razorpay!({
            key: orderData.keyId,
            amount: orderData.amountPaise,
            currency: 'INR',
            name: BRAND_NAME,
            description: `${vehicle.name} (${pickupDate} to ${returnDate})`,
            order_id: orderData.orderId,
            prefill: {
              name: customerName.trim(),
              email: customerEmail.trim(),
              contact: customerMobile.trim(),
            },
            theme: { color: '#101827' },
            handler: async (response: {
              razorpay_payment_id: string;
              razorpay_order_id: string;
              razorpay_signature: string;
            }) => {
              try {
                await finalizeBookingRequest({
                  paymentOrderId: response.razorpay_order_id,
                  razorpayPaymentId: response.razorpay_payment_id,
                  razorpaySignature: response.razorpay_signature,
                });
                resolve();
              } catch (err) {
                reject(err);
              }
            },
            modal: {
              ondismiss: () => reject(new Error('Payment window was closed before completion.')),
            },
          });
          rzp.open();
        });
      } else {
        // Sandbox Indian Payment Gateway verification
        await finalizeBookingRequest({
          paymentOrderId: orderData.orderId,
          razorpayPaymentId: `pay_upi_${Date.now()}`,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!completedBooking) return;
    setDownloadingPdf(true);
    try {
      await downloadAgreementPdf(completedBooking.agreement, logoUrl);
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Book ${vehicle.name}`}
    >
      <div className="bg-[#F3F4F6] w-full sm:max-w-3xl rounded-t-3xl sm:rounded-2xl max-h-[94vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Modal Header */}
        <div className="bg-[#101827] text-white px-5 py-4 flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <p className="text-xs text-[#F5A623] font-medium">
              {vehicle.type} · {vehicle.city} · {vehicle.registrationNumber}
            </p>
            <h2 className="font-display font-bold text-lg sm:text-xl truncate">
              {completedBooking ? 'Booking Confirmed' : `Book ${vehicle.name}`}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="overflow-y-auto p-4 sm:p-6 space-y-6">
          {completedBooking ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-display font-bold text-xl text-[#101827]">
                    {completedBooking.status === 'Confirmed'
                      ? 'Ride Confirmed & Agreement Saved'
                      : 'Booking Enquiry Received & Agreement Saved'}
                  </h3>
                  <p className="text-sm text-slate-600">
                    WhatsApp/SMS alerts have been queued for your mobile (+91 {completedBooking.customerMobile}) and our {completedBooking.city} hub owner.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F3F4F6] rounded-xl p-4 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Booking Reference</p>
                  <p className="font-mono font-bold text-base text-[#101827]">
                    {completedBooking.bookingRef}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Signed Timestamp (IST)</p>
                  <p className="font-medium text-[#101827]">{completedBooking.agreement.signedAtIst}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Trip Dates (IST)</p>
                  <p className="font-medium text-[#101827]">
                    {formatDisplayDate(completedBooking.pickupDate)} → {formatDisplayDate(completedBooking.returnDate)} ({completedBooking.days}d)
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Payment &amp; Total</p>
                  <p className="font-bold text-[#101827] tabular-nums">
                    {formatInr(completedBooking.totalAmount)} · {completedBooking.paymentStatus}
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={downloadingPdf}
                  className="flex-1 min-h-[46px] px-5 py-3 rounded-xl bg-[#F5A623] hover:bg-[#e59819] text-[#101827] font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  {downloadingPdf ? 'Preparing PDF...' : 'Download Signed Agreement (PDF)'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenStatusForRef(
                      completedBooking.bookingRef,
                      completedBooking.customerMobile,
                    );
                  }}
                  className="flex-1 min-h-[46px] px-5 py-3 rounded-xl bg-[#101827] hover:bg-slate-800 text-white font-semibold text-sm transition-colors cursor-pointer"
                >
                  Track Booking Status
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              {error && (
                <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                  {error}
                </div>
              )}

              {/* Step 1: Customer & Trip Details */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <h3 className="font-display font-bold text-base text-[#101827]">
                  1. Customer &amp; Trip Details (IST)
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="bk-name" className="block text-xs font-semibold text-slate-700">
                      Full Name (as on Driving Licence)
                    </label>
                    <input
                      id="bk-name"
                      type="text"
                      required
                      maxLength={100}
                      placeholder="e.g. Aryan Verma"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-[#101827] focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="bk-mobile" className="block text-xs font-semibold text-slate-700">
                      10-Digit Mobile Number
                    </label>
                    <input
                      id="bk-mobile"
                      type="tel"
                      inputMode="numeric"
                      required
                      maxLength={10}
                      placeholder="98XXXXXXXX"
                      value={customerMobile}
                      onChange={(e) =>
                        setCustomerMobile(e.target.value.replace(/\D/g, '').slice(0, 10))
                      }
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-[#101827] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="bk-email" className="block text-xs font-semibold text-slate-700">
                      Email Address
                    </label>
                    <input
                      id="bk-email"
                      type="email"
                      required
                      maxLength={160}
                      placeholder="name@example.com"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-[#101827] focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="bk-city" className="block text-xs font-semibold text-slate-700">
                      City
                    </label>
                    <select
                      id="bk-city"
                      value={city}
                      onChange={(e) => setCity(e.target.value as City)}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-[#101827] focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                    >
                      {CITIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="bk-pickup" className="block text-xs font-semibold text-slate-700">
                      Pickup Date (IST)
                    </label>
                    <input
                      id="bk-pickup"
                      type="date"
                      required
                      min={todayIst}
                      value={pickupDate}
                      onChange={(e) => {
                        const next = e.target.value;
                        setPickupDate(next);
                        if (returnDate < next) setReturnDate(next);
                      }}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-[#101827] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="bk-return" className="block text-xs font-semibold text-slate-700">
                      Return Date (IST)
                    </label>
                    <input
                      id="bk-return"
                      type="date"
                      required
                      min={pickupDate || todayIst}
                      value={returnDate}
                      onChange={(e) => setReturnDate(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-[#101827] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                    />
                  </div>
                </div>

                {isDateOverlap && (
                  <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                    This vehicle is already booked on one or more of your selected dates. Choose different dates to prevent double booking.
                  </p>
                )}

                <div className="space-y-1.5">
                  <label htmlFor="bk-dl" className="block text-xs font-semibold text-slate-700">
                    Driving Licence Number
                  </label>
                  <input
                    id="bk-dl"
                    type="text"
                    required
                    maxLength={30}
                    placeholder="e.g. MP07 20210012345"
                    value={drivingLicenceNumber}
                    onChange={(e) => setDrivingLicenceNumber(e.target.value.toUpperCase())}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-mono uppercase text-[#101827] focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                  />
                </div>

                {/* Private Licence & ID Upload */}
                <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-[#F9FAFB] px-3.5 py-3 cursor-pointer hover:border-[#101827] transition-colors">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#101827] flex items-center gap-1.5">
                        <Upload className="w-3.5 h-3.5" />
                        Upload Driving Licence (Private)
                      </p>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">
                        {uploadingSlot === 'licence'
                          ? 'Uploading privately...'
                          : kycLicenceName || 'JPG, PNG, WebP or PDF (max 5 MB)'}
                      </p>
                    </div>
                    {kycLicenceFileId && (
                      <FileCheck2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      className="hidden"
                      onChange={(e) => handleKycUpload(e.target.files?.[0], 'licence')}
                    />
                  </label>

                  <label className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-[#F9FAFB] px-3.5 py-3 cursor-pointer hover:border-[#101827] transition-colors">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#101827] flex items-center gap-1.5">
                        <Upload className="w-3.5 h-3.5" />
                        Upload Govt ID Proof (Private)
                      </p>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">
                        {uploadingSlot === 'id_proof'
                          ? 'Uploading privately...'
                          : kycIdName || 'Aadhaar / PAN / Passport (max 5 MB)'}
                      </p>
                    </div>
                    {kycIdFileId && (
                      <FileCheck2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      className="hidden"
                      onChange={(e) => handleKycUpload(e.target.files?.[0], 'id_proof')}
                    />
                  </label>
                </div>

                {/* Fare Calculation Breakdown */}
                <div className="rounded-xl bg-[#F3F4F6] border border-slate-200 p-4 space-y-2 text-sm tabular-nums">
                  <div className="flex items-center justify-between text-slate-600">
                    <span>
                      Rental ({formatInr(vehicle.dailyRate)} × {Math.max(1, days)} day
                      {days > 1 ? 's' : ''})
                    </span>
                    <span className="font-semibold text-[#101827]">{formatInr(rentalAmount)}</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Refundable Security Deposit</span>
                    <span className="font-semibold text-[#101827]">{formatInr(depositAmount)}</span>
                  </div>
                  <div className="pt-2 border-t border-slate-300 flex items-center justify-between text-base font-bold text-[#101827]">
                    <span>Total Payable</span>
                    <span>{formatInr(totalAmount)}</span>
                  </div>
                </div>
              </div>

              {/* Step 2: Single Rental Agreement inside Booking Form */}
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="bg-[#101827] text-white px-5 py-4 flex items-center gap-3">
                  <span className="bg-white rounded-lg p-1 shrink-0">
                    <img
                      src={logoUrl}
                      alt={`${BRAND_NAME} logo`}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 object-contain"
                    />
                  </span>
                  <div>
                    <h3 className="font-display font-bold text-base text-white">
                      2. {BRAND_NAME} — Rental Agreement
                    </h3>
                    <p className="text-xs text-[#F5A623]">{BRAND_TAGLINE}</p>
                  </div>
                </div>

                <div className="p-5 space-y-5">
                  {/* Live Agreement Summary */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#F9FAFB] rounded-xl border border-slate-200 p-4">
                    <div>
                      <span className="text-slate-500">Customer:</span>{' '}
                      <span className="font-semibold text-[#101827]">
                        {customerName.trim() || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">Mobile / DL:</span>{' '}
                      <span className="font-mono font-medium text-[#101827]">
                        {customerMobile || '—'} · {drivingLicenceNumber || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">Vehicle:</span>{' '}
                      <span className="font-semibold text-[#101827]">
                        {vehicle.name} ({vehicle.registrationNumber})
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">Dates (IST):</span>{' '}
                      <span className="font-semibold text-[#101827]">
                        {formatDisplayDate(pickupDate)} to {formatDisplayDate(returnDate)} ({Math.max(1, days)}d)
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">Rent &amp; Deposit:</span>{' '}
                      <span className="font-semibold text-[#101827] tabular-nums">
                        {formatInr(rentalAmount)} rent + {formatInr(depositAmount)} refundable deposit
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">Total Agreement Value:</span>{' '}
                      <span className="font-bold text-[#101827] tabular-nums">
                        {formatInr(totalAmount)}
                      </span>
                    </div>
                  </div>

                  {/* Client Responsibilities */}
                  <div className="space-y-2.5">
                    <p className="text-sm font-bold text-[#101827]">Client Responsibilities</p>
                    <ol className="list-decimal pl-5 space-y-2 text-xs sm:text-sm text-slate-700 leading-relaxed">
                      {RENTAL_AGREEMENT_CLAUSES.map((clause, idx) => (
                        <li key={idx}>{clause}</li>
                      ))}
                    </ol>
                  </div>

                  {/* Checkbox Acceptance */}
                  <label className="flex items-start gap-3 rounded-xl bg-[#F3F4F6] border border-slate-200 p-3.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={acceptedTerms}
                      onChange={(e) => {
                        setAcceptedTerms(e.target.checked);
                        if (e.target.checked) setSignatureResetNotice(null);
                      }}
                      className="mt-0.5 w-5 h-5 rounded border-slate-400 accent-[#101827] shrink-0"
                    />
                    <span className="text-xs sm:text-sm text-[#101827] leading-snug">
                      I confirm that all booking details above are accurate and I accept all client responsibilities in this {BRAND_NAME} Agreement.
                    </span>
                  </label>

                  {/* Interactive Finger / Mouse Signature Canvas */}
                  <SignaturePad
                    value={signatureDataUrl}
                    onChange={(dataUrl) => {
                      setSignatureDataUrl(dataUrl);
                      if (dataUrl) setSignatureResetNotice(null);
                    }}
                    resetSignal={signatureResetSignal}
                    resetNotice={signatureResetNotice}
                  />
                </div>
              </div>

              {/* Step 3: Indian Payment Gateway Option */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <h3 className="font-display font-bold text-base text-[#101827]">
                  3. Payment Method
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setPaymentMode('online')}
                    className={`min-h-[56px] p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      paymentMode === 'online'
                        ? 'border-[#101827] bg-[#101827] text-white'
                        : 'border-slate-200 bg-white text-[#101827] hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-semibold text-sm">
                      <CreditCard className="w-4 h-4 text-[#F5A623]" />
                      Pay Online ({hasRazorpay ? 'Razorpay UPI / Card' : 'UPI / Card Checkout'})
                    </div>
                    <p
                      className={`text-xs mt-1 ${
                        paymentMode === 'online' ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      Instant confirmation · {formatInr(totalAmount)}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMode('pickup')}
                    className={`min-h-[56px] p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      paymentMode === 'pickup'
                        ? 'border-[#101827] bg-[#101827] text-white'
                        : 'border-slate-200 bg-white text-[#101827] hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-semibold text-sm">
                      <ShieldCheck className="w-4 h-4 text-[#F5A623]" />
                      Pay at City Hub Pickup
                    </div>
                    <p
                      className={`text-xs mt-1 ${
                        paymentMode === 'pickup' ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      Submit signed enquiry now · pay during handover
                    </p>
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={submitting || isDateOverlap}
                  className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-[#F5A623] hover:bg-[#e59819] disabled:opacity-50 text-[#101827] font-bold text-sm sm:text-base transition-colors cursor-pointer"
                >
                  {submitting
                    ? 'Processing Booking & Saving Signed Agreement...'
                    : paymentMode === 'online'
                      ? `Sign & Pay ${formatInr(totalAmount)}`
                      : `Sign & Confirm Booking Request (${formatInr(totalAmount)})`}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
