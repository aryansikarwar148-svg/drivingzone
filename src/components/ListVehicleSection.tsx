import React, { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { CITIES } from '../constants.ts';
import type { City } from '../types.ts';

export const ListVehicleSection: React.FC = () => {
  const [ownerName, setOwnerName] = useState('');
  const [mobile, setMobile] = useState('');
  const [city, setCity] = useState<City>('Gwalior');
  const [model, setModel] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (ownerName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(mobile.trim())) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (model.trim().length < 2) {
      setError('Please enter your vehicle make and model.');
      return;
    }
    if (registrationNumber.trim().length < 4) {
      setError('Please enter a valid vehicle registration number.');
      return;
    }

    setSubmitting(true);
    let resp: Response;
    try {
      resp = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          ownerName: ownerName.trim(),
          mobile: mobile.trim(),
          city,
          model: model.trim(),
          registrationNumber: registrationNumber.trim().toUpperCase(),
        }),
      });
    } catch {
      setSubmitting(false);
      setError('Network error while submitting your enquiry. Please check your internet connection and try again.');
      return;
    }

    try {
      let data: { error?: string; enquiry?: { id?: string } } | null = null;
      try {
        data = await resp.json();
      } catch {
        data = null;
      }

      if (!resp.ok || !data?.enquiry) {
        setError(
          data?.error ||
            (resp.status >= 500
              ? 'Our server is temporarily unavailable. Please try again in a few minutes.'
              : 'Could not submit your enquiry. Please check your details and try again.'),
        );
        return;
      }

      setSubmittedRef(data.enquiry.id || 'Submitted');
      setOwnerName('');
      setMobile('');
      setModel('');
      setRegistrationNumber('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="list-vehicle" className="py-12 sm:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-4">
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#101827] tracking-tight [text-wrap:balance]">
              List Your Vehicle With DrivingZone
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Own a well-maintained hatchback, sedan, SUV, bike, or scooter in Gwalior, Indore, or Agra? Partner with DrivingZone Self Rental to earn steady monthly income with verified renters, signed agreements, and refundable security deposits.
            </p>
            <div className="pt-2 space-y-2.5 text-sm text-slate-700">
              <p>· Verified driving licence &amp; government ID check on every trip</p>
              <p>· Signed digital rental agreement before every handover</p>
              <p>· Dedicated local fleet team in Gwalior, Indore, and Agra</p>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-7">
            {submittedRef ? (
              <div className="py-6 space-y-4 text-center">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-display font-bold text-xl text-[#101827]">
                    Vehicle Listing Enquiry Received
                  </h3>
                  <p className="text-sm text-slate-600 max-w-md mx-auto">
                    Thank you! Our local fleet onboarding manager will contact you on your mobile number shortly.
                  </p>
                  {submittedRef !== 'Submitted' && (
                    <p className="text-xs text-slate-500 pt-1">
                      Reference ID: <span className="font-mono text-slate-700">{submittedRef}</span>
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setSubmittedRef(null)}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#101827] text-white font-semibold text-sm hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Submit Another Vehicle
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <h3 className="font-display font-bold text-lg text-[#101827]">
                  Owner Enquiry Form
                </h3>

                {error && (
                  <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                    {error}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="enq-name" className="block text-xs font-semibold text-slate-700">
                      Owner Full Name
                    </label>
                    <input
                      id="enq-name"
                      type="text"
                      required
                      maxLength={100}
                      placeholder="e.g. Rajesh Sharma"
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-[#101827] focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="enq-mobile" className="block text-xs font-semibold text-slate-700">
                      10-Digit Mobile Number
                    </label>
                    <input
                      id="enq-mobile"
                      type="tel"
                      inputMode="numeric"
                      required
                      maxLength={10}
                      placeholder="98XXXXXXXX"
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-[#101827] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="enq-city" className="block text-xs font-semibold text-slate-700">
                      City
                    </label>
                    <select
                      id="enq-city"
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
                    <label htmlFor="enq-model" className="block text-xs font-semibold text-slate-700">
                      Vehicle Make &amp; Model
                    </label>
                    <input
                      id="enq-model"
                      type="text"
                      required
                      maxLength={100}
                      placeholder="e.g. Hyundai i20 / Royal Enfield"
                      value={model}
                      onChange={(e) => setModel(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-[#101827] focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="enq-reg" className="block text-xs font-semibold text-slate-700">
                    Registration Number
                  </label>
                  <input
                    id="enq-reg"
                    type="text"
                    required
                    maxLength={20}
                    placeholder="e.g. MP07 CA 1234 or UP80 AB 5678"
                    value={registrationNumber}
                    onChange={(e) => setRegistrationNumber(e.target.value.toUpperCase())}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-mono uppercase text-[#101827] focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto min-h-[46px] px-6 py-3 rounded-xl bg-[#F5A623] hover:bg-[#e59819] disabled:opacity-60 text-[#101827] font-bold text-sm transition-colors cursor-pointer"
                >
                  {submitting ? 'Submitting Enquiry...' : 'Submit Vehicle Enquiry'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
