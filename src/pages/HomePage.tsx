import React, { useState, useEffect, useRef } from 'react';
import { motion, useScroll, useTransform, useMotionValueEvent, useReducedMotion } from 'motion/react';
import {
  Search,
  MapPin,
  Briefcase,
  ChevronRight,
  MapPinned,
  Calculator,
  Landmark,
  Code,
  BarChart2,
  TrendingUp,
  Megaphone,
  FolderKanban,
  Users,
  Cpu,
  HeartPulse,
  GraduationCap,
  Palmtree,
  Headphones,
  ShoppingBag,
  Sparkles,
  Hammer,
  Truck,
  HardHat,
  Factory,
  Building2,
  RefreshCw,
  ArrowRight,
  BadgeCheck,
  MessageCircle,
  Check
} from 'lucide-react';
import { Job, JobCategory, Location } from '../types';
import { JobCard } from '../components/JobCard';
import { CommunityReachSection } from '../components/CommunityReachSection';
import { IndustryExplorer } from '../components/IndustryExplorer';
import { HeroLiveDeck } from '../components/HeroLiveDeck';
import { DistrictExplorer } from '../components/DistrictExplorer';
import { INITIAL_CATEGORIES, SRI_LANKA_DISTRICTS } from '../data/sriLankanData';
import { apiClient } from '../lib/api';
import { Reveal, Stagger, StaggerItem, CountUp, Marquee, MaskLines, EASE } from '../components/motion';

interface HomePageProps {
  onNavigate: (path: string) => void;
  onSelectJob: (slug: string) => void;
}

const CATEGORY_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Calculator,
  Landmark,
  Code,
  BarChart2,
  TrendingUp,
  Megaphone,
  FolderKanban,
  Users,
  Cpu,
  HeartPulse,
  GraduationCap,
  Palmtree,
  Headphones,
  ShoppingBag,
  Sparkles,
  Hammer,
  Truck,
  HardHat,
  Factory,
  Building2,
  Briefcase,
};

