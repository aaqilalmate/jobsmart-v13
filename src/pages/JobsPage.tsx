import React, { useState, useEffect } from 'react';
import { Search, MapPin, Filter, X, ChevronLeft, ChevronRight, Briefcase, RefreshCw, SlidersHorizontal, Banknote, Check } from 'lucide-react';
import { Job, JobCategory, Location } from '../types';
import { JobCard } from '../components/JobCard';
import { apiClient } from '../lib/api';
import { motion, AnimatePresence, useReducedMotion, LayoutGroup } from 'motion/react';
import { MaskLines } from '../components/motion';
import { BreathingGlow, Eyebrow, SweepButton, TweenNumber, useScrolledPast } from '../components/PageKit';
import { INITIAL_CATEGORIES, SRI_LANKA_DISTRICTS } from '../data/sriLankanData';

interface JobsPageProps {
  initialSearch?: string;
  initialCategory?: string;
  initialLocation?: string;
  initialWorkplace?: string;
  initialEmployment?: string;
  initialFeatured?: string;
  onSelectJob: (slug: string) => void;
  onNavigate: (path: string) => void;
}

export const JobsPage: React.FC<JobsPageProps> = ({
  initialSearch = '',
  initialCategory = 'all',
  initialLocation = 'all',
  initialWorkplace = 'all',
  initialEmployment = 'all',
  initialFeatured = '',
  onSelectJob,
  onNavigate,
}) => {
  const reduceMotion = useReducedMotion();
  const barSolid = useScrolledPast(220);
  const [q, setQ] = useState(initialSearch);
  const [category, setCategory] = useState(initialCategory);
  const [location, setLocation] = useState(initialLocation);
  const [workplace, setWorkplace] = useState(initialWorkplace);
  const [employment, setEmployment] = useState(initialEmployment);
  const [featuredOnly, setFeaturedOnly] = useState(initialFeatured === '1' || initialFeatured === 'true');
  
  // Salary filters
  const [minSalary, setMinSalary] = useState<string>('');
  const [includeNegotiable, setIncludeNegotiable] = useState<boolean>(true);

  const [sort, setSort] = useState<'newest' | 'salary_high' | 'oldest'>('newest');
  const [page, setPage] = useState(1);

  const [jobs, setJobs] = useState<Job[]>([]);
  const [categories, setCategories] = useState<JobCategory[]>(INITIAL_CATEGORIES);
  const [locations, setLocations] = useState<Location[]>(SRI_LANKA_DISTRICTS);
  const [total, setTotal] = useState(0);
  const [totalAvailablePublicJobs, setTotalAvailablePublicJobs] = useState<number | null>(null);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  useEffect(() => {
    setQ(initialSearch);
    setCategory(initialCategory);
    setLocation(initialLocation);
    setWorkplace(initialWorkplace);
    setEmployment(initialEmployment);
    setFeaturedOnly(initialFeatured === '1' || initialFeatured === 'true');
    setPage(1);
  }, [initialSearch, initialCategory, initialLocation, initialWorkplace, initialEmployment, initialFeatured]);

  useEffect(() => {
    async function loadMeta() {
      try {
        const [catsRes, locsRes, allPublicRes] = await Promise.allSettled([
          apiClient.getCategories(),
          apiClient.getLocations(),
          apiClient.getJobs({ limit: 1 }),
        ]);
        if (catsRes.status === 'fulfilled' && catsRes.value && catsRes.value.length > 0) {
          setCategories(catsRes.value);
        }
        if (locsRes.status === 'fulfilled' && locsRes.value && locsRes.value.length > 0) {
          setLocations(locsRes.value);
        }
        if (allPublicRes.status === 'fulfilled' && allPublicRes.value?.pagination) {
          setTotalAvailablePublicJobs(allPublicRes.value.pagination.total);
        }
      } catch (err) {
        console.error('Failed to load filter metadata:', err);
      }
    }
    loadMeta();
  }, []);

  useEffect(() => {
    async function fetchJobs() {
      setLoading(true);
      setLoadError(null);
      try {
        const salaryVal = minSalary ? parseInt(minSalary.replace(/[^0-9]/g, ''), 10) : 0;
        const res = await apiClient.getJobs({
          q,
          category,
          location,
          workplace_type: workplace,
          employment_type: employment,
          featured: featuredOnly ? '1' : undefined,
          min_salary: salaryVal > 0 ? salaryVal : undefined,
          include_negotiable: includeNegotiable,
          page,
          limit: 12,
        });

        // Apply sorting
        let sortedJobs = [...res.jobs];
        if (sort === 'salary_high') {
          sortedJobs.sort((a, b) => (b.salary_max || b.salary_min || 0) - (a.salary_max || a.salary_min || 0));
        } else if (sort === 'oldest') {
          sortedJobs.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
        }

        setJobs(sortedJobs);
        setTotal(res.pagination.total);
        setTotalPages(res.pagination.totalPages);
      } catch (err: any) {
        console.error('Failed to fetch jobs:', err);
        setLoadError(err?.message || 'Unable to fetch job vacancies right now. Please try again.');
      } finally {
        setLoading(false);
      }
    }
    fetchJobs();
  }, [q, category, location, workplace, employment, featuredOnly, minSalary, includeNegotiable, sort, page, reloadNonce]);

  // Record deduplicated search term in analytics when user searches keywords or filters
  useEffect(() => {
    const cleanQ = q.trim();
    if (!cleanQ && category === 'all' && location === 'all') return;
    if (cleanQ && cleanQ.length < 2) return;
    const timer = setTimeout(() => {
      apiClient.recordSearchTerm(cleanQ, category, location);
    }, 800);
    return () => clearTimeout(timer);
  }, [q, category, location]);

  const handleClearFilters = () => {
    setQ('');
    setCategory('all');
    setLocation('all');
    setWorkplace('all');
    setEmployment('all');
    setFeaturedOnly(false);
    setMinSalary('');
    setIncludeNegotiable(true);
    setPage(1);
  };

  const hasActiveFilters =
    q !== '' ||
    category !== 'all' ||
    location !== 'all' ||
    workplace !== 'all' ||
    employment !== 'all' ||
    featuredOnly ||
    minSalary !== '';

  const FilterSidebar = () => (
    <div className="space-y-6">
      
      {/* Search Header inside sidebar for mobile */}
      <div className="flex items-center justify-between pb-4 border-b border-slate-200">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <Filter className="w-4 h-4 text-blue-700" />
          <span>Filters</span>
          {hasActiveFilters && (
            <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
          )}
        </div>
        {hasActiveFilters && (
          <button
            onClick={handleClearFilters}
            className="text-xs font-semibold text-blue-700 hover:text-blue-800 transition-colors"
          >
            Reset all
          </button>
        )}
      </div>

      {/* SALARY FILTER SECTION */}
      <div className="space-y-3 pb-6 border-b border-slate-200">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-900">
          <Banknote className="w-4 h-4 text-emerald-600" />
          <span>Salary (LKR / Month)</span>
        </div>

        <div>
          <label className="text-[11px] font-medium text-slate-500 mb-1 block">
            Minimum Salary (Rs.)
          </label>
          <div className="relative">
            <span className="absolute left-3 top-2.5 text-xs font-semibold text-slate-400">Rs.</span>
            <input
              type="text"
              placeholder="e.g. 100,000"
              value={minSalary}
              onChange={(e) => {
                const numeric = e.target.value.replace(/[^0-9]/g, '');
                setMinSalary(numeric);
                setPage(1);
              }}
              className="w-full pl-9 pr-3 py-2 text-xs font-semibold bg-white border-[1.5px] border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
            />
          </div>
        </div>

        {/* Quick Salary Chips */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {['50000', '100000', '200000', '350000'].map((val) => {
            const isSelected = minSalary === val;
            return (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setMinSalary(isSelected ? '' : val);
                  setPage(1);
                }}
                className={`text-[11px] px-2.5 py-1 rounded-full font-bold border-[1.5px] transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-ink text-white border-ink'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-ink'
                }`}
              >
                Rs. {parseInt(val, 10).toLocaleString()}+
              </button>
            );
          })}
        </div>

        {/* Negotiable Salary Tick Box */}
        <label className="flex items-start gap-2 pt-1 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includeNegotiable}
            onChange={(e) => {
              setIncludeNegotiable(e.target.checked);
              setPage(1);
            }}
            className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500 mt-0.5"
          />
          <span className="text-xs text-slate-700 font-medium">
            Include Negotiable / Open Salary
            <span className="block text-[10px] text-slate-400 font-normal">
              Shows vacancies with salary to be decided during interview
            </span>
          </span>
        </label>
      </div>

      {/* DISTRICT FILTER (All 25 Sri Lankan Districts) */}
      <div className="space-y-3 pb-6 border-b border-slate-200">
        <label className="text-xs font-bold uppercase tracking-wider text-slate-900 block">
          District (All 25 Districts)
        </label>
        <select
          value={location}
          onChange={(e) => {
            setLocation(e.target.value);
            setPage(1);
          }}
          className="w-full text-xs font-medium bg-white border-[1.5px] border-slate-200 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
        >
          <option value="all">All 25 Districts (Island-wide)</option>
          {locations.map((loc) => (
            <option key={loc.id} value={loc.slug}>
              {loc.name} ({loc.province.replace(' Province', '')})
            </option>
          ))}
        </select>
      </div>

      {/* INDUSTRY CATEGORY */}
      <div className="space-y-3 pb-6 border-b border-slate-200">
        <label className="text-xs font-bold uppercase tracking-wider text-slate-900 block">
          Industry & Field
        </label>
        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
          className="w-full text-xs font-medium bg-white border-[1.5px] border-slate-200 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
        >
          <option value="all">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.slug}>
              {cat.name}
            </option>
          ))}
        </select>
      </div>

      {/* EMPLOYMENT TYPE */}
      <div className="space-y-3 pb-6 border-b border-slate-200">
        <label className="text-xs font-bold uppercase tracking-wider text-slate-900 block">
          Employment Type
        </label>
        <div className="space-y-2">
          {['all', 'Full-Time', 'Part-Time', 'Contract', 'Internship'].map((type) => (
            <label key={type} className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-700">
              <input
                type="radio"
                name="employment_type"
                value={type}
                checked={employment === type}
                onChange={() => {
                  setEmployment(type);
                  setPage(1);
                }}
                className="w-3.5 h-3.5 text-blue-600 focus:ring-blue-500 border-slate-300"
              />
              <span>{type === 'all' ? 'Any Type' : type}</span>
            </label>
          ))}
        </div>
      </div>

      {/* WORKPLACE MODE */}
      <div className="space-y-3 pb-6 border-b border-slate-200">
        <label className="text-xs font-bold uppercase tracking-wider text-slate-900 block">
          Workplace Mode
        </label>
        <div className="space-y-2">
          {['all', 'On-site', 'Hybrid', 'Remote'].map((mode) => (
            <label key={mode} className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-700">
              <input
                type="radio"
                name="workplace_type"
                value={mode}
                checked={workplace === mode}
                onChange={() => {
                  setWorkplace(mode);
                  setPage(1);
                }}
                className="w-3.5 h-3.5 text-blue-600 focus:ring-blue-500 border-slate-300"
              />
              <span>{mode === 'all' ? 'Any Mode' : mode}</span>
            </label>
          ))}
        </div>
      </div>

      {/* FEATURED ONLY */}
      <div className="pt-1">
        <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-700 select-none">
          <input
            type="checkbox"
            checked={featuredOnly}
            onChange={(e) => {
              setFeaturedOnly(e.target.checked);
              setPage(1);
            }}
            className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
          />
          <span>Priority Featured Vacancies Only</span>
        </label>
      </div>

    </div>
  );

  const liveCount = totalAvailablePublicJobs !== null ? totalAvailablePublicJobs : total;

  const activeBadges: { key: string; label: string; tone?: 'leaf'; clear: () => void }[] = [];
  if (q) activeBadges.push({ key: 'q', label: `"${q}"`, clear: () => setQ('') });
  if (location !== 'all')
    activeBadges.push({ key: 'loc', label: locations.find((l) => l.slug === location)?.name || location, clear: () => setLocation('all') });
  if (category !== 'all')
    activeBadges.push({ key: 'cat', label: categories.find((c) => c.slug === category)?.name || category, clear: () => setCategory('all') });
  if (employment !== 'all') activeBadges.push({ key: 'emp', label: employment, clear: () => setEmployment('all') });
  if (workplace !== 'all') activeBadges.push({ key: 'wp', label: workplace, clear: () => setWorkplace('all') });
  if (featuredOnly) activeBadges.push({ key: 'feat', label: 'Featured only', clear: () => setFeaturedOnly(false) });
  if (minSalary)
    activeBadges.push({ key: 'sal', label: `Rs. ${parseInt(minSalary, 10).toLocaleString()}+`, tone: 'leaf', clear: () => setMinSalary('') });

  const chipBase =
    'relative shrink-0 px-3.5 py-2 rounded-full text-xs font-bold border-[1.5px] transition-colors flex items-center gap-1.5 cursor-pointer';

  return (
    <div className="relative">
      {/* HERO */}
      <section className="relative overflow-hidden">
        <BreathingGlow />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="min-w-0">
              <Eyebrow>All vacancies</Eyebrow>
              <h1 className="mt-4 text-[clamp(34px,6.2vw,76px)] leading-[1.02] font-extrabold text-ink">
                <MaskLines lines={['Find job vacancies', 'in Sri Lanka.']} lineClassName={['', 'text-coconut']} />
              </h1>
              <motion.p
                className="mt-4 max-w-2xl text-base sm:text-lg text-slate-600 leading-relaxed"
                initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: 0.3 }}
              >
                Verified openings across all 25 districts. Filter by location, industry or salary.
              </motion.p>
            </div>
            <motion.div
              className="self-start lg:self-end shrink-0 rounded-[22px] border-[1.5px] border-ink bg-white px-5 py-3 sm:py-4 shadow-hard flex sm:flex-col items-center sm:items-start gap-4 sm:gap-0"
              initial={reduceMotion ? false : { opacity: 0, y: 16, rotate: -2 }}
              animate={{ opacity: 1, y: 0, rotate: 0 }}
              transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1], delay: 0.35 }}
            >
              <div className="font-display text-3xl sm:text-4xl font-extrabold text-ink sm:mt-1 order-first sm:order-none">
                <TweenNumber value={liveCount} />
              </div>
              <div className="sm:contents">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-leaf sm:-order-1">
                  <span className="live-dot" /> Live now
                </div>
                <div className="text-xs font-semibold text-slate-500">public {liveCount === 1 ? 'job' : 'jobs'} open today</div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* STICKY SEARCH BAR — turns solid once you scroll */}
      <div
        className={`sticky top-14 md:top-[60px] z-30 transition-[background-color,box-shadow,border-color] duration-300 border-b ${
          barSolid ? 'bg-white/90 backdrop-blur-md border-slate-200 shadow-[0_8px_24px_-16px_rgba(10,26,58,0.35)]' : 'bg-transparent border-transparent'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
          <div
            className={`bg-white rounded-full border-[1.5px] grid grid-cols-[1fr_auto] items-center gap-2 pl-4 pr-1.5 py-1.5 transition-colors ${
              barSolid ? 'border-slate-200' : 'border-ink shadow-hard'
            }`}
          >
            <div className="relative flex items-center min-w-0">
              <Search className="w-5 h-5 text-coconut absolute left-0 pointer-events-none" />
              <input
                type="text"
                placeholder="Search jobs, companies, skills…"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                style={{ boxShadow: 'none' }}
                className="w-full pl-8 pr-2 py-2 text-sm font-semibold text-ink placeholder-slate-400 bg-transparent border-0 focus:outline-none"
              />
              <AnimatePresence>
                {q && (
                  <motion.button
                    initial={{ opacity: 0, scale: 0.6 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.6 }}
                    onClick={() => setQ('')}
                    aria-label="Clear search"
                    className="p-1 rounded-full text-slate-400 hover:text-ink hover:bg-slate-100 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </motion.button>
                )}
              </AnimatePresence>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setMobileFilterOpen(true)}
                className="lg:hidden relative inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-ink cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Filters</span>
                {hasActiveFilters && <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-coconut ring-2 ring-white" />}
              </button>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as any)}
                aria-label="Sort vacancies"
                className="w-[112px] sm:w-auto text-xs font-bold text-white bg-ink border-0 rounded-full pl-3.5 pr-8 py-2 focus:outline-none cursor-pointer appearance-none bg-no-repeat bg-[right_0.7rem_center] bg-[length:12px] bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22white%22 stroke-width=%223%22><path d=%22M6 9l6 6 6-6%22/></svg>')]"
              >
                <option value="newest">Newest</option>
                <option value="salary_high">Highest salary</option>
                <option value="oldest">Oldest</option>
              </select>
            </div>
          </div>

          {/* CATEGORY CHIPS with sliding active pill */}
          {categories.length > 0 && (
            <LayoutGroup id="jobs-cats">
              <div className="mt-3 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
                {[{ id: '__all', slug: 'all', name: 'All industries', job_count: undefined as number | undefined }, ...categories].map((cat) => {
                  const isAll = cat.slug === 'all';
                  const isSelected = isAll ? category === 'all' : category === cat.slug || category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setCategory(isAll || isSelected ? 'all' : cat.slug);
                        setPage(1);
                      }}
                      className={`${chipBase} ${
                        isSelected ? 'text-white border-ink' : 'bg-white text-slate-600 border-slate-200 hover:border-ink hover:text-ink'
                      }`}
                    >
                      {isSelected && (
                        <motion.span
                          layoutId="cat-pill"
                          className="absolute inset-0 rounded-full bg-ink"
                          transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                        />
                      )}
                      <span className="relative">{cat.name}</span>
                      {!isAll && cat.job_count !== undefined && cat.job_count > 0 && (
                        <span
                          className={`relative text-[10px] tabular-nums px-1.5 rounded-full ${
                            isSelected ? 'bg-coconut text-white' : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {cat.job_count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </LayoutGroup>
          )}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-14">
        {/* ACTIVE FILTER BADGES */}
        <AnimatePresence initial={false}>
          {hasActiveFilters && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="flex flex-wrap items-center gap-2 pb-5 text-xs">
                <span className="text-slate-400 text-[11px] font-bold uppercase tracking-wider">Active</span>
                <AnimatePresence mode="popLayout">
                  {activeBadges.map((b) => (
                    <motion.button
                      key={b.key}
                      layout
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      transition={{ duration: 0.2 }}
                      onClick={b.clear}
                      className={`group inline-flex items-center gap-1.5 pl-3 pr-2 py-1.5 rounded-full font-bold border-[1.5px] cursor-pointer ${
                        b.tone === 'leaf' ? 'bg-emerald-50 text-leaf border-emerald-200' : 'bg-coconut-soft text-blue-800 border-blue-200'
                      }`}
                    >
                      {b.label}
                      <X className="w-3 h-3 transition-transform group-hover:rotate-90" />
                    </motion.button>
                  ))}
                </AnimatePresence>
                <button
                  onClick={handleClearFilters}
                  className="text-[11px] font-bold text-ink border-b-2 border-coconut ml-1 cursor-pointer"
                >
                  Clear all
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* MAIN TWO-COLUMN LAYOUT */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* DESKTOP SIDEBAR */}
          <aside className="hidden lg:block lg:col-span-3 bg-white p-6 rounded-[22px] border-[1.5px] border-slate-200 sticky top-[200px] max-h-[calc(100vh-220px)] overflow-y-auto no-scrollbar">
            <FilterSidebar />
          </aside>

          {/* RESULTS GRID */}
          <section className="lg:col-span-9 space-y-6" aria-live="polite">
            <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
              <span>
                Showing <strong className="text-ink">{jobs.length}</strong> of{' '}
                <TweenNumber value={total} className="font-display font-extrabold text-ink text-sm" /> vacancies
              </span>
              {totalPages > 1 && (
                <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200">
                  Page {page} / {totalPages}
                </span>
              )}
            </div>

            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div key={i} className="h-48 rounded-[22px] border-[1.5px] border-slate-200 bg-white p-5 space-y-3 overflow-hidden relative">
                    <div className="h-4 w-2/3 rounded-full bg-slate-100" />
                    <div className="h-3 w-1/2 rounded-full bg-slate-100" />
                    <div className="h-3 w-1/3 rounded-full bg-slate-100" />
                    <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.4s_infinite] bg-gradient-to-r from-transparent via-white/70 to-transparent" />
                  </div>
                ))}
              </div>
            ) : loadError ? (
              <div className="text-center py-14 bg-red-50 rounded-[22px] border-[1.5px] border-red-200 p-8 space-y-3">
                <Briefcase className="w-12 h-12 text-red-400 mx-auto" />
                <h3 className="text-base font-bold text-red-900">Unable to load job vacancies</h3>
                <p className="text-xs text-red-700 max-w-md mx-auto">{loadError}</p>
                <button
                  type="button"
                  onClick={() => setReloadNonce((n) => n + 1)}
                  className="mt-2 inline-flex items-center gap-2 text-xs font-bold bg-red-600 text-white px-4 py-2 rounded-full hover:bg-red-700 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry</span>
                </button>
              </div>
            ) : jobs.length > 0 ? (
              <motion.div layout={!reduceMotion} className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <AnimatePresence mode="popLayout" initial={true}>
                  {jobs.map((job, idx) => (
                    <motion.div
                      key={job.id}
                      layout={!reduceMotion}
                      initial={reduceMotion ? false : { opacity: 0, y: 18, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}
                      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1], delay: Math.min(idx, 8) * 0.04 }}
                    >
                      <JobCard job={job} onSelect={onSelectJob} />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </motion.div>
            ) : (
              <motion.div
                initial={reduceMotion ? false : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                className="text-center py-14 bg-white rounded-[22px] border-[1.5px] border-dashed border-slate-300 p-8"
              >
                <div className="relative w-24 h-24 mx-auto mb-5">
                  <motion.div
                    className="absolute inset-0 rounded-full bg-coconut-soft"
                    animate={reduceMotion ? undefined : { scale: [1, 1.08, 1] }}
                    transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                  />
                  <motion.div
                    className="absolute inset-0 flex items-center justify-center"
                    animate={reduceMotion ? undefined : { rotate: [-8, 8, -8], x: [-4, 4, -4] }}
                    transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                  >
                    <Search className="w-10 h-10 text-coconut" strokeWidth={2.5} />
                  </motion.div>
                </div>
                <h3 className="font-display text-xl font-bold text-ink">
                  {total === 0 && !hasActiveFilters ? 'No jobs published yet' : 'Nothing matches — yet'}
                </h3>
                <p className="text-sm text-slate-500 max-w-sm mx-auto mt-2">
                  {total === 0 && !hasActiveFilters
                    ? 'Please check back soon for new opportunities.'
                    : 'Try a broader keyword, another district, or a lower minimum salary.'}
                </p>
                {hasActiveFilters && (
                  <SweepButton onClick={handleClearFilters} className="mt-5" icon={<RefreshCw className="w-4 h-4" />}>
                    Reset all filters
                  </SweepButton>
                )}
              </motion.div>
            )}

            {/* PAGINATION */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-6">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  aria-label="Previous page"
                  className="w-9 h-9 inline-flex items-center justify-center rounded-full border-[1.5px] border-slate-200 bg-white text-ink disabled:opacity-40 disabled:cursor-not-allowed hover:border-ink cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <LayoutGroup id="jobs-pages">
                  <div className="flex items-center gap-1 text-xs font-bold overflow-x-auto no-scrollbar max-w-[60vw]">
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                      <button
                        key={p}
                        onClick={() => setPage(p)}
                        className={`relative shrink-0 w-9 h-9 rounded-full cursor-pointer ${
                          page === p ? 'text-white' : 'text-slate-600 hover:bg-white'
                        }`}
                      >
                        {page === p && (
                          <motion.span
                            layoutId="page-pill"
                            className="absolute inset-0 rounded-full bg-ink"
                            transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                          />
                        )}
                        <span className="relative">{p}</span>
                      </button>
                    ))}
                  </div>
                </LayoutGroup>

                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  aria-label="Next page"
                  className="w-9 h-9 inline-flex items-center justify-center rounded-full border-[1.5px] border-slate-200 bg-white text-ink disabled:opacity-40 disabled:cursor-not-allowed hover:border-ink cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* MOBILE / TABLET FILTER DRAWER */}
      <AnimatePresence>
        {mobileFilterOpen && (
          <motion.div
            className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex justify-end lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileFilterOpen(false)}
          >
            <motion.div
              className="w-full max-w-sm bg-white h-full p-6 shadow-2xl flex flex-col rounded-l-[22px]"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 34 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <h3 className="font-display text-base font-bold text-ink">Filter vacancies</h3>
                <button
                  onClick={() => setMobileFilterOpen(false)}
                  aria-label="Close filters"
                  className="p-1.5 rounded-full text-slate-500 hover:text-ink hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="overflow-y-auto flex-1 py-5 pr-1">
                <FilterSidebar />
              </div>
              <div className="pt-4 border-t border-slate-200">
                <SweepButton onClick={() => setMobileFilterOpen(false)} className="w-full">
                  Show {total.toLocaleString()} results
                </SweepButton>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
