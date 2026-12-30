import React from 'react';
import { ArrowLeft, ShieldCheck, FileText, Phone, Mail } from 'lucide-react';

interface TermsViewProps {
  onBack: () => void;
}

const SECTIONS = [
  {
    title: '1. Marketplace Role & Eligibility',
    body: 'Ozara Express connects buyers and local sellers directly across supported communities. You must be at least 18 years old and provide accurate account details—including a valid, reachable phone number—before posting listings or messaging sellers.',
  },
  {
    title: '2. Listing Accuracy & Prohibited Items',
    body: 'Sellers are solely responsible for providing truthful titles, prices, clear photos, item condition (New or Used), and accurate product usage duration ("Time Used"). Counterfeit goods, stolen property, weapons, illegal substances, adult content, and misleading advertisements are strictly prohibited and removed immediately.',
  },
  {
    title: '3. Moderation & 2-Hour Review Policy',
    body: 'New listings submitted by standard accounts enter a moderation queue and publish automatically within 2 hours unless flagged or rejected by an administrator. Administrators reserve the right to approve, edit, suspend, or delete any listing or seller account that violates marketplace safety guidelines.',
  },
  {
    title: '4. Direct Transactions & Meetup Safety',
    body: 'Ozara Express does not hold escrow or process buyer-to-seller payments inside the app. Buyers should inspect items physically in safe, well-lit public locations before paying. Never send advance deposits or mobile money prior to verifying the item in person.',
  },
  {
    title: '5. Online Calls, Messaging & Visibility',
    body: 'By publishing an ad or contacting a seller, you agree that your display name, listing city, primary contact phone number, listing date, and recent online/last-seen status may appear on active product pages and direct chat threads to help genuine buyers reach you.',
  },
  {
    title: '6. Limitation of Liability',
    body: 'Ozara Express provides this venue on an "as-is" basis and is not a party to transactions agreed between independent buyers and sellers. Users assume responsibility for verifying item ownership, authenticity, and local legal compliance before completing any trade.',
  },
];

export const TermsView: React.FC<TermsViewProps> = ({ onBack }) => {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 animate-fade-in">
      <div className="mb-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:text-[#00B53F] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Marketplace</span>
        </button>
      </div>

      <article className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-sm">
        <div className="px-6 py-5 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-[#00B53F] flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-lg sm:text-xl font-bold text-zinc-950 dark:text-white">
                Terms & Conditions
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Ozara Express Marketplace Rules & Buyer-Seller Agreement
              </p>
            </div>
          </div>
          <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 shrink-0">
            Updated 2026
          </span>
        </div>

        <div className="p-6 space-y-6">
          <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/60 text-xs text-emerald-950 dark:text-emerald-200 leading-relaxed">
            <ShieldCheck className="w-5 h-5 text-[#00B53F] shrink-0 mt-0.5" />
            <p>
              By signing in, messaging sellers, starting online calls, or posting advertisements on Ozara Express, you acknowledge and agree to comply with the marketplace terms outlined below.
            </p>
          </div>

          <div className="space-y-5">
            {SECTIONS.map((sec) => (
              <section key={sec.title} className="space-y-1.5">
                <h2 className="font-display text-sm sm:text-base font-bold text-zinc-950 dark:text-white">
                  {sec.title}
                </h2>
                <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                  {sec.body}
                </p>
              </section>
            ))}
          </div>

          <div className="pt-5 border-t border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-500 dark:text-zinc-400">
            <div className="flex flex-wrap items-center gap-4">
              <a
                href="tel:+256747943247"
                className="inline-flex items-center gap-1.5 font-mono font-semibold text-zinc-800 dark:text-zinc-200 hover:text-[#00B53F]"
              >
                <Phone className="w-3.5 h-3.5 text-[#00B53F]" />
                <span>+256 747 943247</span>
              </a>
              <span className="inline-flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#00B53F]" />
                <span>support@ozaraexpress.co.ug</span>
              </span>
            </div>
            <button
              type="button"
              onClick={onBack}
              className="bg-[#00B53F] hover:bg-[#009b35] text-white px-4 py-2 rounded-xl font-semibold text-xs transition cursor-pointer"
            >
              I Understand
            </button>
          </div>
        </div>
      </article>
    </div>
  );
};
