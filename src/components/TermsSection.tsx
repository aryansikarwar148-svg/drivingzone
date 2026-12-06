import React from 'react';

const TERMS_ITEMS = [
  {
    title: 'Refundable Security Deposit',
    body: 'Every rental carries a transparent refundable security deposit (₹1,000–₹5,000 depending on vehicle category). After the vehicle is returned and inspected for fuel level, condition, and pending challans, the deposit is refunded to your UPI or bank account within 24–48 hours.',
  },
  {
    title: 'Eligibility & Original Documents',
    body: 'Drivers must hold a valid Indian Driving Licence for the booked vehicle class (LMV for cars, MCWG/MCWOG for two-wheelers) and carry their original driving licence plus one government photo ID (Aadhaar, PAN, or Passport) at pickup.',
  },
  {
    title: 'Helmet & Safety Rule',
    body: 'Helmets are mandatory for bikes and scooters with a strict maximum of two riders. Seat belts are mandatory for cars. Driving under the influence of alcohol or drugs, racing, overloading, or handing the vehicle to another person without written approval is strictly prohibited.',
  },
  {
    title: 'Pickup & Return (IST)',
    body: 'All pickup and return schedules follow India Standard Time (IST). Vehicles must be returned on time at the designated Gwalior, Indore, or Agra hub with the agreed fuel level and clean condition. Late returns attract hourly or additional daily charges.',
  },
  {
    title: 'Cancellation & Refunds',
    body: 'Cancellations made at least 24 hours before the IST pickup date receive a full refund of rental and deposit paid. Cancellations within 24 hours of pickup may incur up to a 25% rental fee; the security deposit is always refunded in full for cancelled trips.',
  },
];

export const TermsSection: React.FC = () => {
  return (
    <section id="terms" className="py-12 sm:py-16 bg-white border-t border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="max-w-2xl space-y-2">
          <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#101827] tracking-tight">
            Rental Terms &amp; Refund Policy
          </h2>
          <p className="text-sm sm:text-base text-slate-600">
            Clear rules designed to protect both our customers and our fleet across Gwalior, Indore, and Agra.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {TERMS_ITEMS.map((item) => (
            <div
              key={item.title}
              className="rounded-2xl bg-[#F3F4F6] border border-slate-200/80 p-5 sm:p-6 space-y-2.5"
            >
              <h3 className="font-display font-bold text-base text-[#101827]">{item.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{item.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
