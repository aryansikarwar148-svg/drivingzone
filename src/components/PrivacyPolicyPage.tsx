import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { BRAND_NAME } from '../constants.ts';

interface PrivacyPolicyPageProps {
  onBackHome: () => void;
}

export const PrivacyPolicyPage: React.FC<PrivacyPolicyPageProps> = ({ onBackHome }) => {
  return (
    <main className="py-10 sm:py-14">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#101827] hover:text-[#d48b13] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to DrivingZone Home
        </button>

        <article className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 space-y-6">
          <div className="space-y-2 border-b border-slate-100 pb-6">
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#101827]">
              Privacy Policy
            </h1>
            <p className="text-sm text-slate-500">
              {BRAND_NAME} · Operating in Gwalior, Indore &amp; Agra, India
            </p>
          </div>

          <section className="space-y-2">
            <h2 className="font-display font-bold text-lg text-[#101827]">
              1. Information We Collect
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              When you book a self-drive vehicle or list your vehicle with {BRAND_NAME}, we collect your full name, 10-digit Indian mobile number, email address, city, driving licence number, vehicle booking dates (IST), digital signature on the rental agreement, and copies of your driving licence and government photo ID for identity and legal verification.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display font-bold text-lg text-[#101827]">
              2. Private Storage of Driving Licence &amp; ID Uploads
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Uploaded driving licences and government ID proofs are stored privately in restricted server storage outside public web directories. These documents are never publicly accessible via direct URLs and can only be viewed by authorized {BRAND_NAME} administrators during booking verification, handover, or statutory compliance checks.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display font-bold text-lg text-[#101827]">
              3. Mobile OTP &amp; Booking Notifications
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Your 10-digit mobile number is used to deliver one-time passwords (OTP) for secure booking status checks and to send booking confirmations, handover alerts, and refundable deposit updates via WhatsApp or SMS. We do not sell or rent your mobile number to third-party telemarketers.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display font-bold text-lg text-[#101827]">
              4. Online Payments &amp; Refunds
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Online payments are processed securely via Indian payment gateway infrastructure (Razorpay) with server-side signature verification. {BRAND_NAME} never stores your raw debit/credit card number, CVV, or UPI PIN.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display font-bold text-lg text-[#101827]">
              5. Retention &amp; Your Rights
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Signed rental agreements and booking records are retained only as long as required for security deposit settlement, traffic challan reconciliation, and Indian regulatory obligations. You may request access to, correction of, or deletion of your personal data (subject to statutory retention) by contacting our city hub support desk.
            </p>
          </section>
        </article>
      </div>
    </main>
  );
};
