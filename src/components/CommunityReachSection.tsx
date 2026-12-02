import React, { useState, useEffect, useRef } from 'react';
import { ArrowRight, ExternalLink, Sparkles, CheckCircle2, Users } from 'lucide-react';
import { CommunitySettings, CommunityCardConfig } from '../types';
import { apiClient, DEFAULT_COMMUNITY_SETTINGS } from '../lib/api';

interface CommunityReachSectionProps {
  onNavigate?: (path: string) => void;
  previewSettings?: CommunitySettings | null;
}

const WhatsAppBrandIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    aria-hidden="true"
  >
    <path d="M12.031 2C6.508 2 2.023 6.486 2.023 12.008c0 1.765.461 3.489 1.337 5.011L2 22l5.122-1.343a9.967 9.967 0 0 0 4.909 1.292h.004c5.522 0 10.007-4.485 10.007-10.008C22.042 6.486 17.554 2 12.031 2zm5.826 14.129c-.246.694-1.432 1.329-1.996 1.413-.513.077-1.183.109-1.911-.122-.442-.14-1.011-.328-1.741-.643-3.063-1.322-5.064-4.408-5.217-4.612-.152-.204-1.246-1.658-1.246-3.162 0-1.505.788-2.244 1.068-2.55.28-.306.611-.383.814-.383.204 0 .407.002.585.011.188.009.439-.071.687.525.254.612.865 2.116.941 2.269.076.153.127.331.025.535-.101.204-.152.331-.305.51-.153.178-.321.398-.458.535-.153.153-.312.319-.134.625.178.306.791 1.305 1.698 2.114 1.167 1.04 2.15 1.363 2.456 1.516.305.153.483.128.661-.076.178-.204.763-.892.967-1.198.203-.306.407-.255.687-.153.28.102 1.781.841 2.086.994.305.153.509.229.585.357.076.127.076.739-.17 1.433z" />
  </svg>
);

const FacebookBrandIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    aria-hidden="true"
  >
    <path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" />
  </svg>
);

