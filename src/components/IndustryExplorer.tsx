import React, { useMemo, useState } from 'react';
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import { ArrowRight, ArrowUpRight, Briefcase, Flame, MapPin, Search, Trophy, X } from 'lucide-react';
import { Job, JobCategory } from '../types';
import { CountUp } from './motion';

const EASE = [0.22, 1, 0.36, 1] as const;

type IconComp = React.ComponentType<{ className?: string; strokeWidth?: number }>;
type IconMap = Record<string, IconComp>;
type SortMode = 'jobs' | 'az';
type TileKind = 'hero' | 'wide' | 'normal';

interface IndustryExplorerProps {
  categories: JobCategory[];
  latestJobs: Job[];
  iconMap: IconMap;
  onNavigate: (path: string) => void;
}

/**
 * "Explore by industry" as a bento grid. The busiest industry gets a large ink tile with its
 * newest roles, the runner-up a wide orange tile, and the rest compact tiles with demand bars.
 */
export const IndustryExplorer: React.FC<IndustryExplorerProps> = ({ categories, latestJobs, iconMap, onNavigate }) => {
  const reduce = !!useReducedMotion();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortMode>('jobs');

  const maxJobs = useMemo(() => Math.max(1, ...categories.map((c) => c.job_count || 0)), [categories]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q ? categories.filter((c) => c.name.toLowerCase().includes(q)) : categories;
    return [...filtered].sort((a, b) =>
      sort === 'az'
        ? a.name.localeCompare(b.name)
        : (b.job_count || 0) - (a.job_count || 0) || a.name.localeCompare(b.name)
    );
  }, [categories, query, sort]);

  const featuredLayout = sort === 'jobs' && !query.trim();
  const kindFor = (i: number): TileKind => (featuredLayout ? (i === 0 ? 'hero' : i === 1 ? 'wide' : 'normal') : 'normal');

  const newestFor = (cat: JobCategory) =>
    latestJobs.filter((j) => j.category_id === cat.id || (cat.slug && j.category_slug === cat.slug)).slice(0, 2);

  const term = query.trim();

  return (
    <div>
      {/* Heading row */}
      <div className="border-t-[1.5px] border-ink pt-5 mb-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '0px 0px -10% 0px' }}
          transition={{ duration: 0.7, ease: EASE }}
        >
          <div className="text-xs font-bold uppercase tracking-[0.16em] text-coconut mb-2">
            Browse {categories.length} industries
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-ink">
            Explore by <span className="text-coconut">industry</span>
          </h2>
        </motion.div>

        <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
          <div className="relative sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Find an industry"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Find an industry"
              className="w-full text-sm pl-10 pr-10 py-3 bg-white border-[1.5px] border-slate-200 rounded-full focus:outline-none focus:border-ink transition-colors"
            />
            <AnimatePresence>
              {query && (
                <motion.button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQuery('')}
                  initial={{ opacity: 0, scale: 0.5, rotate: -90 }}
                  animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  exit={{ opacity: 0, scale: 0.5, rotate: 90 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-slate-100 hover:bg-ink hover:text-white text-slate-500 flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </motion.button>
              )}
            </AnimatePresence>
          </div>

          <LayoutGroup id="industry-sort">
            <div
              role="radiogroup"
              aria-label="Sort industries"
              className="inline-flex self-start sm:self-auto p-1 bg-white border-[1.5px] border-slate-200 rounded-full"
            >
              {(
                [
                  ['jobs', 'Most jobs'],
                  ['az', 'A-Z'],
                ] as const
              ).map(([value, label]) => {
                const on = sort === value;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setSort(value)}
                    className={`relative px-4 py-2 rounded-full text-[13px] font-bold transition-colors duration-300 cursor-pointer whitespace-nowrap ${
                      on ? 'text-white' : 'text-slate-500 hover:text-ink'
                    }`}
                  >
                    {on && (
                      <motion.span
                        layoutId="industry-sort-pill"
                        className="absolute inset-0 rounded-full bg-ink"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      />
                    )}
                    <span className="relative">{label}</span>
                  </button>
                );
              })}
            </div>
          </LayoutGroup>
        </div>
      </div>

      {/* Bento grid */}
      <LayoutGroup id="industry-bento">
        <motion.ul
          layout={!reduce}
          className="grid grid-cols-2 lg:grid-cols-4 auto-rows-[minmax(150px,auto)] gap-3 sm:gap-4"
          style={{ perspective: 1200 }}
        >
          <AnimatePresence mode="popLayout">
            {list.map((cat, i) => (
              <IndustryTile
                key={cat.id}
                category={cat}
                index={i}
                kind={kindFor(i)}
                Icon={iconMap[cat.icon || 'Briefcase'] || Briefcase}
                share={(cat.job_count || 0) / maxJobs}
                newest={kindFor(i) === 'hero' ? newestFor(cat) : []}
                onSelect={() => onNavigate(`/jobs?category=${cat.slug}`)}
                reduce={reduce}
              />
            ))}
          </AnimatePresence>
        </motion.ul>
      </LayoutGroup>

      <AnimatePresence>
        {list.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="py-14 text-center"
          >
            <p className="text-sm text-slate-500">No industry matches “{term}”.</p>
            <button
              type="button"
              onClick={() => onNavigate(`/jobs?q=${encodeURIComponent(term)}`)}
              className="group mt-4 inline-flex items-center gap-2 bg-ink hover:bg-coconut text-white text-sm font-bold px-5 py-2.5 rounded-full transition-colors cursor-pointer"
            >
              Search all jobs for it
              <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

/* ------------------------------------------------------------------ */

const IndustryTile: React.FC<{
  category: JobCategory;
  index: number;
  kind: TileKind;
  Icon: IconComp;
  share: number;
  newest: Job[];
  onSelect: () => void;
  reduce: boolean;
}> = ({ category, index, kind, Icon, share, newest, onSelect, reduce }) => {
  const count = category.job_count || 0;
  const isHero = kind === 'hero';
  const isWide = kind === 'wide';

  // Tilt + spotlight + icon parallax, all driven by the pointer.
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const tilt = isHero ? 5 : 8;
  const rotateX = useSpring(useTransform(py, [0, 1], [tilt, -tilt]), { stiffness: 220, damping: 20 });
  const rotateY = useSpring(useTransform(px, [0, 1], [-tilt, tilt]), { stiffness: 220, damping: 20 });
  const iconX = useSpring(useTransform(px, [0, 1], [-6, 6]), { stiffness: 200, damping: 18 });
  const iconY = useSpring(useTransform(py, [0, 1], [-6, 6]), { stiffness: 200, damping: 18 });

  const onMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    px.set(x);
    py.set(y);
    e.currentTarget.style.setProperty('--mx', `${x * 100}%`);
    e.currentTarget.style.setProperty('--my', `${y * 100}%`);
  };
  const onLeave = () => {
    px.set(0.5);
    py.set(0.5);
  };

  const span = isHero ? 'col-span-2 row-span-2' : isWide ? 'col-span-2' : '';
  const skin = isHero
    ? 'bg-ink text-white border-ink'
    : isWide
      ? 'bg-coconut text-white border-coconut'
      : 'bg-white text-ink border-slate-200 hover:border-ink';
  const spot = isHero || isWide ? 'rgba(255,255,255,0.16)' : 'rgba(240,127,31,0.22)';

  return (
    <motion.li
      layout={!reduce}
      className={span}
      initial={reduce ? false : { opacity: 0, rotateX: 28, y: 50 }}
      whileInView={{ opacity: 1, rotateX: 0, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -6% 0px' }}
      exit={reduce ? undefined : { opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
      transition={{ duration: 0.7, ease: EASE, delay: Math.min(index, 16) * 0.05 }}
      style={{ transformOrigin: '50% 100%', perspective: 900 }}
    >
      <motion.button
        type="button"
        onClick={onSelect}
        onPointerMove={reduce ? undefined : onMove}
        onPointerLeave={onLeave}
        whileTap={reduce ? undefined : { scale: 0.98 }}
        style={reduce ? undefined : { rotateX, rotateY, transformStyle: 'preserve-3d' }}
        className={`group relative w-full h-full min-h-[150px] text-left rounded-[22px] border-[1.5px] overflow-hidden cursor-pointer transition-[border-color,box-shadow] duration-300 hover:shadow-hard focus:outline-none focus-visible:ring-2 focus-visible:ring-coconut focus-visible:ring-offset-2 ${skin} ${
          isHero ? 'p-6 sm:p-7' : 'p-4 sm:p-5'
        }`}
      >
        {/* cursor spotlight */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
          style={{ background: `radial-gradient(240px circle at var(--mx, 50%) var(--my, 50%), ${spot}, transparent 65%)` }}
        />
        {/* faint watermark icon */}
        <span
          aria-hidden
          className={`pointer-events-none absolute -right-6 -bottom-6 transition-transform duration-700 ease-out group-hover:rotate-[18deg] group-hover:scale-110 ${
            isHero || isWide ? 'text-white/[0.08]' : 'text-ink/[0.04]'
          }`}
        >
          <Icon className={isHero ? 'w-56 h-56' : isWide ? 'w-40 h-40' : 'w-28 h-28'} strokeWidth={1.5} />
        </span>

        {isHero ? (
          <HeroBody category={category} Icon={Icon} count={count} newest={newest} iconX={iconX} iconY={iconY} />
        ) : isWide ? (
          <WideBody category={category} Icon={Icon} count={count} iconX={iconX} iconY={iconY} />
        ) : (
          <NormalBody
            category={category}
            Icon={Icon}
            count={count}
            share={share}
            index={index}
            iconX={iconX}
            iconY={iconY}
            reduce={reduce}
          />
        )}
      </motion.button>
    </motion.li>
  );
};

type MV = ReturnType<typeof useSpring>;

const IconBox: React.FC<{ Icon: IconComp; x: MV; y: MV; className: string; iconClass?: string }> = ({
  Icon,
  x,
  y,
  className,
  iconClass = 'w-[18px] h-[18px]',
}) => (
  <motion.span style={{ x, y, translateZ: 24 }} className={`relative flex items-center justify-center ${className}`}>
    <Icon className={iconClass} />
  </motion.span>
);

const HeroBody: React.FC<{
  category: JobCategory;
  Icon: IconComp;
  count: number;
  newest: Job[];
  iconX: MV;
  iconY: MV;
}> = ({ category, Icon, count, newest, iconX, iconY }) => (
  <span className="relative flex flex-col h-full min-h-[300px]">
    <span className="flex items-start justify-between gap-3">
      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-coconut">
        <Trophy className="w-3.5 h-3.5" /> Most vacancies
      </span>
      <IconBox Icon={Icon} x={iconX} y={iconY} className="w-12 h-12 rounded-2xl bg-coconut text-white" iconClass="w-6 h-6" />
    </span>

    <span className="mt-4 block font-display text-2xl sm:text-3xl font-bold leading-tight tracking-tight">
      {category.name}
    </span>
    <span className="mt-3 flex items-end gap-2">
      <CountUp to={count} className="font-display text-6xl sm:text-7xl font-extrabold leading-none text-white" />
      <span className="pb-2 text-sm text-slate-400">open roles</span>
    </span>

    <span className="mt-auto pt-6 block space-y-2">
      {newest.length > 0 ? (
        newest.map((j) => (
          <span key={j.id} className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.06] border border-white/10 px-3.5 py-2.5">
            <span className="min-w-0">
              <span className="block text-sm font-bold truncate">{j.title}</span>
              <span className="flex items-center gap-1 text-[11px] text-slate-400 truncate">
                <MapPin className="w-3 h-3 text-coconut shrink-0" />
                {j.is_all_island ? 'All island' : j.location_name || 'Sri Lanka'}
              </span>
            </span>
            <ArrowUpRight className="w-4 h-4 shrink-0 text-coconut" />
          </span>
        ))
      ) : (
        <span className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.06] border border-white/10 px-3.5 py-3 text-sm font-bold">
          See the newest {category.name} roles
          <ArrowUpRight className="w-4 h-4 shrink-0 text-coconut" />
        </span>
      )}
    </span>
  </span>
);

const WideBody: React.FC<{ category: JobCategory; Icon: IconComp; count: number; iconX: MV; iconY: MV }> = ({
  category,
  Icon,
  count,
  iconX,
  iconY,
}) => (
  <span className="relative flex h-full items-end justify-between gap-4">
    <span className="flex flex-col h-full justify-between gap-4 min-w-0">
      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-white/85">
        <Flame className="w-3.5 h-3.5" /> Hiring fast
      </span>
      <span className="block font-display text-xl sm:text-2xl font-bold leading-tight tracking-tight">{category.name}</span>
    </span>
    <span className="flex flex-col items-end justify-between h-full gap-3 shrink-0">
      <IconBox Icon={Icon} x={iconX} y={iconY} className="w-11 h-11 rounded-2xl bg-white text-coconut" iconClass="w-5 h-5" />
      <span className="text-right">
        <CountUp to={count} className="block font-display text-4xl sm:text-5xl font-extrabold leading-none" />
        <span className="text-xs font-semibold text-white/80">open</span>
      </span>
    </span>
  </span>
);

const NormalBody: React.FC<{
  category: JobCategory;
  Icon: IconComp;
  count: number;
  share: number;
  index: number;
  iconX: MV;
  iconY: MV;
  reduce: boolean;
}> = ({ category, Icon, count, share, index, iconX, iconY, reduce }) => (
  <span className="relative flex flex-col h-full justify-between gap-4">
    <span className="flex items-start justify-between gap-2">
      <IconBox
        Icon={Icon}
        x={iconX}
        y={iconY}
        className="w-10 h-10 rounded-xl bg-slate-100 text-ink transition-colors duration-300 group-hover:bg-coconut group-hover:text-white"
      />
      <span className="text-right">
        <CountUp to={count} className="block font-display text-2xl sm:text-3xl font-extrabold leading-none text-ink" />
        <span className="text-[11px] font-semibold text-slate-400">open</span>
      </span>
    </span>
    <span className="block">
      <span className="flex items-center gap-1">
        <span className="text-[13px] sm:text-sm font-bold leading-tight line-clamp-2">{category.name}</span>
        <ArrowRight className="w-3.5 h-3.5 shrink-0 text-coconut opacity-0 -translate-x-1 transition-all duration-300 group-hover:opacity-100 group-hover:translate-x-0" />
      </span>
      <span className="mt-2.5 block h-[3px] rounded-full bg-slate-100 overflow-hidden">
        <motion.span
          className="block h-full rounded-full bg-coconut origin-left"
          initial={reduce ? false : { scaleX: 0 }}
          whileInView={{ scaleX: count > 0 ? Math.max(0.05, share) : 0.03 }}
          viewport={{ once: true }}
          transition={{ duration: 1.1, ease: EASE, delay: 0.3 + Math.min(index, 16) * 0.04 }}
        />
      </span>
    </span>
  </span>
);