export const HomePage: React.FC<HomePageProps> = ({ onNavigate, onSelectJob }) => {
  const [searchKeyword, setSearchKeyword] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedLocation, setSelectedLocation] = useState('all');

  const [categories, setCategories] = useState<JobCategory[]>(INITIAL_CATEGORIES);
  const [locations, setLocations] = useState<Location[]>(SRI_LANKA_DISTRICTS);
  const [featuredJobs, setFeaturedJobs] = useState<Job[]>([]);
  const [latestJobs, setLatestJobs] = useState<Job[]>([]);
  const [totalJobsCount, setTotalJobsCount] = useState(0);
  const [loadingLatest, setLoadingLatest] = useState(true);
  const [latestError, setLatestError] = useState<string | null>(null);
  const [loadingFeatured, setLoadingFeatured] = useState(true);
  const [featuredError, setFeaturedError] = useState<string | null>(null);

  const loadCategoriesAndLocations = async () => {
    const [catsResult, locsResult] = await Promise.allSettled([
      apiClient.getCategories(),
      apiClient.getLocations(),
    ]);

    if (catsResult.status === 'fulfilled' && catsResult.value && catsResult.value.length > 0) {
      setCategories(catsResult.value);
    } else if (catsResult.status === 'rejected') {
      console.warn('[HomePage] Categories load fell back to defaults:', catsResult.reason);
    }

    if (locsResult.status === 'fulfilled' && locsResult.value && locsResult.value.length > 0) {
      setLocations(locsResult.value);
    } else if (locsResult.status === 'rejected') {
      console.warn('[HomePage] Locations load fell back to defaults:', locsResult.reason);
    }
  };

  const loadLatestJobs = async () => {
    setLoadingLatest(true);
    setLatestError(null);
    try {
      const latestData = await apiClient.getJobs({ limit: 8 });
      setTotalJobsCount(latestData.pagination?.total ?? latestData.jobs.length);
      setLatestJobs(latestData.jobs);
    } catch (err: any) {
      console.error('Failed to load latest homepage jobs:', err);
      setLatestError(err?.message || 'Unable to load latest vacancies right now. Please try again.');
    } finally {
      setLoadingLatest(false);
    }
  };

  const loadFeaturedJobs = async () => {
    setLoadingFeatured(true);
    setFeaturedError(null);
    try {
      const featuredData = await apiClient.getJobs({ featured: '1', limit: 8 });
      // Only show vacancies explicitly marked as Featured by Admin (hide completely if none)
      const strictlyFeatured = (featuredData.jobs || []).filter((j: Job) => Boolean(j.featured));
      setFeaturedJobs(strictlyFeatured);
    } catch (err: any) {
      console.error('Failed to load featured homepage jobs:', err);
      setFeaturedError(err?.message || 'Unable to load featured vacancies right now.');
    } finally {
      setLoadingFeatured(false);
    }
  };

  const loadData = () => {
    void loadCategoriesAndLocations();
    void loadLatestJobs();
    void loadFeaturedJobs();
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    apiClient.recordSearchTerm(searchKeyword, selectedCategory, selectedLocation);
    const params = new URLSearchParams();
    if (searchKeyword.trim()) params.set('q', searchKeyword.trim());
    if (selectedCategory !== 'all') params.set('category', selectedCategory);
    if (selectedLocation !== 'all') params.set('location', selectedLocation);
    onNavigate(`/jobs?${params.toString()}`);
  };



  // Featured first, topped up with the newest jobs so the sideways rail always has enough to move through.
  const railJobs = [...featuredJobs, ...latestJobs.filter((j) => !featuredJobs.some((f) => f.id === j.id))].slice(0, 8);
  const sampleJob = railJobs[0] || latestJobs[0];
  const popularDistricts = ['Colombo', 'Kandy', 'Gampaha', 'Kurunegala', 'Galle', 'Jaffna', 'Badulla', 'Anuradhapura'];

  return (
    <div className="pb-0 overflow-x-clip">
      <Hero
        totalJobsCount={totalJobsCount}
        loading={loadingLatest}
        searchKeyword={searchKeyword}
        setSearchKeyword={setSearchKeyword}
        selectedLocation={selectedLocation}
        setSelectedLocation={setSelectedLocation}
        selectedCategory={selectedCategory}
        setSelectedCategory={setSelectedCategory}
        locations={locations}
        categories={categories}
        onSubmit={handleSearchSubmit}
        popularDistricts={popularDistricts}
        onNavigate={onNavigate}
        previewJobs={latestJobs.slice(0, 6)}
        onSelectJob={onSelectJob}
      />

      {/* Industry ticker */}
      <div className="border-y-[1.5px] border-ink bg-white py-4">
        <Marquee>
          {categories.slice(0, 16).map((cat) => (
            <button
              key={cat.id}
              onClick={() => onNavigate(`/jobs?category=${cat.slug}`)}
              className="font-display font-bold text-lg sm:text-2xl tracking-tight text-ink hover:text-coconut transition-colors px-6 flex items-center gap-6 whitespace-nowrap cursor-pointer"
            >
              {cat.name}
              <span className="text-coconut text-base">✦</span>
            </button>
          ))}
        </Marquee>
      </div>

      <HowItWorks sampleJob={sampleJob} />

      {/* FEATURED / HIRING THIS WEEK — sideways rail */}
      {(loadingFeatured || loadingLatest || railJobs.length > 0) && (
        <JobRail
          jobs={railJobs}
          loading={loadingFeatured && loadingLatest}
          title="Hiring this week"
          onSelectJob={onSelectJob}
          onSeeAll={() => onNavigate(featuredJobs.length > 0 ? '/jobs?featured=1' : '/jobs')}
          error={featuredError && latestError ? featuredError : null}
          onRetry={loadFeaturedJobs}
        />
      )}

      {/* LATEST VACANCIES */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28">
        <SectionHead
          eyebrow="Just published"
          title="Latest job vacancies"
          action={`All ${totalJobsCount || ''} vacancies`.replace('  ', ' ')}
          onAction={() => onNavigate('/jobs')}
        />

        {loadingLatest ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-56 rounded-[22px] bg-gradient-to-r from-slate-100 via-white to-slate-100 bg-[length:200%_100%] animate-pulse" />
            ))}
          </div>
        ) : latestError ? (
          <div className="text-center py-12 bg-red-50 rounded-[22px] border border-red-200 px-4 space-y-3">
            <Briefcase className="w-10 h-10 text-red-400 mx-auto" />
            <h3 className="text-sm font-bold text-red-900">Could not load vacancies</h3>
            <p className="text-xs text-red-700 max-w-md mx-auto">{latestError}</p>
            <button
              type="button"
              onClick={loadLatestJobs}
              className="inline-flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold px-4 py-2 rounded-full transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Try again</span>
            </button>
          </div>
        ) : latestJobs.length > 0 ? (
          <Stagger className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {latestJobs.map((job) => (
              <StaggerItem key={job.id}>
                <JobCard job={job} onSelect={onSelectJob} />
              </StaggerItem>
            ))}
          </Stagger>
        ) : (
          <div className="text-center py-12 bg-white rounded-[22px] border border-slate-200">
            <Briefcase className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <h3 className="text-sm font-semibold text-slate-700">No vacancies published right now</h3>
            <p className="text-xs text-slate-500 mt-1">Check back soon or post a vacancy.</p>
          </div>
        )}
      </section>

      {/* INDUSTRIES */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20 sm:pb-28">
        <IndustryExplorer
          categories={categories}
          latestJobs={latestJobs}
          iconMap={CATEGORY_ICON_MAP}
          onNavigate={onNavigate}
        />
      </section>

      {/* NUMBERS */}
      <section className="bg-ink text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-24 grid grid-cols-1 md:grid-cols-3 gap-10">
          {[
            { to: totalJobsCount || 0, suffix: '', label: 'live vacancies on the site today', color: 'text-white' },
            { to: 23000, suffix: '+', label: 'job seekers following on WhatsApp and Facebook', color: 'text-coconut' },
            { to: 25, suffix: '', label: 'districts covered, in all 9 provinces', color: 'text-white' },
          ].map((n, i) => (
            <Reveal key={i} delay={i * 0.1} className="border-l-2 border-coconut pl-5">
              <CountUp to={n.to} suffix={n.suffix} className={`block font-display font-extrabold text-5xl sm:text-6xl lg:text-7xl tracking-tight ${n.color}`} />
              <p className="mt-3 text-slate-300 max-w-[26ch]">{n.label}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* DISTRICTS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28">
        <SectionHead eyebrow="Island-wide" title="Jobs in all 25 districts" />
        <DistrictExplorer locations={locations} onNavigate={onNavigate} />
      </section>

      <EmployerDeal onNavigate={onNavigate} />

      {/* WHY */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28">
        <SectionHead eyebrow="Why Jobsmart" title="Built for Sri Lankan job seekers" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            { t: 'Free for job seekers', d: 'No registration fees or hidden charges. Apply straight to verified employers on WhatsApp or their careers page.' },
            { t: 'Clear details, every time', d: 'Every vacancy shows responsibilities, qualifications, salary and deadline in the same layout.' },
            { t: 'All 25 districts', d: 'From Jaffna to Matara, Western to Uva, with online and work-from-home roles too.' },
          ].map((w, i) => (
            <Reveal key={w.t} delay={i * 0.12}>
              <div className="group h-full p-7 bg-white rounded-[22px] border-[1.5px] border-slate-200 hover:border-ink hover:shadow-hard hover:-translate-x-1 hover:-translate-y-1 transition-all duration-300">
                <span className="inline-flex w-10 h-10 rounded-full bg-coconut-soft text-coconut items-center justify-center mb-5 group-hover:bg-coconut group-hover:text-white transition-colors">
                  <Check className="w-5 h-5" />
                </span>
                <h3 className="text-lg font-extrabold text-ink mb-2">{w.t}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{w.d}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <CommunityReachSection onNavigate={onNavigate} />

      {/* Closing band */}
      <div className="bg-ink text-white py-8 sm:py-10 mt-0">
        <Marquee reverse>
          {['23,000+ job seekers', 'WhatsApp Community', 'WhatsApp Channel', 'Facebook', 'English · සිංහල · தமிழ்'].map((t) => (
            <span key={t} className="font-display font-extrabold text-3xl sm:text-5xl tracking-tight px-6 flex items-center gap-6 whitespace-nowrap">
              {t}
              <span className="text-coconut">✦</span>
            </span>
          ))}
        </Marquee>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Sections                                                            */
/* ------------------------------------------------------------------ */

const SectionHead: React.FC<{ eyebrow: string; title: string; action?: string; onAction?: () => void }> = ({
  eyebrow,
  title,
  action,
  onAction,
}) => (
  <Reveal className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 mb-10 border-t-[1.5px] border-ink pt-5">
    <div>
      <div className="text-xs font-bold uppercase tracking-[0.16em] text-coconut mb-2">{eyebrow}</div>
      <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-ink">{title}</h2>
    </div>
    {action && onAction && (
      <button
        onClick={onAction}
        className="group inline-flex items-center gap-2 text-sm font-bold text-ink cursor-pointer"
      >
        <span className="border-b-2 border-coconut pb-0.5">{action}</span>
        <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
      </button>
    )}
  </Reveal>
);

interface HeroProps {
  totalJobsCount: number;
  loading: boolean;
  searchKeyword: string;
  setSearchKeyword: (v: string) => void;
  selectedLocation: string;
  setSelectedLocation: (v: string) => void;
  selectedCategory: string;
  setSelectedCategory: (v: string) => void;
  locations: Location[];
  categories: JobCategory[];
  onSubmit: (e: React.FormEvent) => void;
  popularDistricts: string[];
  onNavigate: (path: string) => void;
  previewJobs: Job[];
  onSelectJob: (slug: string) => void;
}

const Hero: React.FC<HeroProps> = (p) => {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const x1 = useTransform(scrollYProgress, [0, 1], ['0%', reduce ? '0%' : '-14%']);
  const x2 = useTransform(scrollYProgress, [0, 1], ['0%', reduce ? '0%' : '12%']);
  const x3 = useTransform(scrollYProgress, [0, 1], ['0%', reduce ? '0%' : '-7%']);
  const cardsY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -120]);

  return (
    <section ref={ref} className="relative overflow-hidden">
      {/* soft orange glow that follows nothing, just breathes */}
      <motion.div
        aria-hidden="true"
        className="absolute -top-40 -right-40 w-[520px] h-[520px] rounded-full bg-coconut/20 blur-3xl pointer-events-none"
        animate={reduce ? undefined : { scale: [1, 1.12, 1], opacity: [0.6, 0.9, 0.6] }}
        transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
      />
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-14 sm:pb-20">
        <motion.button
          type="button"
          onClick={() => p.onNavigate('/jobs')}
          initial={reduce ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: EASE }}
          className="inline-flex items-center gap-2.5 text-xs font-bold bg-white border-[1.5px] border-slate-200 hover:border-ink rounded-full pl-3 pr-4 py-1.5 transition-colors cursor-pointer tabular-nums"
        >
          <span className="live-dot" />
          {p.loading ? 'Loading live vacancies…' : `${p.totalJobsCount.toLocaleString()} live vacancies · updated today`}
        </motion.button>

        <div className="relative grid lg:grid-cols-[1fr_340px] gap-10 items-end">
          <h1 className="mt-6 text-[clamp(44px,8.4vw,116px)] leading-[0.98] font-extrabold text-ink">
            <motion.span style={{ x: x1 }} className="block">
              <MaskLines lines={['Find work.']} />
            </motion.span>
            <motion.span style={{ x: x2 }} className="block">
              <MaskLines lines={['Anywhere in']} lineClassName={['text-slate-400 font-medium']} />
            </motion.span>
            <motion.span style={{ x: x3 }} className="block">
              <MaskLines lines={['Sri Lanka.']} lineClassName={['text-coconut']} />
            </motion.span>
          </h1>

          {/* live board of real, current vacancies */}
          <motion.div
            style={{ y: cardsY }}
            initial={reduce ? false : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.9, ease: EASE, delay: 0.5 }}
            className="hidden lg:block relative"
          >
            <HeroLiveDeck jobs={p.previewJobs} onSelectJob={p.onSelectJob} onSeeAll={() => p.onNavigate('/jobs')} />
          </motion.div>
        </div>

        <div className="mt-8 sm:mt-10 grid lg:grid-cols-[minmax(0,1fr)_auto] gap-8 items-end">
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: EASE, delay: 0.45 }}
          >
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-[52ch]">
              Verified vacancies across all 25 districts. Free for job seekers, and you apply
              straight to the employer on WhatsApp.
            </p>

            <form
              onSubmit={p.onSubmit}
              className="mt-6 bg-white border-[1.5px] border-ink rounded-3xl md:rounded-full p-2 grid grid-cols-1 md:grid-cols-[1.4fr_1fr_1fr_auto] gap-1 max-w-4xl transition-shadow duration-300 focus-within:shadow-hard-orange"
            >
              <label className="flex items-center px-4 py-2.5 md:border-r border-slate-200">
                <Search className="w-5 h-5 text-slate-400 shrink-0 mr-3" />
                <input
                  type="text"
                  placeholder="Job title, skill or company"
                  value={p.searchKeyword}
                  onChange={(e) => p.setSearchKeyword(e.target.value)}
                  className="w-full text-sm font-semibold text-ink placeholder-slate-400 focus:outline-none bg-transparent"
                />
              </label>
              <label className="flex items-center px-4 py-2.5 md:border-r border-slate-200 border-t md:border-t-0">
                <MapPin className="w-4 h-4 text-coconut shrink-0 mr-2" />
                <select
                  value={p.selectedLocation}
                  onChange={(e) => p.setSelectedLocation(e.target.value)}
                  className="w-full text-sm font-semibold text-slate-700 bg-transparent focus:outline-none cursor-pointer"
                  aria-label="District"
                >
                  <option value="all">All 25 districts</option>
                  {p.locations.map((loc) => (
                    <option key={loc.id} value={loc.slug}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center px-4 py-2.5 border-t md:border-t-0 border-slate-200">
                <Briefcase className="w-4 h-4 text-coconut shrink-0 mr-2" />
                <select
                  value={p.selectedCategory}
                  onChange={(e) => p.setSelectedCategory(e.target.value)}
                  className="w-full text-sm font-semibold text-slate-700 bg-transparent focus:outline-none cursor-pointer"
                  aria-label="Industry"
                >
                  <option value="all">All industries</option>
                  {p.categories.map((cat) => (
                    <option key={cat.id} value={cat.slug}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="submit"
                className="group relative overflow-hidden min-h-[48px] bg-coconut text-white text-sm font-bold rounded-full px-7 flex items-center justify-center gap-2 cursor-pointer"
              >
                <span className="absolute inset-0 bg-ink -translate-x-full group-hover:translate-x-0 transition-transform duration-300 ease-out" />
                <span className="relative">Search</span>
                <ArrowRight className="relative w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-2 mt-5">
              {p.popularDistricts.map((d, i) => (
                <motion.button
                  key={d}
                  initial={reduce ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, ease: EASE, delay: 0.7 + i * 0.05 }}
                  onClick={() => p.onNavigate(`/jobs?location=${d.toLowerCase()}`)}
                  className="px-3.5 py-1.5 rounded-full text-xs font-semibold text-slate-600 border-[1.5px] border-slate-200 bg-white hover:border-coconut hover:text-coconut transition-colors cursor-pointer"
                >
                  {d}
                </motion.button>
              ))}
            </div>
          </motion.div>

          <div className="hidden lg:flex items-center gap-3 text-sm font-semibold text-slate-500">
            <span className="scroll-cue text-slate-400" />
            Scroll to see how it works
          </div>
        </div>
      </div>
    </section>
  );
};

/* How it works: on wide screens the section pins and three steps play out on a phone. */
const STEPS = [
  { t: 'Search by town, trade or salary.', d: 'Type what you want, then filter by district, industry or minimum salary in rupees.' },
  { t: 'Read every detail up front.', d: 'Each vacancy shows the role, requirements, employer and salary in the same clear layout.' },
  { t: 'Apply on WhatsApp in one tap.', d: 'No account and no fees. Your message goes straight to the employer.' },
];

const HowItWorks: React.FC<{ sampleJob?: Job }> = ({ sampleJob }) => {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const [step, setStep] = useState(0);
  useMotionValueEvent(scrollYProgress, 'change', (v) => setStep(Math.min(2, Math.floor(v * 3))));
  const bar0 = useTransform(scrollYProgress, [0, 1 / 3], [0, 1]);
  const bar1 = useTransform(scrollYProgress, [1 / 3, 2 / 3], [0, 1]);
  const bar2 = useTransform(scrollYProgress, [2 / 3, 1], [0, 1]);
  const bars = [bar0, bar1, bar2];
  const phoneRotate = useTransform(scrollYProgress, [0, 0.5, 1], reduce ? [0, 0, 0] : [-6, 0, 6]);
  const title = sampleJob?.title || 'Fried Rice Chef';
  const company = sampleJob?.company_name || 'Cake Talk';
  const place = sampleJob?.location_name || 'Batticaloa';

  return (
    <section ref={ref} className="relative bg-ink text-white lg:h-[300vh]">
      <div className="lg:sticky lg:top-0 lg:h-screen flex items-center overflow-hidden">
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-0 grid lg:grid-cols-[1fr_0.8fr] gap-12 items-center">
          <div>
            <div className="text-xs font-bold uppercase tracking-[0.16em] text-coconut">How it works</div>

            {/* wide screens: one step at a time, driven by scroll */}
            <div className="hidden lg:block relative min-h-[300px] mt-4">
              {STEPS.map((s, i) => (
                <motion.div
                  key={i}
                  className="absolute inset-0"
                  initial={false}
                  animate={{ opacity: step === i ? 1 : 0, y: step === i ? 0 : step > i ? -30 : 30 }}
                  transition={{ duration: 0.5, ease: EASE }}
                  aria-hidden={step !== i}
                >
                  <div className="font-display text-sm text-slate-400 tabular-nums">0{i + 1} / 03</div>
                  <h2 className="text-4xl xl:text-6xl font-bold leading-[1.05] my-4 text-white">{s.t}</h2>
                  <p className="text-lg text-slate-300 max-w-[44ch] leading-relaxed">{s.d}</p>
                </motion.div>
              ))}
            </div>
            <div className="hidden lg:flex gap-2 mt-6 max-w-md">
              {STEPS.map((_, i) => (
                <span key={i} className="h-1 flex-1 rounded bg-white/15 overflow-hidden">
                  <motion.span
                    className="block h-full bg-coconut origin-left"
                    style={{ scaleX: bars[i] }}
                  />
                </span>
              ))}
            </div>

            {/* phones: plain list that reveals */}
            <div className="lg:hidden mt-6 space-y-8">
              {STEPS.map((s, i) => (
                <Reveal key={i} delay={i * 0.05}>
                  <div className="font-display text-sm text-slate-400">0{i + 1} / 03</div>
                  <h2 className="text-3xl font-bold leading-tight my-2 text-white">{s.t}</h2>
                  <p className="text-slate-300 leading-relaxed">{s.d}</p>
                </Reveal>
              ))}
            </div>
          </div>

          <motion.div style={{ rotate: phoneRotate }} className="justify-self-center w-[240px] sm:w-[270px]">
            <div className="relative aspect-[9/18] rounded-[40px] bg-white border-[8px] border-slate-800 shadow-[0_40px_80px_-30px_rgba(0,0,0,0.7)] overflow-hidden text-ink">
              <div className="absolute top-2 left-1/2 -translate-x-1/2 w-20 h-5 rounded-full bg-slate-800 z-10" />
              {/* screen 1: search */}
              <PhoneScreen show={step === 0}>
                <div className="rounded-full border-[1.5px] border-slate-200 px-3 py-2 text-xs text-slate-500 flex items-center gap-2">
                  <Search className="w-3.5 h-3.5" /> <b className="text-ink">chef</b> in {place}
                </div>
                {[title, 'Kitchen Helper', 'Cook', 'Commis Chef'].map((t, i) => (
                  <motion.div
                    key={t}
                    initial={{ opacity: 0, x: -10 }}
                    animate={step === 0 ? { opacity: 1, x: 0 } : {}}
                    transition={{ delay: 0.1 + i * 0.08 }}
                    className={`rounded-xl border p-2.5 ${i === 0 ? 'border-coconut bg-coconut-soft' : 'border-slate-200'}`}
                  >
                    <div className="text-[13px] font-bold line-clamp-1">{t}</div>
                    <div className="text-[11px] text-slate-500">{i === 0 ? `${company} · ${place}` : 'Hospitality · Full-Time'}</div>
                  </motion.div>
                ))}
              </PhoneScreen>
              {/* screen 2: detail */}
              <PhoneScreen show={step === 1}>
                <div className="h-28 rounded-xl bg-gradient-to-br from-blue-900 to-blue-600 text-white font-display font-bold text-sm grid place-items-center text-center px-3">
                  We are hiring<br />{title}
                </div>
                <div className="text-[15px] font-extrabold leading-tight">{title}</div>
                <div className="text-[11px] text-slate-500 flex items-center gap-1">
                  <BadgeCheck className="w-3.5 h-3.5 text-leaf" /> {company} · {place}
                </div>
                <ul className="text-[11px] text-slate-600 space-y-1 list-disc pl-4">
                  <li>Responsibilities listed clearly</li>
                  <li>Requirements and qualifications</li>
                  <li>Salary and closing date</li>
                </ul>
                <div className="rounded-xl bg-[#1FAF5A] text-white text-xs font-bold text-center py-2.5 flex items-center justify-center gap-1.5">
                  <MessageCircle className="w-4 h-4" /> Contact via WhatsApp
                </div>
              </PhoneScreen>
              {/* screen 3: chat */}
              <PhoneScreen show={step === 2} className="bg-[#ECE5DD]">
                <div className="text-xs font-bold pb-2 border-b border-black/10">{company}</div>
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={step === 2 ? { opacity: 1, y: 0, scale: 1 } : {}}
                  transition={{ delay: 0.15 }}
                  className="bg-[#DCF8C6] rounded-xl px-3 py-2 text-[11.5px] leading-snug self-end max-w-[88%] ml-auto"
                >
                  Hi, I saw the {title} vacancy on Jobsmart.lk. I'd like to apply.
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={step === 2 ? { opacity: 1, y: 0, scale: 1 } : {}}
                  transition={{ delay: 0.9 }}
                  className="bg-white rounded-xl px-3 py-2 text-[11.5px] leading-snug max-w-[88%]"
                >
                  Thank you! Please send your CV and we'll call you.
                </motion.div>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={step === 2 ? { opacity: [0, 1, 1, 0] } : {}}
                  transition={{ delay: 0.4, duration: 0.5, times: [0, 0.1, 0.9, 1] }}
                  className="bg-white rounded-xl px-3 py-2 w-14 flex gap-1"
                >
                  {[0, 1, 2].map((d) => (
                    <span key={d} className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: `${d * 0.12}s` }} />
                  ))}
                </motion.div>
              </PhoneScreen>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

const PhoneScreen: React.FC<{ show: boolean; children: React.ReactNode; className?: string }> = ({
  show,
  children,
  className,
}) => (
  <motion.div
    className={`absolute inset-0 pt-10 px-4 pb-4 flex flex-col gap-2.5 ${className || ''}`}
    initial={false}
    animate={{ opacity: show ? 1 : 0, scale: show ? 1 : 0.96 }}
    transition={{ duration: 0.45, ease: EASE }}
    aria-hidden={!show}
  >
    {children}
  </motion.div>
);

/* Job rail: on wide screens the section pins and cards slide sideways as you scroll down. */
const JobRail: React.FC<{
  jobs: Job[];
  loading: boolean;
  title: string;
  onSelectJob: (slug: string) => void;
  onSeeAll: () => void;
  error: string | null;
  onRetry: () => void;
}> = ({ jobs, loading, title, onSelectJob, onSeeAll, error, onRetry }) => {
  const ref = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const [distance, setDistance] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const x = useTransform(scrollYProgress, [0.05, 0.95], [0, reduce ? 0 : -distance]);

  useEffect(() => {
    const measure = () => {
      const el = trackRef.current;
      if (!el) return;
      setDistance(Math.max(0, el.scrollWidth - window.innerWidth + 48));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [jobs.length]);

  const cards = loading
    ? [1, 2, 3, 4].map((i) => <div key={i} className="w-[320px] h-64 shrink-0 rounded-[22px] bg-slate-200 animate-pulse" />)
    : jobs.map((job) => (
        <div key={job.id} className="w-[82vw] sm:w-[360px] shrink-0 snap-start">
          <JobCard job={job} onSelect={onSelectJob} />
        </div>
      ));

  return (
    <section ref={ref} className={`relative bg-ground ${distance > 240 ? 'lg:h-[240vh]' : ''}`}>
      <div className={`flex flex-col justify-center gap-8 overflow-hidden py-20 ${distance > 240 ? 'lg:sticky lg:top-0 lg:h-screen lg:py-0' : ''}`}>
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8">
          <SectionHead eyebrow="Priority recruitment" title={title} action="See all" onAction={onSeeAll} />
        </div>
        {error ? (
          <div className="max-w-7xl mx-auto px-4 text-center">
            <p className="text-sm text-amber-900 mb-3">{error}</p>
            <button onClick={onRetry} className="inline-flex items-center gap-1.5 bg-amber-600 text-white text-xs font-bold px-4 py-2 rounded-full cursor-pointer">
              <RefreshCw className="w-3.5 h-3.5" /> Try again
            </button>
          </div>
        ) : (
          <>
            {/* wide screens: scroll-driven */}
            <motion.div ref={trackRef} style={{ x }} className="hidden lg:flex gap-5 w-max pl-[max(2rem,calc((100vw-80rem)/2+2rem))] pr-8">
              {cards}
            </motion.div>
            {/* phones and tablets: swipe */}
            <div className="lg:hidden flex gap-4 overflow-x-auto snap-x snap-mandatory no-scrollbar px-4 sm:px-6 pb-2">
              {cards}
            </div>
          </>
        )}
      </div>
    </section>
  );
};

/* Employer plans: cards deal out of a stack as the section scrolls into view. */
const PLANS = [
  { id: 'free', tag: 'Website listing', price: 'Free', body: 'Listed on Jobsmart.lk, searchable by district and industry, with direct applications.', cta: 'Publish free', href: '/advertise/apply?package=free_web' },
  { id: 'social', tag: 'Most popular · Social share', price: '1,000', body: 'Shared to 23,000+ job seekers on WhatsApp and Facebook, with a free custom poster.', cta: 'Publish and share', href: '/advertise/apply?package=social_1000', hot: true },
  { id: 'featured', tag: 'Featured + targeted', price: '2,400', body: 'Featured on the homepage and category pages, plus a targeted recruitment campaign.', cta: 'Go featured', href: '/advertise/apply?package=featured_2400' },
];

const EmployerDeal: React.FC<{ onNavigate: (p: string) => void }> = ({ onNavigate }) => {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'center center'] });
  const spread = useTransform(scrollYProgress, [0.15, 1], [reduce ? 1 : 0, 1]);
  const leftX = useTransform(spread, [0, 1], ['105%', '0%']);
  const rightX = useTransform(spread, [0, 1], ['-105%', '0%']);
  const leftR = useTransform(spread, [0, 1], [-8, 0]);
  const rightR = useTransform(spread, [0, 1], [8, 0]);
  const midY = useTransform(spread, [0, 1], [0, -16]);
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const update = () => setWide(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  const style = [
    { x: leftX, rotate: leftR },
    { y: midY },
    { x: rightX, rotate: rightR },
  ];

  return (
    <section ref={ref} className="bg-coconut-soft">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28">
        <Reveal className="text-center mb-12">
          <div className="text-xs font-bold uppercase tracking-[0.16em] text-coconut mb-3">For employers</div>
          <h2 className="text-3xl sm:text-5xl font-bold text-ink">Hiring? Pick how far it goes.</h2>
          <p className="text-slate-600 mt-3">Free on the website, or boosted to 23,000+ job seekers.</p>
        </Reveal>
        <div className="grid md:grid-cols-3 gap-5 md:gap-6 max-w-5xl mx-auto">
          {PLANS.map((plan, i) => (
            <motion.div
              key={plan.id}
              style={wide ? style[i] : undefined}
              className={`relative rounded-[22px] border-[1.5px] border-ink p-7 flex flex-col gap-3 ${
                plan.hot ? 'bg-ink text-white z-10 shadow-hard-orange' : 'bg-white text-ink'
              }`}
            >
              <div className={`text-xs font-bold uppercase tracking-[0.12em] ${plan.hot ? 'text-coconut' : 'text-slate-500'}`}>
                {plan.tag}
              </div>
              <div className="font-display font-extrabold text-5xl tracking-tight tabular-nums">
                {plan.price !== 'Free' && <span className={`font-sans text-base font-semibold mr-1 ${plan.hot ? 'text-slate-300' : 'text-slate-500'}`}>Rs.</span>}
                {plan.price}
              </div>
              <p className={`text-sm leading-relaxed ${plan.hot ? 'text-slate-300' : 'text-slate-600'}`}>{plan.body}</p>
              <button
                onClick={() => onNavigate(plan.href)}
                className={`mt-auto group inline-flex items-center justify-center gap-2 rounded-full py-3 font-bold text-sm border-[1.5px] transition-colors cursor-pointer ${
                  plan.hot
                    ? 'bg-coconut border-coconut text-white hover:bg-white hover:text-ink hover:border-white'
                    : 'border-ink hover:bg-ink hover:text-white'
                }`}
              >
                {plan.cta}
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </button>
            </motion.div>
          ))}
        </div>
        <Reveal className="text-center mt-10">
          <button onClick={() => onNavigate('/track')} className="text-sm font-bold text-ink border-b-2 border-coconut cursor-pointer">
            Already submitted? Track your vacancy
          </button>
        </Reveal>
      </div>
    </section>
  );
};