export const CommunityReachSection: React.FC<CommunityReachSectionProps> = ({
  onNavigate,
  previewSettings = null,
}) => {
  const [dbSettings, setDbSettings] = useState<CommunitySettings>(DEFAULT_COMMUNITY_SETTINGS);
  const [hasEnteredView, setHasEnteredView] = useState(false);
  const [displayCount, setDisplayCount] = useState<number>(DEFAULT_COMMUNITY_SETTINGS.total_count);
  const sectionRef = useRef<HTMLElement | null>(null);
  const hasAnimatedRef = useRef(false);

  const settings = previewSettings || dbSettings;

  useEffect(() => {
    if (previewSettings) return;
    let active = true;
    apiClient
      .getCommunitySettings()
      .then((res) => {
        if (active && res) {
          setDbSettings(res);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [previewSettings]);

  // IntersectionObserver to trigger animation once when section enters viewport
  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!settings.animate_enabled || prefersReducedMotion) {
      setHasEnteredView(true);
      setDisplayCount(settings.total_count);
      return;
    }

    const node = sectionRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setHasEnteredView(true);
      setDisplayCount(settings.total_count);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry && entry.isIntersecting && !hasAnimatedRef.current) {
          hasAnimatedRef.current = true;
          setHasEnteredView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.18 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [settings.animate_enabled, settings.total_count]);

  // Smooth count-up from 0 to settings.total_count once visible
  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!settings.animate_enabled || prefersReducedMotion) {
      setDisplayCount(settings.total_count);
      return;
    }

    if (!hasEnteredView) {
      setDisplayCount(0);
      return;
    }

    const target = Number(settings.total_count) || 0;
    const duration = 1250;
    let startTime: number | null = null;
    let rafId: number;

    const step = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease-out cubic curve
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayCount(Math.round(eased * target));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        setDisplayCount(target);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [hasEnteredView, settings.total_count, settings.animate_enabled]);

  if (!settings.enabled && !previewSettings) {
    return null;
  }

  const visibleCards = (settings.cards || []).filter((c) => c.enabled);

  const ctaTargetUrl = (settings.cta_url || '/advertise').trim();
  const isExternalCta =
    ctaTargetUrl.startsWith('http://') || ctaTargetUrl.startsWith('https://');

  const getCardStyle = (card: CommunityCardConfig) => {
    const isFacebook =
      card.platform === 'facebook_page' ||
      card.id === 'facebook_page' ||
      card.title.toLowerCase().includes('facebook');

    if (isFacebook) {
      return {
        isFacebook: true,
        iconBg: 'bg-[#1877F2]/10 text-[#1877F2] border-[#1877F2]/20',
        btnClass:
          'bg-[#1877F2] hover:bg-[#166fe5] text-white shadow-xs border border-transparent',
        hoverBorder: 'hover:border-[#1877F2]/40',
        platformLabel: 'Official Facebook Page',
      };
    }

    const isChannel =
      card.platform === 'whatsapp_channel' ||
      card.id === 'whatsapp_channel' ||
      card.title.toLowerCase().includes('channel');

    return {
      isFacebook: false,
      iconBg: 'bg-[#25D366]/12 text-[#16a34a] border-[#25D366]/30',
      btnClass:
        'bg-[#25D366] hover:bg-[#1ebe5d] text-white shadow-xs border border-transparent',
      hoverBorder: 'hover:border-[#25D366]/50',
      platformLabel: isChannel ? 'Official WhatsApp Channel' : 'Official WhatsApp Community',
    };
  };

  return (
    <section
      ref={sectionRef}
      aria-label="Jobsmart Community Reach and Social Channels"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
    >
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        {/* Top Employer Value & Animated Counter Header */}
        <div className="p-6 sm:p-8 lg:p-10 bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950 text-white">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left 7 Cols: Headline, Supporting Copy & CTA */}
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-300 bg-blue-950/90 border border-blue-800/80 px-3 py-1 rounded-md">
                <Users className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                <span>Verified Recruitment Network Across All 25 Districts</span>
              </div>

              <h2
                className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white leading-tight"
                style={{ textWrap: 'balance' }}
              >
                {settings.headline}
              </h2>

              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl">
                {settings.description}
              </p>

              {/* Marketing Package Highlight (from Employer Ad Package) */}
              {settings.marketing_highlight && (
                <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-emerald-300 font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
                    <span>{settings.marketing_highlight}</span>
                  </span>
                </div>
              )}

              <div className="pt-2 flex flex-wrap items-center gap-3">
                {isExternalCta ? (
                  <a
                    href={ctaTargetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs sm:text-sm px-6 py-3 rounded-xl shadow-sm transition-colors whitespace-nowrap"
                  >
                    <span>{settings.cta_text}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (onNavigate) {
                        onNavigate(ctaTargetUrl);
                      } else {
                        window.location.href = ctaTargetUrl;
                      }
                    }}
                    className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs sm:text-sm px-6 py-3 rounded-xl shadow-sm transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>{settings.cta_text}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                )}

                <span className="text-xs text-slate-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Website Publish Free · Social Media Share Rs. 1,000/= · Featured Reach Rs. 2,400/=</span>
                </span>
              </div>
            </div>

            {/* Right 5 Cols: Prominent Animated Total Member Counter Box */}
            <div className="lg:col-span-5 flex lg:justify-end">
              <div className="w-full sm:max-w-sm bg-slate-800/70 border border-slate-700/80 rounded-2xl p-6 text-left lg:text-right space-y-2">
                <div className="text-xs font-semibold text-blue-300">
                  Total Active Community Audience
                </div>
                <div
                  className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white font-sans tabular-nums tracking-tight"
                  aria-live="polite"
                >
                  {displayCount.toLocaleString()}
                  <span className="text-blue-400">{settings.total_suffix}</span>
                </div>
                <div className="text-sm sm:text-base font-bold text-slate-200">
                  {settings.total_label}
                </div>
                <p className="text-[11px] text-slate-400 pt-1 border-t border-slate-700/70">
                  Following our official WhatsApp & Facebook job placement channels across Sri Lanka
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom 3 Compact Social Media Community Cards */}
        {visibleCards.length > 0 && (
          <div className="p-6 sm:p-8 bg-slate-50/70 border-t border-slate-200/80">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {visibleCards.map((card, index) => {
                const style = getCardStyle(card);
                const delayStyle =
                  settings.animate_enabled && hasEnteredView
                    ? {
                        transitionDelay: `${index * 90}ms`,
                      }
                    : undefined;

                return (
                  <div
                    key={card.id}
                    style={delayStyle}
                    className={`bg-white rounded-xl border border-slate-200/90 p-5 flex flex-col justify-between gap-4 transition-all duration-500 ${
                      style.hoverBorder
                    } ${
                      !settings.animate_enabled || hasEnteredView
                        ? 'opacity-100 translate-y-0'
                        : 'opacity-0 translate-y-3'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${style.iconBg}`}
                        >
                          {style.isFacebook ? (
                            <FacebookBrandIcon className="w-5 h-5" />
                          ) : (
                            <WhatsAppBrandIcon className="w-5 h-5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-slate-900 truncate">
                            {card.title}
                          </h3>
                          <p className="text-[11px] text-slate-500 truncate">
                            {style.platformLabel}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100">
                      <div className="text-base sm:text-lg font-extrabold text-slate-900 font-sans tracking-tight">
                        {card.audience_count}
                      </div>

                      <a
                        href={card.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-lg transition-colors shrink-0 whitespace-nowrap ${style.btnClass}`}
                      >
                        {style.isFacebook ? (
                          <FacebookBrandIcon className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <WhatsAppBrandIcon className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>{card.button_text}</span>
                        <ExternalLink className="w-3 h-3 shrink-0 opacity-90" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
