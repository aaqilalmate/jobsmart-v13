import React, { useState, useRef } from 'react';
import { motion, LayoutGroup, useReducedMotion } from 'motion/react';
import { Reveal, Stagger, StaggerItem } from '../components/motion';
import { PageHero, Eyebrow, SweepButton } from '../components/PageKit';
import {
  CheckCircle2,
  Sparkles,
  ArrowRight,
  Globe,
  Megaphone,
  Crown,
  Search,
  MessageCircle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { CommunityReachSection } from '../components/CommunityReachSection';
import { EMPLOYER_PACKAGES, OFFICIAL_WHATSAPP_DISPLAY } from '../lib/api';

interface AdvertisePageProps {
  onNavigate: (path: string) => void;
}

export const AdvertisePage: React.FC<AdvertisePageProps> = ({ onNavigate }) => {
  const reduce = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(1);
  const touchStartXRef = useRef<number | null>(null);
  const touchEndXRef = useRef<number | null>(null);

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

  const ctaLabel = (id: string) =>
    id === 'free_web'
      ? 'Publish free on website'
      : id === 'social_1000'
      ? 'Select Rs. 1,000 social package'
      : 'Select Rs. 2,400 featured package';

  const renderPlan = (pkg: (typeof EMPLOYER_PACKAGES)[number], raised = false) => {
    const isFree = pkg.id === 'free_web';
    const isSocial = pkg.id === 'social_1000';
    const hot = isSocial;
    const Icon = isFree ? Globe : isSocial ? Megaphone : Crown;
    return (
      <div
        className={`relative h-full rounded-[22px] border-[1.5px] border-ink p-6 sm:p-7 flex flex-col gap-4 transition-transform duration-300 ${
          hot ? 'bg-ink text-white shadow-hard-orange' : 'bg-white text-ink hover:-translate-y-1 hover:shadow-hard'
        } ${raised && hot ? 'lg:-translate-y-4' : ''}`}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className={`text-[11px] font-bold uppercase tracking-[0.12em] px-2.5 py-1 rounded-full ${
              hot ? 'bg-coconut text-white' : isFree ? 'bg-emerald-50 text-leaf border border-emerald-200' : 'bg-coconut-soft text-blue-800'
            }`}
          >
            {pkg.badge}
          </span>
          <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${hot ? 'bg-white/10 text-coconut' : 'bg-coconut-soft text-coconut'}`}>
            <Icon className="w-5 h-5" />
          </span>
        </div>

        <div>
          <h3 className={`text-lg font-bold ${hot ? 'text-white' : 'text-ink'}`}>{pkg.name}</h3>
          <div className="mt-2 flex items-baseline gap-2 flex-wrap">
            <span className="font-display font-extrabold text-4xl sm:text-5xl tracking-tight tabular-nums">{pkg.priceDisplay}</span>
            <span className={`text-xs font-semibold ${hot ? 'text-slate-300' : 'text-slate-500'}`}>
              {isFree ? 'Zero publishing fee' : 'One-time flat package'}
            </span>
          </div>
        </div>

        <p className={`text-sm leading-relaxed ${hot ? 'text-slate-300' : 'text-slate-600'}`}>{pkg.description}</p>

        {pkg.includesFreePoster && (
          <div
            className={`p-3 rounded-2xl flex items-center gap-2.5 ${
              hot ? 'bg-white/10 border border-white/15' : 'bg-emerald-50 border border-emerald-200'
            }`}
          >
            <Sparkles className={`w-4 h-4 shrink-0 ${hot ? 'text-coconut' : 'text-leaf'}`} />
            <span className={`text-xs font-bold ${hot ? 'text-white' : 'text-emerald-900'}`}>
              +1 Free Custom Poster Design (Worth Rs. 500)
            </span>
          </div>
        )}

        <ul className={`space-y-2.5 text-sm pt-4 border-t ${hot ? 'border-white/15 text-slate-200' : 'border-slate-100 text-slate-700'}`}>
          {pkg.features.map((feat, i) => (
            <li key={i} className="flex items-start gap-2.5">
              <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${hot ? 'text-coconut' : isFree ? 'text-leaf' : 'text-coconut'}`} />
              <span>{feat}</span>
            </li>
          ))}
        </ul>

        <button
          type="button"
          onClick={() => onNavigate(`/advertise/apply?package=${pkg.id}`)}
          className={`mt-auto group relative overflow-hidden w-full inline-flex items-center justify-center gap-2 rounded-full py-3.5 px-5 font-bold text-sm border-[1.5px] transition-colors cursor-pointer ${
            hot ? 'bg-coconut border-coconut text-white hover:text-ink' : 'border-ink text-ink hover:text-white'
          }`}
        >
          <span
            className={`absolute inset-0 ${hot ? 'bg-white' : 'bg-ink'} translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out`}
          />
          <span className="relative">{ctaLabel(pkg.id)}</span>
          <ArrowRight className="relative w-4 h-4 shrink-0 transition-transform group-hover:translate-x-1" />
        </button>
      </div>
    );
  };

  return (
    <div className="pb-24">
      <PageHero
        eyebrow="For employers"
        title="Hiring? Pick how"
        accent="far it goes."
        intro={
          <>
            Start with a <strong className="text-ink">free website listing</strong>, share to{' '}
            <strong className="text-ink">23,000+ active job seekers</strong> on WhatsApp and Facebook for{' '}
            <strong className="text-ink">Rs. 1,000</strong>, or go <strong className="text-ink">featured + targeted for Rs. 2,400</strong>.
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-3">
          <SweepButton onClick={() => onNavigate('/advertise/apply?package=social_1000')} tone="coconut">
            <Megaphone className="w-4 h-4" />
            Share to 23,000+ (Rs. 1,000)
          </SweepButton>
          <button
            onClick={() => onNavigate('/advertise/apply?package=free_web')}
            className="group inline-flex items-center gap-2 bg-white border-[1.5px] border-ink text-ink font-bold text-sm px-5 py-3 rounded-full hover:shadow-hard hover:-translate-y-0.5 transition-all cursor-pointer"
          >
            <Globe className="w-4 h-4 text-leaf" />
            Publish free vacancy
          </button>
          <button
            onClick={() => onNavigate('/track')}
            className="inline-flex items-center gap-2 text-sm font-bold text-ink border-b-2 border-coconut py-1 cursor-pointer"
          >
            <Search className="w-4 h-4" />
            Track submitted jobs
          </button>
        </div>
      </PageHero>

      {/* PACKAGES */}
      <section className="bg-coconut-soft">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-10">
          <Reveal className="text-center max-w-2xl mx-auto">
            <Eyebrow>Packages</Eyebrow>
            <h2 className="mt-3 text-3xl sm:text-5xl font-bold text-ink">
              Choose your <span className="text-coconut">reach.</span>
            </h2>
            <p className="text-slate-600 mt-3 text-sm sm:text-base">
              <span className="lg:hidden">Tap a package or swipe to compare.</span>
              <span className="hidden lg:inline">Every package starts with a live listing on Jobsmart.lk.</span>
            </p>
          </Reveal>

          {/* MOBILE / TABLET: package switcher + swipe stage */}
          <div className="lg:hidden space-y-4 select-none">
            <LayoutGroup id="adv-pk">
              <div className="grid grid-cols-3 gap-1 p-1 rounded-full bg-white border-[1.5px] border-ink">
                {EMPLOYER_PACKAGES.map((pkg, idx) => {
                  const isSelected = activeIndex === idx;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => goToIndex(idx)}
                      className={`relative py-2 rounded-full text-center cursor-pointer transition-colors ${
                        isSelected ? 'text-white' : 'text-ink'
                      }`}
                    >
                      {isSelected && (
                        <motion.span
                          layoutId="pk-pill"
                          className="absolute inset-0 rounded-full bg-ink"
                          transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                        />
                      )}
                      <span className="relative block text-[11px] font-bold leading-tight">
                        {pkg.id === 'free_web' ? 'Web only' : pkg.id === 'social_1000' ? 'Social' : 'Featured'}
                      </span>
                      <span className={`relative block text-xs font-display font-extrabold ${isSelected ? 'text-coconut' : ''}`}>
                        {pkg.priceDisplay}
                      </span>
                    </button>
                  );
                })}
              </div>
            </LayoutGroup>

            <div
              className="relative overflow-hidden -mx-1 px-1 py-2"
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
            >
              <div
                className="flex transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ transform: `translateX(-${activeIndex * 100}%)` }}
              >
                {EMPLOYER_PACKAGES.map((pkg, idx) => (
                  <div
                    key={pkg.id}
                    className={`w-full shrink-0 px-1 pr-2 transition-opacity duration-500 ${activeIndex === idx ? 'opacity-100' : 'opacity-40'}`}
                    aria-hidden={activeIndex !== idx}
                  >
                    {renderPlan(pkg)}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between px-2">
              <button
                type="button"
                onClick={() => goToIndex(activeIndex - 1)}
                disabled={activeIndex === 0}
                className="inline-flex items-center gap-1 text-xs font-bold text-ink disabled:opacity-30 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Prev</span>
              </button>
              <div className="flex items-center gap-1.5">
                {EMPLOYER_PACKAGES.map((pkg, idx) => (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => goToIndex(idx)}
                    aria-label={`Package ${idx + 1}`}
                    className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                      activeIndex === idx ? 'w-6 bg-coconut' : 'w-2 bg-slate-300'
                    }`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => goToIndex(activeIndex + 1)}
                disabled={activeIndex === EMPLOYER_PACKAGES.length - 1}
                className="inline-flex items-center gap-1 text-xs font-bold text-ink disabled:opacity-30 cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* DESKTOP: three cards, popular one raised in ink */}
          <Stagger className="hidden lg:grid lg:grid-cols-3 gap-6 items-stretch pt-4">
            {EMPLOYER_PACKAGES.map((pkg) => (
              <StaggerItem key={pkg.id} className="h-full">
                {renderPlan(pkg, true)}
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      {/* HOW PAID BOOST WORKS */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <Reveal>
              <Eyebrow>How it works</Eyebrow>
              <h2 className="mt-3 text-3xl sm:text-4xl font-bold text-ink">
                Paid boost, <span className="text-coconut">simply.</span>
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
                When you choose the <strong className="text-ink">Rs. 1,000 Social Media Share</strong> or{' '}
                <strong className="text-ink">Rs. 2,400 Featured Target Reach</strong> package (or upgrade after submitting a free website vacancy), you will receive an official Job Reference Number immediately.
              </p>
            </Reveal>

            <Stagger className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                {
                  n: '01',
                  t: 'Submit your vacancy form',
                  b: <>Pick your package, upload your poster (or request our free custom poster design), and submit to Admin.</>,
                },
                {
                  n: '02',
                  t: 'Request bank details on WhatsApp',
                  b: (
                    <>
                      Click the <strong className="text-ink">Request Bank Details</strong> button to message{' '}
                      <strong className="text-ink">{OFFICIAL_WHATSAPP_DISPLAY}</strong> with your pre-filled Job Reference and Package name.
                    </>
                  ),
                },
              ].map((s) => (
                <StaggerItem key={s.n}>
                  <div className="h-full rounded-[22px] border-[1.5px] border-slate-200 bg-white p-5 hover:border-ink hover:shadow-hard hover:-translate-y-1 transition-all duration-300">
                    <div className="font-display text-2xl font-extrabold text-coconut">{s.n}</div>
                    <div className="mt-2 font-bold text-ink">{s.t}</div>
                    <p className="mt-1 text-sm text-slate-600 leading-relaxed">{s.b}</p>
                  </div>
                </StaggerItem>
              ))}
            </Stagger>

            <Reveal className="flex flex-wrap items-center gap-3">
              <SweepButton onClick={() => onNavigate('/advertise/apply?package=social_1000')}>
                Start vacancy submission
              </SweepButton>
              <a
                href="https://wa.me/94720312630?text=Hello%20Jobsmart.lk%20Team,%20I%20would%20like%20to%20inquire%20about%20advertising%20packages%20and%20bank%20payment%20details."
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-center gap-2 bg-leaf text-white font-bold text-sm px-5 py-3 rounded-full border-[1.5px] border-ink hover:shadow-hard hover:-translate-y-0.5 transition-all"
              >
                <MessageCircle className="w-4 h-4 transition-transform group-hover:-rotate-12" />
                <span>WhatsApp: {OFFICIAL_WHATSAPP_DISPLAY}</span>
              </a>
            </Reveal>
          </div>

          <Reveal delay={0.1} className="lg:col-span-5 flex justify-center">
            <motion.div
              className="relative max-w-xs w-full"
              whileHover={reduce ? undefined : { rotate: -1.5, y: -6 }}
              transition={{ type: 'spring', stiffness: 220, damping: 20 }}
            >
              <div aria-hidden="true" className="absolute inset-0 translate-x-3 translate-y-3 rounded-[22px] bg-coconut" />
              <div className="relative rounded-[22px] overflow-hidden border-[1.5px] border-ink bg-white">
                <img
                  src="/assets/media/ab24e034-e4b3-46bc-a94f-d779914c1a8b_7467cf00.jpg"
                  alt="Example Custom Job Poster Design Included with Rs. 1,000 & Rs. 2,400 Packages"
                  referrerPolicy="no-referrer"
                  className="w-full h-auto object-cover"
                />
                <div className="p-3 bg-ink text-white text-center">
                  <div className="text-xs font-bold">Custom recruitment poster sample</div>
                  <div className="text-[11px] text-slate-400">Included free with Rs. 1,000 & Rs. 2,400 packages</div>
                </div>
              </div>
            </motion.div>
          </Reveal>
        </div>
      </section>

      {/* Animated 23,000+ Community Reach */}
      <CommunityReachSection onNavigate={onNavigate} />
    </div>
  );
};
