import React, { useState } from 'react';
import { Check, Download, KeyRound, LogOut, Search, X } from 'lucide-react';
import { BOOKING_STAGES } from '../constants.ts';
import type { Booking } from '../types.ts';
import { downloadAgreementPdf } from '../utils/agreementPdf.ts';
import { formatDisplayDate, formatInr } from '../utils/ist.ts';

interface BookingStatusModalProps {
  logoUrl: string;
  initialRef?: string;
  initialMobile?: string;
  onClose: () => void;
}

export const BookingStatusModal: React.FC<BookingStatusModalProps> = ({
  logoUrl,
  initialRef = '',
  initialMobile = '',
  onClose,
}) => {
  const [bookingRefInput, setBookingRefInput] = useState(initialRef);
  const [mobile, setMobile] = useState(initialMobile);
  const [otpSent, setOtpSent] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);

  const [customerToken, setCustomerToken] = useState<string | null>(null);
  const [verifiedMobile, setVerifiedMobile] = useState<string | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [focusedBooking, setFocusedBooking] = useState<Booking | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^[6-9]\d{9}$/.test(mobile.trim())) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }

    setLoading(true);
    try {
      const resp = await fetch('/api/auth/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: mobile.trim() }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'Could not send OTP.');
        return;
      }
      setOtpSent(true);
      setPreviewOtp(data.previewOtp || null);
    } catch {
      setError('Network error while sending OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^\d{6}$/.test(otpInput.trim())) {
      setError('Enter the 6-digit OTP sent to your mobile.');
      return;
    }

    setLoading(true);
    try {
      const resp = await fetch('/api/auth/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mobile: mobile.trim(),
          otp: otpInput.trim(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'OTP verification failed.');
        return;
      }

      const token: string = data.token;
      const list: Booking[] = data.bookings || [];
      setCustomerToken(token);
      setVerifiedMobile(data.mobile);
      setBookings(list);

      if (bookingRefInput.trim()) {
        const matched = list.find(
          (b) => b.bookingRef.toUpperCase() === bookingRefInput.trim().toUpperCase(),
        );
        if (matched) {
          setFocusedBooking(matched);
        } else {
          setError(
            `No booking with reference "${bookingRefInput.trim().toUpperCase()}" was found under +91 ${data.mobile}.`,
          );
        }
      } else if (list.length > 0) {
        setFocusedBooking(list[0]);
      }
    } catch {
      setError('Network error while verifying OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleRefLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerToken || !bookingRefInput.trim()) return;
    setError(null);
    setLoading(true);
    try {
      const resp = await fetch(
        `/api/bookings/status?ref=${encodeURIComponent(bookingRefInput.trim().toUpperCase())}`,
        {
          headers: { Authorization: `Bearer ${customerToken}` },
        },
      );
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'Booking not found.');
        return;
      }
      setFocusedBooking(data.booking);
    } catch {
      setError('Could not fetch booking status.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPdf = async (booking: Booking) => {
    setDownloadingId(booking.id);
    try {
      await downloadAgreementPdf(booking.agreement, logoUrl);
    } finally {
      setDownloadingId(null);
    }
  };

  const handleLogout = () => {
    setCustomerToken(null);
    setVerifiedMobile(null);
    setBookings([]);
    setFocusedBooking(null);
    setOtpSent(false);
    setOtpInput('');
    setPreviewOtp(null);
    setError(null);
  };

  const renderStageStepper = (booking: Booking) => {
    if (booking.status === 'Cancelled') {
      return (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800 font-semibold">
          Booking Cancelled · Deposit Refund Status: {booking.refundStatus}
        </div>
      );
    }

    const activeIdx = BOOKING_STAGES.indexOf(booking.status);

    return (
      <div className="space-y-3">
        <p className="text-xs font-semibold text-slate-500">Live Booking Progress</p>
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
          {BOOKING_STAGES.map((stage, idx) => {
            const done = idx <= activeIdx;
            const current = idx === activeIdx;
            return (
              <div
                key={stage}
                className={`rounded-xl border p-3 text-xs transition-colors ${
                  current
                    ? 'bg-[#101827] border-[#101827] text-white'
                    : done
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-[#F9FAFB] border-slate-200 text-slate-500'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="font-mono text-[11px] opacity-75">0{idx + 1}</span>
                  {done && (
                    <Check
                      className={`w-3.5 h-3.5 ${
                        current ? 'text-[#F5A623]' : 'text-emerald-700'
                      }`}
                    />
                  )}
                </div>
                <p className="font-semibold leading-tight">{stage}</p>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Booking Status & Customer OTP Login"
    >
      <div className="bg-[#F3F4F6] w-full sm:max-w-2xl rounded-t-3xl sm:rounded-2xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="bg-[#101827] text-white px-5 py-4 flex items-center justify-between gap-4 shrink-0">
          <div>
            <p className="text-xs text-[#F5A623] font-medium">Customer Self-Service</p>
            <h2 className="font-display font-bold text-lg sm:text-xl">
              Check Booking Status &amp; My Rides
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking status dialog"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 sm:p-6 space-y-5">
          {error && (
            <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
              {error}
            </div>
          )}

          {!customerToken ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
              <div className="space-y-1">
                <h3 className="font-display font-bold text-base text-[#101827]">
                  Verify with Mobile OTP
                </h3>
                <p className="text-sm text-slate-600">
                  Enter your booking reference and the 10-digit mobile number used during booking. We will verify your mobile with a 6-digit OTP.
                </p>
              </div>

              <form onSubmit={otpSent ? handleVerifyOtp : handleSendOtp} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="st-ref" className="block text-xs font-semibold text-slate-700">
                    Booking Reference (optional to view all your bookings)
                  </label>
                  <input
                    id="st-ref"
                    type="text"
                    maxLength={32}
                    placeholder="e.g. DZ-GWL-123456"
                    value={bookingRefInput}
                    onChange={(e) => setBookingRefInput(e.target.value.toUpperCase())}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-mono uppercase text-[#101827] focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="st-mobile" className="block text-xs font-semibold text-slate-700">
                    10-Digit Mobile Number
                  </label>
                  <input
                    id="st-mobile"
                    type="tel"
                    inputMode="numeric"
                    required
                    disabled={otpSent}
                    maxLength={10}
                    placeholder="98XXXXXXXX"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 disabled:bg-slate-100 px-3.5 text-sm text-[#101827] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                  />
                </div>

                {otpSent && (
                  <div className="space-y-3 pt-1">
                    {previewOtp && (
                      <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
                        Preview OTP delivery (configure MSG91/WhatsApp secrets for live SMS):{' '}
                        <span className="font-mono font-bold text-sm">{previewOtp}</span>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label htmlFor="st-otp" className="block text-xs font-semibold text-slate-700">
                        Enter 6-Digit OTP
                      </label>
                      <input
                        id="st-otp"
                        type="text"
                        inputMode="numeric"
                        required
                        maxLength={6}
                        placeholder="000000"
                        value={otpInput}
                        onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 text-base font-mono tracking-[0.25em] text-[#101827] focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                      />
                    </div>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 min-h-[46px] px-5 py-3 rounded-xl bg-[#F5A623] hover:bg-[#e59819] disabled:opacity-60 text-[#101827] font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <KeyRound className="w-4 h-4" />
                    {loading
                      ? 'Please wait...'
                      : otpSent
                        ? 'Verify OTP & Check Status'
                        : 'Send 6-Digit OTP'}
                  </button>
                  {otpSent && (
                    <button
                      type="button"
                      onClick={() => {
                        setOtpSent(false);
                        setOtpInput('');
                        setPreviewOtp(null);
                      }}
                      className="min-h-[46px] px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-700 font-semibold text-sm hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      Change Number
                    </button>
                  )}
                </div>
              </form>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Verified Customer Bar */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="text-sm">
                  <span className="text-slate-500">Verified Mobile:</span>{' '}
                  <span className="font-mono font-bold text-[#101827]">+91 {verifiedMobile}</span>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#101827] px-3 py-2 rounded-lg border border-slate-200 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>

              {/* Search by Reference */}
              <form onSubmit={handleRefLookup} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Lookup booking ref (e.g. DZ-GWL-123456)"
                  value={bookingRefInput}
                  onChange={(e) => setBookingRefInput(e.target.value.toUpperCase())}
                  className="flex-1 min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-mono uppercase text-[#101827] focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="min-h-[44px] px-4 rounded-xl bg-[#101827] text-white font-semibold text-sm flex items-center gap-1.5 hover:bg-slate-800 cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                  Lookup
                </button>
              </form>

              {/* Active Booking Detail */}
              {focusedBooking ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                      <p className="font-mono text-xs font-semibold text-slate-500">
                        {focusedBooking.bookingRef} · {focusedBooking.city}
                      </p>
                      <h3 className="font-display font-bold text-lg text-[#101827]">
                        {focusedBooking.vehicleName}
                      </h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {formatDisplayDate(focusedBooking.pickupDate)} →{' '}
                        {formatDisplayDate(focusedBooking.returnDate)} ({focusedBooking.days} day
                        {focusedBooking.days > 1 ? 's' : ''}) · IST
                      </p>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="font-display font-bold text-lg text-[#101827]">
                        {formatInr(focusedBooking.totalAmount)}
                      </p>
                      <p className="text-xs text-slate-500">
                        Rent {formatInr(focusedBooking.rentalAmount)} · Deposit{' '}
                        {formatInr(focusedBooking.depositAmount)}
                      </p>
                    </div>
                  </div>

                  {renderStageStepper(focusedBooking)}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#F9FAFB] rounded-xl border border-slate-200 p-4 tabular-nums">
                    <div>
                      <span className="text-slate-500">Payment:</span>{' '}
                      <span className="font-semibold text-[#101827]">
                        {focusedBooking.paymentStatus} ({focusedBooking.paymentMethod})
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">Deposit Refund:</span>{' '}
                      <span className="font-semibold text-[#101827]">
                        {focusedBooking.refundStatus}
                        {focusedBooking.refundAmount > 0
                          ? ` (${formatInr(focusedBooking.refundAmount)})`
                          : ''}
                      </span>
                    </div>
                    {focusedBooking.deductionAmount > 0 && (
                      <div>
                        <span className="text-slate-500">Deductions:</span>{' '}
                        <span className="font-semibold text-red-700">
                          {formatInr(focusedBooking.deductionAmount)}
                        </span>
                      </div>
                    )}
                    {focusedBooking.refundReference && (
                      <div>
                        <span className="text-slate-500">Refund Ref / UTR:</span>{' '}
                        <span className="font-mono font-semibold text-[#101827]">
                          {focusedBooking.refundReference}
                        </span>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDownloadPdf(focusedBooking)}
                    disabled={downloadingId === focusedBooking.id}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F5A623] hover:bg-[#e59819] text-[#101827] font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    {downloadingId === focusedBooking.id
                      ? 'Preparing PDF...'
                      : 'Download Signed Rental Agreement (PDF)'}
                  </button>
                </div>
              ) : (
                <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-600">
                  No bookings found under +91 {verifiedMobile} yet. Book a vehicle from the fleet to track it here.
                </div>
              )}

              {/* Other Bookings Under This Mobile */}
              {bookings.length > 1 && (
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-slate-600">
                    All Bookings for +91 {verifiedMobile} ({bookings.length})
                  </p>
                  <div className="space-y-2">
                    {bookings.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setFocusedBooking(b)}
                        className={`w-full text-left rounded-xl border p-3.5 transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                          focusedBooking?.id === b.id
                            ? 'bg-[#101827] border-[#101827] text-white'
                            : 'bg-white border-slate-200 text-[#101827] hover:border-slate-300'
                        }`}
                      >
                        <div>
                          <p className="font-mono text-xs opacity-75">{b.bookingRef}</p>
                          <p className="font-semibold text-sm">{b.vehicleName}</p>
                        </div>
                        <div className="text-right text-xs">
                          <p className="font-semibold">{b.status}</p>
                          <p className="opacity-75">{formatDisplayDate(b.pickupDate)}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
