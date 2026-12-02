import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import { ArrowRight, ArrowUpRight, MapPin, MessageCircle, Sparkles } from 'lucide-react';
import { Job } from '../types';

const EASE = [0.22, 1, 0.36, 1] as const;
const CYCLE_MS = 3800;
const VISIBLE_BEHIND = 2;

interface HeroLiveDeckProps {
  jobs: Job[];
  onSelectJob: (slug: string) => void;
  onSeeAll: () => void;
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

export const timeSincePosted = (job: Job, now = Date.now()): string => {
  const raw = job.published_at || job.created_at;
  const t = raw ? new Date(raw).getTime() : NaN;
  if (!Number.isFinite(t)) return 'Just posted';
  const mins = Math.max(0, Math.floor((now - t) / 60000));
  if (mins < 5) return 'Just posted';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  return `${days} days ago`;
};

const shortLkr = (n: number) => (n >= 1000 ? `${Math.round(n / 1000)}k` : `${n}`);

const salaryText = (job: Job): string | null => {
  if (!job.salary_visible) return null;
  if (job.salary_label && job.salary_label.trim()) return job.salary_label.trim();
  const { salary_min: min, salary_max: max } = job;
  if (min && max) return `LKR ${shortLkr(min)} to ${shortLkr(max)}`;
  if (min) return `From LKR ${shortLkr(min)}`;
  if (max) return `Up to LKR ${shortLkr(max)}`;
  return null;
};

const locationText = (job: Job) =>
  job.is_all_island ? 'All island' : job.location_name || job.city || 'Sri Lanka';

/* ------------------------------------------------------------------ */

/**
 * Hero "live board": a small deck of the newest real vacancies. The front card flicks away
 * every few seconds and the next one steps forward. Hover pauses it and tilts the deck.
 */
export const HeroLiveDeck: React.FC<HeroLiveDeckProps> = ({ jobs, onSelectJob, onSeeAll }) => {
  const reduce = !!useReducedMotion();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [cycleKey, setCycleKey] = useState(0); // restarts the timer bar
  const count = jobs.length;

  const goTo = useCallback(
    (i: number) => {
      if (count === 0) return;
      setActive(((i % count) + count) % count);
      setCycleKey((k) => k + 1);
    },
    [count]
  );

  // Auto-advance.
  useEffect(() => {
    if (reduce || paused || count < 2) return;
    const t = setTimeout(() => goTo(active + 1), CYCLE_MS);
    return () => clearTimeout(t);
  }, [active, paused, reduce, count, goTo, cycleKey]);

  // Keep the index valid if the job list changes.
  useEffect(() => {
    if (active >= count && count > 0) setActive(0);
  }, [count, active]);

  // Tilt + glow that follow the pointer.
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const rotateX = useSpring(useTransform(py, [0, 1], [8, -8]), { stiffness: 180, damping: 18 });
  const rotateY = useSpring(useTransform(px, [0, 1], [-9, 9]), { stiffness: 180, damping: 18 });
  const glowX = useTransform(px, (v) => `${v * 100}%`);
  const glowY = useTransform(py, (v) => `${v * 100}%`);

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reduce) return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width);
    py.set((e.clientY - r.top) / r.height);
  };
  const onEnter = () => {
    setPaused(true);
    setCycleKey((k) => k + 1);
  };
  const onLeave = () => {
    px.set(0.5);
    py.set(0.5);
    setPaused(false);
    setCycleKey((k) => k + 1);
  };

  // Loading skeleton while jobs arrive.
  if (count === 0) {
    return (
      <div className="relative h-[330px]">
        <div className="h-4 w-28 rounded-full bg-slate-200/70 animate-pulse" />
        <div className="mt-6 h-[214px] rounded-[22px] bg-white border-[1.5px] border-slate-200 animate-pulse" />
      </div>
    );
  }

  const stack = Array.from({ length: Math.min(count, VISIBLE_BEHIND + 1) }, (_, depth) => ({
    job: jobs[(active + depth) % count],
    depth,
  }));

  return (
    <div className="relative select-none">
      {/* Header row */}
      <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.16em]">
        <span className="inline-flex items-center gap-2 text-ink">
          <span className="live-dot" />
          Live board
        </span>
        <span className="inline-flex items-center gap-1 text-slate-400 tabular-nums">
          <span className="relative inline-flex overflow-hidden h-[1.2em] text-ink">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={active}
                initial={reduce ? false : { y: '100%', opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={reduce ? undefined : { y: '-100%', opacity: 0 }}
                transition={{ duration: 0.35, ease: EASE }}
                className="block"
              >
                {String(active + 1).padStart(2, '0')}
              </motion.span>
            </AnimatePresence>
          </span>
          / {String(count).padStart(2, '0')}
        </span>
      </div>

      {/* Deck */}
      <div
        className="relative mt-6 h-[282px]"
        style={{ perspective: 1100 }}
        onPointerEnter={onEnter}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
      >
        <motion.div
          className="relative w-full h-full"
          style={reduce ? undefined : { rotateX, rotateY, transformStyle: 'preserve-3d' }}
        >
          {/* pointer glow */}
          {!reduce && (
            <motion.span
              aria-hidden
              className="pointer-events-none absolute -inset-10 z-0 transition-opacity duration-300"
              style={{
                opacity: paused ? 1 : 0,
                background: 'radial-gradient(220px circle at var(--gx) var(--gy), rgba(240,127,31,0.28), transparent 70%)',
                ['--gx' as string]: glowX,
                ['--gy' as string]: glowY,
              }}
            />
          )}

          <AnimatePresence initial={false}>
            {stack
              .slice()
              .reverse()
              .map(({ job, depth }) => (
                <DeckCard
                  key={job.id}
                  job={job}
                  depth={depth}
                  reduce={reduce}
                  cycleKey={cycleKey}
                  paused={paused || count < 2}
                  onOpen={() => onSelectJob(job.slug)}
                  onBringForward={() => goTo(active + depth)}
                />
              ))}
          </AnimatePresence>
        </motion.div>
      </div>

      {/* Dots + see all */}
      <div className="mt-5 flex items-center justify-between gap-4">
        <LayoutGroup id="deck-dots">
          <div className="flex items-center gap-1.5" role="tablist" aria-label="Choose a vacancy">
            {jobs.map((j, i) => (
              <button
                key={j.id}
                type="button"
                role="tab"
                aria-selected={i === active}
                aria-label={`Show ${j.title}`}
                onClick={() => goTo(i)}
                className="relative h-2 w-2 rounded-full bg-slate-300 hover:bg-slate-400 transition-colors cursor-pointer"
                style={{ width: i === active ? 22 : 8, transition: 'width 0.35s cubic-bezier(0.22,1,0.36,1)' }}
              >
                {i === active && (
                  <motion.span
                    layoutId="deck-dot"
                    className="absolute inset-0 rounded-full bg-ink"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
              </button>
            ))}
          </div>
        </LayoutGroup>
        <button
          type="button"
          onClick={onSeeAll}
          className="group inline-flex items-center gap-1.5 text-sm font-bold text-ink cursor-pointer"
        >
          <span className="border-b-2 border-coconut pb-0.5">See all</span>
          <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
        </button>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */

const DeckCard: React.FC<{
  job: Job;
  depth: number;
  reduce: boolean;
  cycleKey: number;
  paused: boolean;
  onOpen: () => void;
  onBringForward: () => void;
}> = ({ job, depth, reduce, cycleKey, paused, onOpen, onBringForward }) => {
  const isFront = depth === 0;
  const salary = salaryText(job);
  const initial = (job.company_name || job.title || '?').trim().charAt(0).toUpperCase();
  const [logoFailed, setLogoFailed] = useState(false);
  const posted = useRef(timeSincePosted(job)).current;

  return (
    <motion.div
      className="absolute inset-x-0 top-8"
      style={{ zIndex: 10 - depth, transformOrigin: '50% 0%' }}
      initial={reduce ? false : { y: 70, scale: 0.82, opacity: 0 }}
      animate={{
        y: -depth * 16,
        scale: 1 - depth * 0.06,
        opacity: isFront ? 1 : depth === 1 ? 0.75 : 0.45,
        filter: isFront ? 'blur(0px)' : `blur(${depth}px)`,
        x: 0,
        rotate: 0,
      }}
      exit={
        reduce
          ? { opacity: 0, transition: { duration: 0.15 } }
          : { x: -180, rotate: -14, opacity: 0, transition: { duration: 0.5, ease: EASE } }
      }
      transition={{ type: 'spring', stiffness: 260, damping: 28 }}
    >
      <div
        role="button"
        tabIndex={isFront ? 0 : -1}
        aria-hidden={!isFront}
        onClick={isFront ? onOpen : onBringForward}
        onKeyDown={(e) => {
          if (isFront && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onOpen();
          }
        }}
        className={`group relative overflow-hidden bg-white rounded-[22px] border-[1.5px] border-ink p-5 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-coconut focus-visible:ring-offset-2 ${
          isFront ? 'shadow-hard' : ''
        }`}
      >
        {/* top row */}
        <div className="flex items-start gap-3">
          <motion.span
            key={`${job.id}-${isFront}`}
            initial={reduce || !isFront ? false : { scale: 0.4, rotate: -20 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 16, delay: 0.1 }}
            className="shrink-0 w-11 h-11 rounded-xl bg-coconut text-white flex items-center justify-center font-display font-bold text-lg overflow-hidden"
          >
            {job.company_logo_url && !logoFailed ? (
              <img
                src={job.company_logo_url}
                alt=""
                className="w-full h-full object-cover bg-white"
                referrerPolicy="no-referrer"
                onError={() => setLogoFailed(true)}
              />
            ) : (
              initial
            )}
          </motion.span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1.5 text-leaf">
                <span className="w-1.5 h-1.5 rounded-full bg-leaf" />
                {posted}
              </span>
              {Boolean(job.featured) && (
                <span className="inline-flex items-center gap-1 rounded-full bg-coconut-soft text-coconut px-2 py-0.5">
                  <Sparkles className="w-3 h-3" /> Featured
                </span>
              )}
            </div>
            <h3 className="mt-1 font-extrabold text-ink leading-snug line-clamp-2">{job.title}</h3>
            <p className="text-xs text-slate-500 line-clamp-1">{job.company_name}</p>
          </div>
        </div>

        {/* chips */}
        <div className="mt-3.5 flex flex-wrap gap-1.5 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 text-slate-600 px-2.5 py-1 max-w-full">
            <MapPin className="w-3 h-3 text-coconut shrink-0" />
            <span className="truncate">{locationText(job)}</span>
          </span>
          {job.employment_type && (
            <span className="rounded-full bg-slate-100 text-slate-600 px-2.5 py-1">{job.employment_type}</span>
          )}
          {salary && <span className="rounded-full bg-ink text-white px-2.5 py-1 truncate max-w-full">{salary}</span>}
        </div>

        {/* bottom row */}
        <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-leaf">
            <MessageCircle className="w-4 h-4" /> Apply on WhatsApp
          </span>
          <span className="w-8 h-8 rounded-full bg-ink text-white flex items-center justify-center transition-transform duration-300 group-hover:-rotate-45 group-hover:bg-coconut">
            <ArrowUpRight className="w-4 h-4" />
          </span>
        </div>

        {/* timer bar */}
        {isFront && (
          <span className="absolute left-0 right-0 bottom-0 h-[3px] bg-slate-100">
            {!reduce && (
              <motion.span
                key={`${cycleKey}-${paused}`}
                className="block h-full bg-coconut origin-left"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: paused ? 0 : 1 }}
                transition={{ duration: paused ? 0.2 : CYCLE_MS / 1000, ease: 'linear' }}
              />
            )}
          </span>
        )}
      </div>
    </motion.div>
  );
};
