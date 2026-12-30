import React, { useState } from 'react';
import { ArrowLeft, Flag, CheckCircle } from 'lucide-react';
import { Listing } from '../types';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { doc, setDoc } from 'firebase/firestore';

interface ReportViewProps {
  listing: Listing;
  onBack: () => void;
}

const REPORT_REASONS = [
  'Suspected Scam / Fraud',
  'Fake or Counterfeit Product',
  'Item Already Sold',
  'Wrong Price or Category',
  'Inappropriate or Prohibited Content',
];

export const ReportView: React.FC<ReportViewProps> = ({ listing, onBack }) => {
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const reportId = `rep_${Date.now()}`;
    try {
      await setDoc(doc(db, 'reports', reportId), {
        listingId: listing.id,
        listingTitle: listing.title.slice(0, 150),
        reason,
        details: details.trim().slice(0, 500),
        reporterId: auth.currentUser?.uid || 'anonymous',
        status: 'open',
        createdAt: Date.now(),
      });
      setSubmitted(true);
      setDetails('');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `reports/${reportId}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-6 animate-fade-in">
      <div className="mb-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-bold text-gray-700 dark:text-gray-200 hover:text-[#00B53F] transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Ad</span>
        </button>
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-2xl overflow-hidden shadow-sm border border-gray-200 dark:border-gray-800 p-6">
        <div className="flex items-center gap-2 mb-4">
          <Flag className="w-5 h-5 text-amber-500" />
          <h1 className="text-base font-bold text-gray-900 dark:text-white">Report Listing</h1>
        </div>

        {submitted ? (
          <div className="text-center py-6">
            <CheckCircle className="w-12 h-12 text-[#00B53F] mx-auto mb-3" />
            <h2 className="text-base font-bold text-gray-900 dark:text-white mb-1">
              Report Submitted
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-5">
              Thank you for helping keep Ozara Express safe for Uganda buyers and sellers.
            </p>
            <button
              type="button"
              onClick={onBack}
              className="bg-[#00B53F] hover:bg-[#009b35] text-white px-5 py-2.5 rounded-xl font-bold text-xs transition"
            >
              Return to Listing
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="bg-gray-50 dark:bg-gray-800 p-3 rounded-xl border border-gray-200 dark:border-gray-700 text-xs">
              <span className="text-gray-500 dark:text-gray-400 block">Reporting ad:</span>
              <span className="font-bold text-gray-900 dark:text-white line-clamp-1">
                {listing.title}
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase mb-1.5">
                Reason *
              </label>
              <div className="space-y-2">
                {REPORT_REASONS.map((r) => (
                  <label
                    key={r}
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer text-xs transition ${
                      reason === r
                        ? 'border-[#00B53F] bg-emerald-50/50 dark:bg-emerald-950/40 text-gray-900 dark:text-white font-semibold'
                        : 'border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
                    }`}
                  >
                    <input
                      type="radio"
                      name="reason"
                      value={r}
                      checked={reason === r}
                      onChange={() => setReason(r)}
                      className="accent-[#00B53F]"
                    />
                    <span>{r}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase mb-1">
                Additional Details (Optional)
              </label>
              <textarea
                rows={3}
                maxLength={500}
                placeholder="Share any helpful details for our safety team..."
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-gray-900 dark:bg-[#00B53F] hover:bg-black dark:hover:bg-[#009b35] text-white py-3 rounded-xl font-bold text-xs shadow-sm transition disabled:opacity-50"
            >
              {submitting ? 'Submitting Report...' : 'Submit Report'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
