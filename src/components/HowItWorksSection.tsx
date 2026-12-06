import React from 'react';

const STEPS = [
  {
    number: '01',
    title: 'Find',
    description:
      'Choose Gwalior, Indore, or Agra, set your IST pickup and return dates, and filter across hatchbacks, sedans, SUVs, bikes, and scooters.',
  },
  {
    number: '02',
    title: 'Verify',
    description:
      'Enter your driving licence details, upload your licence and government ID privately, and sign the self-drive rental agreement online.',
  },
  {
    number: '03',
    title: 'Pay',
    description:
      'Complete online payment through UPI, card, or netbanking, or reserve your booking slot and settle rental plus refundable deposit at pickup.',
  },
  {
    number: '04',
    title: 'Pick up',
    description:
      'Show your original driving licence at our city hub, inspect the fuel level and vehicle condition together, and drive away.',
  },
];

export const HowItWorksSection: React.FC = () => {
  return (
    <section id="how-it-works" className="py-12 sm:py-16 bg-white border-y border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="max-w-2xl space-y-2">
          <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#101827] tracking-tight">
            How It Works
          </h2>
          <p className="text-sm sm:text-base text-slate-600">
            Four clear steps from search to handover with zero hidden paperwork.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {STEPS.map((step) => (
            <div
              key={step.number}
              className="rounded-2xl bg-[#F3F4F6] border border-slate-200/80 p-5 sm:p-6 space-y-3"
            >
              <div className="font-mono text-sm font-semibold text-[#101827]">
                {step.number}. {step.title}
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">{step.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
