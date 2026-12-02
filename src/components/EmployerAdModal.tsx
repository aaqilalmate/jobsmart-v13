import React, { useState, useRef } from 'react';
import {
  X,
  CheckCircle2,
  MessageCircle,
  ArrowRight,
  Sparkles,
  ShieldCheck,
  Globe,
  Megaphone,
  Crown,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { EMPLOYER_PACKAGES, OFFICIAL_WHATSAPP_DISPLAY } from '../lib/api';

interface EmployerAdModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (path: string) => void;
}

export const EmployerAdModal: React.FC<EmployerAdModalProps> = ({
  isOpen,
  onClose,
  onNavigate,
}) => {
  // Default to index 1 (Rs. 1,000 Most Popular Social Package)
  const [activeIndex, setActiveIndex] = useState(1);
  const touchStartXRef = useRef<number | null>(null);
  const touchEndXRef = useRef<number | null>(null);

  if (!isOpen) return null;

  const handleSelectPackage = (pkgId: string) => {
    onClose();
    onNavigate(`/advertise/apply?package=${pkgId}`);
  };

  const goToIndex = (index: number) => {
    const clamped = Math.max(0, Math.min(EMPLOYER_PACKAGES.length - 1, index));
    setActiveIndex(clamped);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchEndXRef.current = null;
    touchStartXRef.current = e.targetTouches[0].clientX;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndXRef.current = e.targetTouches[0].clientX;
  };

  const handleTouchEnd = () => {
    if (touchStartXRef.current === null || touchEndXRef.current === null) return;
    const distance = touchStartXRef.current - touchEndXRef.current;
    const minSwipeDistance = 40;
    if (distance > minSwipeDistance && activeIndex < EMPLOYER_PACKAGES.length - 1) {
      goToIndex(activeIndex + 1);
    } else if (distance < -minSwipeDistance && activeIndex > 0) {
      goToIndex(activeIndex - 1);
    }
    touchStartXRef.current = null;
    touchEndXRef.current = null;
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4 lg:p-6 animate-in fade-in duration-200 overflow-hidden"
      onClick={onClose}
    >
      <div
        className="relative bg-slate-900 border border-slate-700/90 rounded-2xl sm:rounded-3xl max-w-5xl w-full flex flex-col text-white shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Compact Top Header */}
        <div className="px-4 py-3 sm:px-7 sm:py-5 border-b border-slate-800/90 flex items-start justify-between gap-2 shrink-0 bg-slate-900">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[10px] sm:text-xs font-bold text-emerald-400 bg-emerald-950/90 border border-emerald-700/60 px-2.5 py-0.5 rounded-md">
              <Sparkles className="w-3 h-3 shrink-0" />
              <span>Employer Job Publishing · 23,000+ Job Seekers</span>
            </div>
            <h2 className="text-base sm:text-2xl font-extrabold text-white tracking-tight leading-tight">
              Publish Your Vacancy Free or Boost to{' '}
              <span className="text-yellow-400">23,000+ Job Seekers</span>
            </h2>
            <p className="hidden sm:block text-xs text-slate-300 leading-relaxed">
              Website job publishing is <strong>100% FREE</strong>. Need faster hiring? Share across our WhatsApp Community, WhatsApp Channel & Facebook Page for{' '}
              <strong className="text-white">Rs. 1,000/=</strong> (with Free Custom Poster), or choose{' '}
              <strong className="text-amber-300">Featured + Targeted Reach for Rs. 2,400/=</strong>.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 sm:p-2 text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        {/* MOBILE / TABLET VIEW: All 3 Compact Package Bars Visible at Once + Zero-Scrollbar Swipe Carousel */}
        <div className="lg:hidden px-3.5 py-3 space-y-2.5 select-none">
          {/* 3-Up Compact Package Overview Bars (All 3 visible simultaneously on 1 screen) */}
          <div className="grid grid-cols-3 gap-1.5">
            {EMPLOYER_PACKAGES.map((pkg, idx) => {
              const isSelected = activeIndex === idx;
              const isFree = pkg.id === 'free_web';
              const isSocial = pkg.id === 'social_1000';
              const isFeatured = pkg.id === 'featured_2400';

              return (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => goToIndex(idx)}
                  className={`relative text-left p-2 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? isSocial
                        ? 'bg-blue-950/90 border-blue-400 ring-1 ring-blue-400/50 shadow-md'
                        : isFeatured
                        ? 'bg-slate-800 border-amber-400 ring-1 ring-amber-400/50 shadow-md'
                        : 'bg-emerald-950/60 border-emerald-400 ring-1 ring-emerald-400/50 shadow-md'
                      : 'bg-slate-800/50 border-slate-700/70 opacity-75 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-0.5">
                    <span
                      className={`text-[9px] font-extrabold uppercase tracking-tight px-1.5 py-0.2 rounded ${
                        isFree
                          ? 'bg-emerald-900/80 text-emerald-300'
                          : isSocial
                          ? 'bg-blue-600 text-white'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {isFree ? 'Free' : isSocial ? 'Popular' : 'VIP Pro'}
                    </span>
                    {isFree && <Globe className="w-3 h-3 text-emerald-400 shrink-0" />}
                    {isSocial && <Megaphone className="w-3 h-3 text-blue-400 shrink-0" />}
                    {isFeatured && <Crown className="w-3 h-3 text-amber-400 shrink-0" />}
                  </div>

                  <div className="text-[11px] font-bold text-white truncate">
                    {isFree ? 'Web Only' : isSocial ? 'Social Share' : 'Featured + Ads'}
                  </div>

                  <div
                    className={`text-xs font-extrabold font-sans tracking-tight mt-0.5 ${
                      isFree
                        ? 'text-emerald-400'
                        : isSocial
                        ? 'text-yellow-400'
                        : 'text-amber-300'
                    }`}
                  >
                    {pkg.priceDisplay}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Zero-Scrollbar Touch-Swipe Animated Package Stage */}
          <div
            className="relative overflow-hidden rounded-2xl"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            <div
              className="flex transition-transform duration-300 ease-out"
              style={{ transform: `translateX(-${activeIndex * 100}%)` }}
            >
              {EMPLOYER_PACKAGES.map((pkg) => {
                const isFree = pkg.id === 'free_web';
                const isSocial = pkg.id === 'social_1000';
                const isFeatured = pkg.id === 'featured_2400';

                return (
                  <div key={pkg.id} className="w-full shrink-0 px-0.5">
                    <div
                      className={`rounded-2xl p-4 border flex flex-col justify-between ${
                        isSocial
                          ? 'bg-blue-950/80 border-blue-500 shadow-lg'
                          : isFeatured
                          ? 'bg-slate-800/95 border-amber-500/80 shadow-lg'
                          : 'bg-slate-800/75 border-slate-700'
                      }`}
                    >
                      <div className="space-y-2.5">
                        {/* Compact Header Row inside Slide */}
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-700/70">
                          <div>
                            <span
                              className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded mb-1 ${
                                isFree
                                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-700/60'
                                  : isSocial
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-amber-400/20 text-amber-300 border border-amber-400/40'
                              }`}
                            >
                              {pkg.badge}
                            </span>
                            <h3 className="text-sm font-extrabold text-white leading-tight">
                              {pkg.shortLabel}
                            </h3>
                          </div>

                          <div className="text-right shrink-0">
                            <div
                              className={`text-2xl font-extrabold font-sans tracking-tight ${
                                isFree
                                  ? 'text-emerald-400'
                                  : isSocial
                                  ? 'text-yellow-400'
                                  : 'text-amber-300'
                              }`}
                            >
                              {pkg.priceDisplay}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {isFree ? '100% Free' : 'One-time fee'}
                            </div>
                          </div>
                        </div>

                        {/* Compact Feature List */}
                        <ul className="space-y-1.5 text-[11px] text-slate-200">
                          {pkg.features.map((f, i) => (
                            <li key={i} className="flex items-start gap-2 leading-snug">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                              <span>{f}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSelectPackage(pkg.id)}
                        className={`mt-3.5 w-full inline-flex items-center justify-center gap-1.5 font-bold text-xs px-4 py-2.5 rounded-xl transition-colors cursor-pointer ${
                          isSocial
                            ? 'bg-yellow-400 hover:bg-yellow-500 text-slate-950'
                            : isFeatured
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                            : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        }`}
                      >
                        <span>
                          {isFree
                            ? 'Publish Free on Website'
                            : isSocial
                            ? 'Publish & Share (Rs. 1,000)'
                            : 'Publish Featured (Rs. 2,400)'}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Interactive Swipe Controls & Dots Indicator */}
          <div className="flex items-center justify-between px-1 pt-0.5">
            <button
              type="button"
              onClick={() => goToIndex(activeIndex - 1)}
              disabled={activeIndex === 0}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-300 disabled:opacity-30 hover:text-white cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>

            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-400 font-medium">
                Swipe left / right ({activeIndex + 1}/3)
              </span>
              <div className="flex items-center gap-1">
                {EMPLOYER_PACKAGES.map((pkg, idx) => (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => goToIndex(idx)}
                    aria-label={`View package ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      activeIndex === idx ? 'w-5 bg-yellow-400' : 'w-1.5 bg-slate-700'
                    }`}
                  />
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => goToIndex(activeIndex + 1)}
              disabled={activeIndex === EMPLOYER_PACKAGES.length - 1}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-300 disabled:opacity-30 hover:text-white cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* DESKTOP VIEW: All 3 Full Cards Side-by-Side (No Scrollbars) */}
        <div className="hidden lg:grid lg:grid-cols-3 gap-4 px-7 py-5 items-stretch">
          {EMPLOYER_PACKAGES.map((pkg) => {
            const isFree = pkg.id === 'free_web';
            const isSocial = pkg.id === 'social_1000';
            const isFeatured = pkg.id === 'featured_2400';

            return (
              <div
                key={pkg.id}
                className={`rounded-2xl p-5 flex flex-col justify-between border transition-all ${
                  isSocial
                    ? 'bg-blue-950/75 border-blue-500 shadow-lg'
                    : isFeatured
                    ? 'bg-slate-800/95 border-amber-500/70 shadow-lg'
                    : 'bg-slate-800/60 border-slate-700'
                }`}
              >
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded ${
                        isFree
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-700/60'
                          : isSocial
                          ? 'bg-blue-600 text-white'
                          : 'bg-amber-400/20 text-amber-300 border border-amber-400/40'
                      }`}
                    >
                      {pkg.badge}
                    </span>
                    {isFree && <Globe className="w-4 h-4 text-emerald-400" />}
                    {isSocial && <Megaphone className="w-4 h-4 text-blue-400" />}
                    {isFeatured && <Crown className="w-4 h-4 text-amber-400" />}
                  </div>

                  <div>
                    <div className="text-sm font-bold text-white">{pkg.shortLabel}</div>
                    <div
                      className={`text-2xl sm:text-3xl font-extrabold font-sans tracking-tight mt-1 ${
                        isFree
                          ? 'text-emerald-400'
                          : isSocial
                          ? 'text-yellow-400'
                          : 'text-amber-300'
                      }`}
                    >
                      {pkg.priceDisplay}
                    </div>
                  </div>

                  <ul className="space-y-2 text-xs text-slate-200 pt-2.5 border-t border-slate-700/70">
                    {pkg.features.map((f, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => handleSelectPackage(pkg.id)}
                  className={`mt-5 w-full inline-flex items-center justify-center gap-1.5 font-bold text-xs px-4 py-3 rounded-xl transition-colors cursor-pointer ${
                    isSocial
                      ? 'bg-yellow-400 hover:bg-yellow-500 text-slate-950'
                      : isFeatured
                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  }`}
                >
                  <span>
                    {isFree
                      ? 'Publish Free on Website'
                      : isSocial
                      ? 'Publish & Share (Rs. 1,000)'
                      : 'Publish Featured (Rs. 2,400)'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Compact Bottom Footer */}
        <div className="px-4 py-2.5 sm:px-7 sm:py-3.5 border-t border-slate-800 bg-slate-950/90 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] sm:text-xs text-slate-400 shrink-0">
          <span className="hidden sm:flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0" />
            <span>
              Fast admin review · Request bank transfer details via WhatsApp ({OFFICIAL_WHATSAPP_DISPLAY})
            </span>
          </span>

          <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate('/track');
              }}
              className="font-semibold text-blue-300 hover:text-white underline cursor-pointer"
            >
              Track My Submitted Jobs
            </button>
            <span className="hidden sm:inline">·</span>
            <a
              href="https://wa.me/94720312630?text=Hello%20Jobsmart.lk,%20I%20would%20like%20to%20advertise%20a%20job%20vacancy."
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-emerald-400 hover:text-emerald-300 font-semibold"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp: {OFFICIAL_WHATSAPP_DISPLAY}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
