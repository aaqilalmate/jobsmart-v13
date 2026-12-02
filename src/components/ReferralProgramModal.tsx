import React from 'react';
import { X, Link2, ArrowRight, UserPlus } from 'lucide-react';

interface ReferralProgramModalProps {
  isOpen: boolean;
  onClose: () => void;
  onContinueToPortal: (mode?: 'login' | 'register') => void;
}

export const ReferralProgramModal: React.FC<ReferralProgramModalProps> = ({
  isOpen,
  onClose,
  onContinueToPortal,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
        {/* Top Header */}
        <div className="bg-slate-900 text-white p-6 sm:p-7 relative">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-950/80 border border-emerald-800 px-3 py-1 rounded-full mb-3">
            <Link2 className="w-3.5 h-3.5" />
            <span>Jobsmart.lk Partner Referrer CRM</span>
          </div>

          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
            Create Unique Referral Links & Track Employer Job Submissions
          </h2>
          <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
            Generate custom employer referral links, share them online, and monitor real-time clicks, conversions, and job approvals in your Referrer CRM.
          </p>
        </div>

        {/* Body */}
        <div className="p-6 sm:p-7 space-y-5">
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                1
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900">
                  Create Your Free Referrer Account
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Sign in or register a Referrer account on our dedicated Referrer CRM portal.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                2
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900">
                  Generate & Share Unique Employer Referral Links
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Create campaign links (e.g. <code>/post-job?ref=YOUR_CODE</code>) inside the <strong>Referrals &amp; Links</strong> tab and share them with employers.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-7 h-7 rounded-lg bg-purple-50 text-purple-700 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                3
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900">
                  Track Clicks, Conversions &amp; Admin Approvals
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Every employer click and submitted job is automatically attributed to your Referrer account with date-filtered analytics.
                </p>
              </div>
            </div>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-center gap-2.5">
            <button
              type="button"
              onClick={() => onContinueToPortal('login')}
              className="w-full sm:flex-1 inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-3 px-4 rounded-xl shadow-sm transition-colors cursor-pointer"
            >
              <span>Login to Referrer Portal</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onContinueToPortal('register')}
              className="w-full sm:flex-1 inline-flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs py-3 px-4 rounded-xl shadow-sm transition-colors cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>Create Referrer Account</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
