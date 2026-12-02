import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence, useScroll, useMotionValueEvent, useReducedMotion } from 'motion/react';
import { Reveal, Stagger, StaggerItem, MaskLines } from '../components/motion';
import {
  MapPin,
  Building2,
  Share2,
  CheckCircle,
  ExternalLink,
  MessageSquare,
  Mail,
  ArrowLeft,
  Sparkles,
  AlertCircle,
  BadgeCheck,
  RefreshCw,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  Briefcase,
  Laptop,
  TrendingUp,
  CalendarDays,
  Hourglass,
  ShieldCheck,
} from 'lucide-react';
import { BreathingGlow, Eyebrow, SweepButton } from '../components/PageKit';
import { Job } from '../types';
import { apiClient, isJobDeadlineExpired } from '../lib/api';
import { safeJsonLdStringify } from '../lib/sanitizeHtml';

interface JobDetailPageProps {
  slug: string;
  onBack: () => void;
  onSelectJob: (slug: string) => void;
  onNavigate: (path: string) => void;
}

export const JobDetailPage: React.FC<JobDetailPageProps> = ({ slug, onBack, onSelectJob, onNavigate }) => {
  const [posterOpen, setPosterOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  const [job, setJob] = useState<Job | null>(null);
  const [relatedJobs, setRelatedJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const loadJob = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.getJobBySlug(slug);
      if (res && res.job) {
        setJob(res.job);
        setRelatedJobs(res.relatedJobs || []);
        apiClient.recordJobView(res.job);
      } else {
        setJob(null);
        setError('Job not found');
      }
    } catch {
      setError('Failed to load job details. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJob();
  }, [slug]);

  // Manage page SEO metadata, canonical URL, robots tag, and gated JobPosting JSON-LD
  useEffect(() => {
    const scriptId = 'jobposting-schema-jsonld';
    const existingScript = document.getElementById(scriptId);

    const upsertMeta = (attrName: 'name' | 'property', attrValue: string, content: string) => {
      let el = document.querySelector(`meta[${attrName}="${attrValue}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attrName, attrValue);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    const canonicalUrl = job
      ? `https://jobsmart.lk/jobs/${job.slug}`
      : `https://jobsmart.lk/jobs/${encodeURIComponent(slug)}`;

    let canonicalLink = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.setAttribute('href', canonicalUrl);

    if (!job) {
      if (existingScript) existingScript.remove();
      if (!loading) {
        document.title = 'Vacancy Unavailable | Jobsmart.lk';
        upsertMeta('name', 'robots', 'noindex, nofollow');
      }
      return;
    }

    const isExpired = isJobDeadlineExpired(job.deadline);
    const isIndexable = job.status === 'published' && !isExpired;
    const pageTitle = `${job.title} at ${job.company_name} (${job.location_name || 'Sri Lanka'}) | Jobsmart.lk`;
    const metaDescription = (
      job.description ||
      `${job.title} vacancy at ${job.company_name} in ${job.location_name || 'Sri Lanka'}. Apply on Jobsmart.lk.`
    )
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 158);

    document.title = pageTitle;
    upsertMeta('name', 'description', metaDescription);
    upsertMeta('name', 'robots', isIndexable ? 'index, follow' : 'noindex, nofollow');
    upsertMeta('property', 'og:title', pageTitle);
    upsertMeta('property', 'og:description', metaDescription);
    upsertMeta('property', 'og:url', canonicalUrl);

    if (!isIndexable) {
      if (existingScript) existingScript.remove();
      return;
    }

    let script = existingScript as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }

    const schemaData = {
      '@context': 'https://schema.org',
      '@type': 'JobPosting',
      title: job.title,
      description: `${job.description}\n\nKey Responsibilities:\n${job.responsibilities}\n\nRequirements:\n${job.requirements}`,
      datePosted: job.published_at || job.created_at,
      validThrough: job.deadline ? `${job.deadline}T23:59:59Z` : undefined,
      employmentType:
        job.employment_type === 'Full-Time'
          ? 'FULL_TIME'
          : job.employment_type === 'Part-Time'
          ? 'PART_TIME'
          : 'OTHER',
      hiringOrganization: {
        '@type': 'Organization',
        name: job.company_name,
        sameAs: job.career_url || undefined,
      },
      jobLocation: {
        '@type': 'Place',
        address: {
          '@type': 'PostalAddress',
          addressLocality: job.location_name || 'Colombo',
          addressRegion: job.location_province || 'Western Province',
          addressCountry: 'LK',
        },
      },
      baseSalary:
        job.salary_visible && job.salary_min
          ? {
              '@type': 'MonetaryAmount',
              currency: 'LKR',
              value: {
                '@type': 'QuantitativeValue',
                minValue: job.salary_min,
                maxValue: job.salary_max || job.salary_min,
                unitText: 'MONTH',
              },
            }
          : undefined,
    };

    script.textContent = safeJsonLdStringify(schemaData);

    return () => {
      const el = document.getElementById(scriptId);
      if (el) el.remove();
    };
  }, [job, loading, slug]);

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: `${job?.title} at ${job?.company_name} | Jobsmart.lk`,
        text: `Check out this vacancy: ${job?.title} on Jobsmart.lk`,
        url: window.location.href,
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6" aria-busy="true">
        <div className="h-8 w-36 rounded-full bg-white border border-slate-200" />
        <div className="h-4 w-28 rounded-full bg-coconut-soft" />
        <div className="h-12 w-3/4 rounded-2xl bg-slate-200/70" />
        <div className="h-14 w-64 rounded-full bg-emerald-100" />
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="relative overflow-hidden h-20 rounded-[22px] bg-white border-[1.5px] border-slate-200">
              <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.4s_infinite] bg-gradient-to-r from-transparent via-slate-100 to-transparent" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error || !job) {
    return (
      <div className="relative overflow-hidden">
        <BreathingGlow />
        <div className="relative max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
          <motion.div
            className="w-20 h-20 mx-auto rounded-full bg-coconut-soft flex items-center justify-center"
            animate={reduceMotion ? undefined : { rotate: [-6, 6, -6] }}
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          >
            <AlertCircle className="w-9 h-9 text-coconut" />
          </motion.div>
          <h2 className="text-2xl sm:text-3xl font-bold text-ink">This vacancy isn't available</h2>
          <p className="text-sm text-slate-500">
            {error || 'This vacancy has expired or was removed by the employer.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {error !== 'Job not found' && (
              <button
                type="button"
                onClick={loadJob}
                className="inline-flex items-center gap-2 bg-white border-[1.5px] border-ink text-ink text-sm font-bold px-5 py-3 rounded-full cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Retry</span>
              </button>
            )}
            <SweepButton onClick={onBack} icon={<ArrowRight className="w-4 h-4" />}>
              Browse all vacancies
            </SweepButton>
          </div>
        </div>
      </div>
    );
  }

  // Generate WhatsApp apply link
  const getWhatsAppUrl = () => {
    if (!job.whatsapp_number) return null;
    const cleanNumber = job.whatsapp_number.replace(/\D/g, '');
    const text = encodeURIComponent(
      `Hello, I am interested in applying for the "${job.title}" position at "${job.company_name}" listed on Jobsmart.lk.`
    );
    return `https://wa.me/${cleanNumber}?text=${text}`;
  };

  const getMailtoUrl = () => {
    if (!job.contact_email) return null;
    const subject = encodeURIComponent(`Application for ${job.title} - Jobsmart.lk`);
    const body = encodeURIComponent(
      `Dear Hiring Team,\n\nI am writing to express my interest in the ${job.title} vacancy at ${job.company_name} advertised on Jobsmart.lk.\n\nPlease find attached my CV for your review.\n\nThank you.`
    );
    return `mailto:${job.contact_email}?subject=${subject}&body=${body}`;
  };

  const whatsappUrl = getWhatsAppUrl();
  const mailtoUrl = getMailtoUrl();

  const facts: { icon: React.ComponentType<{ className?: string }>; label: string; value: string; accent?: boolean }[] = [
    {
      icon: Banknote,
      label: 'Salary',
      value:
        job.salary_visible && job.salary_min
          ? `LKR ${job.salary_min.toLocaleString()}${job.salary_max ? ` – ${job.salary_max.toLocaleString()}` : ''}`
          : 'Negotiable',
      accent: Boolean(job.salary_visible && job.salary_min),
    },
    { icon: Briefcase, label: 'Job type', value: job.employment_type || 'Open' },
    { icon: Laptop, label: 'Workplace', value: job.workplace_type === 'Remote' ? 'Online / Remote' : job.workplace_type || 'On-site' },
    { icon: TrendingUp, label: 'Experience', value: job.experience_level || 'Open' },
    { icon: CalendarDays, label: 'Published', value: job.published_at ? new Date(job.published_at).toLocaleDateString('en-GB') : 'Recent' },
    { icon: Hourglass, label: 'Deadline', value: job.deadline ? new Date(job.deadline).toLocaleDateString('en-GB') : 'Open until filled' },
  ];

  const sections = [
    { title: 'About the role', body: job.description },
    { title: 'Key responsibilities', body: job.responsibilities },
    { title: 'Requirements & qualifications', body: job.requirements },
  ].filter((s) => s.body);

  return (
    <div className="relative">
      <PosterLightbox
        src={posterOpen ? job.image_url || job.poster_url || null : null}
        alt={`${job.title} at ${job.company_name}`}
        onClose={() => setPosterOpen(false)}
      />
      {whatsappUrl && (
        <StickyApply
          href={whatsappUrl}
          title={job.title}
          onClick={() => apiClient.recordJobApplyClick(job, 'whatsapp')}
        />
      )}

      {/* HERO */}
      <section className="relative overflow-hidden">
        <BreathingGlow />
        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-8 space-y-6">
          <button
            onClick={onBack}
            className="group inline-flex items-center gap-2 text-xs font-bold text-ink bg-white border-[1.5px] border-slate-200 hover:border-ink rounded-full pl-2.5 pr-3.5 py-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
            <span>All vacancies</span>
          </button>

          <div className="space-y-4">
            <motion.div
              className="flex flex-wrap items-center gap-2"
              initial={reduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            >
              {job.category_name && <Eyebrow className="mr-2">{job.category_name}</Eyebrow>}
              {job.featured ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white bg-coconut px-2.5 py-1 rounded-full">
                  <Sparkles className="w-3.5 h-3.5" />
                  Featured
                </span>
              ) : null}
              {job.is_verified ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-leaf bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                  <BadgeCheck className="w-3.5 h-3.5" />
                  Verified
                </span>
              ) : null}
            </motion.div>

            <h1 className="text-[clamp(30px,5.4vw,60px)] font-extrabold text-ink leading-[1.05] break-words">
              <MaskLines lines={[job.title]} />
            </h1>

            <motion.div
              className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-semibold text-slate-600"
              initial={reduceMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: 0.25 }}
            >
              <span className="inline-flex items-center gap-1.5 text-ink">
                <Building2 className="w-4 h-4 text-coconut" />
                {job.company_name}
              </span>
              <span className="inline-flex items-start gap-1.5">
                <MapPin className="w-4 h-4 text-coconut mt-0.5 shrink-0" />
                <span>
                  {job.location_name || 'Sri Lanka'}
                  {job.city ? ` – ${job.city}` : ''}
                  {job.is_all_island
                    ? ' (All 25 districts)'
                    : Array.isArray(job.additional_district_names) && job.additional_district_names.length > 0
                    ? ` · Branches: ${job.additional_district_names.join(', ')}`
                    : ''}
                </span>
              </span>
            </motion.div>
          </div>

          {/* APPLY ACTIONS — WhatsApp is the hero action */}
          <motion.div
            className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3"
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: 0.35 }}
          >
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                onClick={() => apiClient.recordJobApplyClick(job, 'whatsapp')}
                id="apply-whatsapp"
                className="group relative inline-flex items-center justify-center gap-3 bg-[#1FAF5A] hover:bg-[#178f49] text-white font-bold text-base px-7 py-4 rounded-full border-[1.5px] border-ink shadow-hard hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[8px_8px_0_var(--color-ink)] transition-all"
              >
                {!reduceMotion && (
                  <span aria-hidden="true" className="absolute inset-0 rounded-full animate-ping-soft" />
                )}
                <MessageSquare className="w-5 h-5 transition-transform group-hover:-rotate-12" />
                <span>Apply on WhatsApp</span>
                <ArrowUpRight className="w-5 h-5 transition-transform duration-300 group-hover:rotate-45" />
              </a>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {job.career_url && (
                <a
                  href={job.career_url}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => apiClient.recordJobApplyClick(job, 'portal')}
                  className={`group relative overflow-hidden inline-flex items-center gap-2 font-bold text-sm px-5 py-3 rounded-full transition-colors ${
                    whatsappUrl ? 'bg-white border-[1.5px] border-ink text-ink hover:text-white' : 'bg-ink text-white'
                  }`}
                >
                  <span className={`absolute inset-0 ${whatsappUrl ? 'bg-ink' : 'bg-coconut'} translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out`} />
                  <span className="relative">Apply on career portal</span>
                  <ExternalLink className="relative w-4 h-4" />
                </a>
              )}
              {mailtoUrl && (
                <a
                  href={mailtoUrl}
                  onClick={() => apiClient.recordJobApplyClick(job, 'email')}
                  className={`group relative overflow-hidden inline-flex items-center gap-2 border-[1.5px] border-ink font-bold text-sm px-5 py-3 rounded-full transition-colors ${
                    !whatsappUrl && !job.career_url ? 'bg-ink text-white' : 'bg-white text-ink hover:text-white'
                  }`}
                >
                  <span
                    className={`absolute inset-0 ${
                      !whatsappUrl && !job.career_url ? 'bg-coconut' : 'bg-ink'
                    } translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out`}
                  />
                  <Mail className="relative w-4 h-4" />
                  <span className="relative">Email employer</span>
                </a>
              )}
              <button
                onClick={handleShare}
                className="inline-flex items-center gap-2 bg-transparent text-slate-600 hover:text-ink text-sm font-bold px-3 py-3 rounded-full cursor-pointer"
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={copied ? 'c' : 's'}
                    className="inline-flex items-center gap-2"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                  >
                    {copied ? <CheckCircle className="w-4 h-4 text-leaf" /> : <Share2 className="w-4 h-4" />}
                    {copied ? 'Link copied' : 'Share'}
                  </motion.span>
                </AnimatePresence>
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-14 space-y-10">
        {/* KEY FACTS — icon tiles */}
        <Stagger className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
          {facts.map((f) => (
            <StaggerItem key={f.label}>
              <div
                className={`h-full rounded-[22px] border-[1.5px] p-4 sm:p-5 flex items-start gap-3 transition-all duration-300 hover:-translate-y-0.5 ${
                  f.accent ? 'bg-ink border-ink text-white' : 'bg-white border-slate-200 hover:border-ink'
                }`}
              >
                <span
                  className={`shrink-0 w-10 h-10 rounded-2xl flex items-center justify-center ${
                    f.accent ? 'bg-coconut text-white' : 'bg-coconut-soft text-coconut'
                  }`}
                >
                  <f.icon className="w-5 h-5" />
                </span>
                <span className="min-w-0">
                  <span className={`block text-[11px] font-bold uppercase tracking-wider ${f.accent ? 'text-slate-300' : 'text-slate-400'}`}>
                    {f.label}
                  </span>
                  <span className={`block text-sm sm:text-[15px] font-bold mt-0.5 break-words ${f.accent ? 'text-white' : 'text-ink'} tabular-nums`}>
                    {f.value}
                  </span>
                </span>
              </div>
            </StaggerItem>
          ))}
        </Stagger>

        {/* Poster */}
        {(job.image_url || job.poster_url) && (
          <motion.button
            type="button"
            onClick={() => setPosterOpen(true)}
            initial={reduceMotion ? false : { opacity: 0, scale: 0.97, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
            className="group relative rounded-[22px] overflow-hidden border-[1.5px] border-slate-200 hover:border-ink bg-white w-full p-2 sm:p-3 flex justify-center cursor-zoom-in transition-colors"
            aria-label="View poster full size"
          >
            <img
              src={job.image_url || job.poster_url || ''}
              alt={`${job.title} at ${job.company_name}`}
              className="w-full h-auto max-h-[680px] object-contain rounded-2xl transition-transform duration-700 ease-out group-hover:scale-[1.02]"
            />
            <span className="absolute bottom-4 right-4 text-xs font-bold bg-ink/80 text-white px-3 py-1.5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
              Tap to enlarge
            </span>
          </motion.button>
        )}

        {/* Main Content Sections */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          <div className="lg:col-span-8 space-y-4">
            {sections.map((s, i) => (
              <Reveal key={s.title} delay={i * 0.05}>
                <article className="bg-white rounded-[22px] border-[1.5px] border-slate-200 p-6 sm:p-8">
                  <h2 className="flex items-baseline gap-3 text-lg sm:text-xl font-bold text-ink">
                    <span className="font-display text-sm text-coconut tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                    <span>{s.title}</span>
                  </h2>
                  <div className="mt-4 text-sm sm:text-[15px] text-slate-700 leading-[1.8] whitespace-pre-line max-w-[70ch] break-words">
                    {s.body}
                  </div>
                </article>
              </Reveal>
            ))}

            {job.external_instructions && (
              <Reveal>
                <div className="p-5 sm:p-6 rounded-[22px] bg-coconut-soft border-[1.5px] border-blue-200">
                  <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-blue-800">How to apply</h3>
                  <p className="mt-2 text-sm text-blue-900 leading-relaxed whitespace-pre-line">{job.external_instructions}</p>
                </div>
              </Reveal>
            )}
          </div>

          {/* Right Column: Employer Card & Safety Notice */}
          <Reveal delay={0.12} className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
            <div className="bg-white rounded-[22px] border-[1.5px] border-slate-200 p-6 space-y-4">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">Employer</h3>
              <div className="flex items-center gap-3">
                <span className="shrink-0 w-11 h-11 rounded-2xl bg-ink text-white font-display font-bold flex items-center justify-center">
                  {(job.company_name || '?').trim().charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <div className="text-base font-bold text-ink break-words">{job.company_name}</div>
                  <div className="text-xs text-slate-500">{job.location_name}, Sri Lanka</div>
                </div>
              </div>

              {job.career_url && (
                <a
                  href={job.career_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-ink border-b-2 border-coconut"
                >
                  <span>Visit company careers</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}

              <div className="pt-3 border-t border-slate-100 text-xs text-slate-500 space-y-1.5">
                <div className="flex justify-between gap-3">
                  <span>Reference</span>
                  <span className="font-mono text-ink font-semibold truncate">{job.slug}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span>Industry</span>
                  <span className="text-ink font-semibold text-right">{job.category_name}</span>
                </div>
              </div>
            </div>

            <div className="rounded-[22px] border-[1.5px] border-emerald-200 bg-emerald-50 p-6 space-y-2">
              <h4 className="text-sm font-bold text-ink flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-leaf" />
                <span>Jobsmart safety promise</span>
              </h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                Jobsmart.lk does not charge any application or interview fees. Genuine employers will never ask for payment to process a job application.
              </p>
            </div>
          </Reveal>
        </div>

        {/* RELATED JOBS */}
        {relatedJobs.length > 0 && (
          <div className="pt-10 border-t-[1.5px] border-slate-200 space-y-6">
            <Reveal className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <Eyebrow>Keep looking</Eyebrow>
                <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-ink">
                  More in <span className="text-coconut">{job.category_name || 'this industry'}</span>
                </h2>
              </div>
              <button
                onClick={() => onNavigate(`/jobs?category=${job.category_slug || ''}`)}
                className="group inline-flex items-center gap-1.5 text-sm font-bold text-ink border-b-2 border-coconut cursor-pointer"
              >
                View all
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </button>
            </Reveal>

            <Stagger className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {relatedJobs.map((rj) => (
                <StaggerItem key={rj.id}>
                  <div
                    onClick={() => onSelectJob(rj.slug)}
                    className="group h-full p-5 rounded-[22px] border-[1.5px] border-slate-200 bg-white hover:border-ink hover:shadow-hard hover:-translate-x-1 hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col gap-2"
                  >
                    <h4 className="text-sm font-bold text-ink line-clamp-2">{rj.title}</h4>
                    <div className="text-xs text-slate-600">{rj.company_name}</div>
                    <div className="mt-auto pt-2 flex items-center justify-between text-xs text-slate-400">
                      <span>
                        {rj.location_name} · {rj.employment_type}
                      </span>
                      <ArrowRight className="w-4 h-4 text-ink transition-transform group-hover:translate-x-1" />
                    </div>
                  </div>
                </StaggerItem>
              ))}
            </Stagger>
          </div>
        )}
      </div>
    </div>
  );
};


/** Full-screen poster viewer that zooms in from the page. */
const PosterLightbox: React.FC<{ src: string | null; alt: string; onClose: () => void }> = ({ src, alt, onClose }) => {
  useEffect(() => {
    if (!src) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [src, onClose]);
  return (
    <AnimatePresence>
      {src && (
        <motion.div
          className="fixed inset-0 z-[70] bg-ink/85 backdrop-blur-sm flex items-center justify-center p-4 cursor-zoom-out"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          role="dialog"
          aria-label="Poster"
        >
          <motion.img
            src={src}
            alt={alt}
            className="max-h-[90vh] max-w-full rounded-2xl shadow-2xl object-contain"
            initial={{ scale: 0.9, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 26 }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/** On phones, a WhatsApp apply bar slides up once the main apply button has scrolled away. */
const StickyApply: React.FC<{ href: string; title: string; onClick: () => void }> = ({ href, title, onClick }) => {
  const { scrollY } = useScroll();
  const [show, setShow] = useState(false);
  useMotionValueEvent(scrollY, 'change', () => {
    const btn = document.getElementById('apply-whatsapp');
    if (!btn) return;
    setShow(btn.getBoundingClientRect().bottom < 0);
  });
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="md:hidden fixed inset-x-0 bottom-16 z-40 px-3 pb-2"
          initial={{ y: 120 }}
          animate={{ y: 0 }}
          exit={{ y: 120 }}
          transition={{ type: 'spring', stiffness: 320, damping: 30 }}
        >
          <a
            href={href}
            target="_blank"
            rel="noreferrer"
            onClick={onClick}
            className="flex items-center justify-between gap-3 bg-ink text-white rounded-2xl pl-4 pr-2 py-2 shadow-[0_12px_30px_-10px_rgba(10,26,58,0.6)]"
          >
            <span className="text-sm font-bold line-clamp-1">{title}</span>
            <span className="shrink-0 inline-flex items-center gap-1.5 bg-[#1FAF5A] text-white text-sm font-bold px-4 py-2.5 rounded-xl">
              <MessageSquare className="w-4 h-4" /> Apply
            </span>
          </a>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
