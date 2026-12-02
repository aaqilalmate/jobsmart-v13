import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useSpring, LayoutGroup, animate } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import { MaskLines, EASE } from './motion';

/**
 * Shared building blocks for the inner pages, so every page opens the same way as the home page:
 * coconut eyebrow, Unbounded headline that slides out of a mask, one-line intro, breathing glow.
 */

/** Soft orange glow that slowly breathes behind a hero. */
export const BreathingGlow: React.FC<{ className?: string }> = ({ className = '-top-40 -right-40' }) => {
  const reduce = useReducedMotion();
  return (
    <motion.div
      aria-hidden="true"
      className={`absolute ${className} w-[420px] h-[420px] sm:w-[520px] sm:h-[520px] rounded-full bg-coconut/20 blur-3xl pointer-events-none`}
      animate={reduce ? undefined : { scale: [1, 1.12, 1], opacity: [0.6, 0.9, 0.6] }}
      transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
    />
  );
};

export const Eyebrow: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <div className={`inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-coconut ${className}`}>
    <span className="w-5 h-[2px] bg-coconut rounded-full" />
    {children}
  </div>
);

/**
 * Standard page hero.
 * `title` is the plain part of the headline, `accent` the key word(s) shown in coconut on the next line.
 */
export const PageHero: React.FC<{
  eyebrow: React.ReactNode;
  title: string;
  accent?: string;
  intro?: React.ReactNode;
  aside?: React.ReactNode;
  children?: React.ReactNode;
  size?: 'lg' | 'md';
  className?: string;
  /** Keep the generic scroll-in effect for cards further down the page (for pages without their own Reveal). */
  scrollRise?: boolean;
}> = ({ eyebrow, title, accent, intro, aside, children, size = 'lg', className = '', scrollRise = false }) => {
  const reduce = useReducedMotion();
  const lines = accent ? [title, accent] : [title];
  return (
    <section data-kit="" data-kit-noscroll={scrollRise ? undefined : ''} className={`relative overflow-hidden ${className}`}>
      <BreathingGlow />
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-16 pb-8 sm:pb-12">
        <div className={`grid gap-8 items-end ${aside ? 'lg:grid-cols-[1fr_auto]' : ''}`}>
          <div className="min-w-0">
            <motion.div
              initial={reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: EASE }}
            >
              <Eyebrow>{eyebrow}</Eyebrow>
            </motion.div>
            <h1
              className={`mt-4 font-extrabold text-ink leading-[1.02] ${
                size === 'lg' ? 'text-[clamp(34px,6.2vw,76px)]' : 'text-[clamp(30px,4.8vw,56px)]'
              }`}
            >
              <MaskLines lines={lines} lineClassName={['', 'text-coconut']} />
            </h1>
            {intro && (
              <motion.p
                className="mt-4 max-w-2xl text-base sm:text-lg text-slate-600 leading-relaxed"
                initial={reduce ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, ease: EASE, delay: 0.3 }}
              >
                {intro}
              </motion.p>
            )}
            {children && (
              <motion.div
                className="mt-6"
                initial={reduce ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, ease: EASE, delay: 0.42 }}
              >
                {children}
              </motion.div>
            )}
          </div>
          {aside && (
            <motion.div
              initial={reduce ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: EASE, delay: 0.35 }}
            >
              {aside}
            </motion.div>
          )}
        </div>
      </div>
    </section>
  );
};

/** Pill button with the ink → coconut sweep used by the header CTA. */
export const SweepButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'ink' | 'coconut' | 'leaf'; icon?: React.ReactNode }
> = ({ children, className = '', tone = 'ink', icon, ...rest }) => {
  const base = tone === 'leaf' ? 'bg-leaf' : tone === 'coconut' ? 'bg-coconut' : 'bg-ink';
  const sweep = tone === 'ink' ? 'bg-coconut' : 'bg-ink';
  return (
    <button
      {...rest}
      className={`group relative overflow-hidden inline-flex items-center justify-center gap-2 ${base} text-white font-bold rounded-full px-5 py-3 text-sm cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${className}`}
    >
      <span className={`absolute inset-0 ${sweep} translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out`} />
      <span className="relative inline-flex items-center gap-2">{children}</span>
      <span className="relative transition-transform duration-300 group-hover:rotate-45">
        {icon ?? <ArrowUpRight className="w-4 h-4" />}
      </span>
    </button>
  );
};

/** Row of chips where the active one is marked by a pill that slides between them. */
export function PillTabs<T extends string>({
  options,
  value,
  onChange,
  id,
  className = '',
}: {
  options: { value: T; label: React.ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  id: string;
  className?: string;
}) {
  return (
    <LayoutGroup id={id}>
      <div className={`flex gap-1.5 overflow-x-auto no-scrollbar ${className}`}>
        {options.map((o) => {
          const active = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              onClick={() => onChange(o.value)}
              className={`relative shrink-0 px-4 py-2 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer transition-colors border-[1.5px] ${
                active ? 'text-white border-ink' : 'text-slate-600 border-slate-200 bg-white hover:border-ink hover:text-ink'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="pill"
                  className="absolute inset-0 rounded-full bg-ink"
                  transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                />
              )}
              <span className="relative">{o.label}</span>
            </button>
          );
        })}
      </div>
    </LayoutGroup>
  );
}

/** Thin coconut bar that tracks how far through an element (e.g. an article) the reader is. */
export const ReadingProgress: React.FC<{ target: React.RefObject<HTMLElement | null> }> = ({ target }) => {
  const { scrollYProgress } = useScroll({ target, offset: ['start start', 'end end'] });
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 30, mass: 0.3 });
  return (
    <motion.div
      aria-hidden="true"
      className="fixed top-0 inset-x-0 h-1 bg-leaf origin-left z-[61]"
      style={{ scaleX }}
    />
  );
};

/** True once the page has scrolled past `offset` px — used for bars that turn solid. */
export function useScrolledPast(offset = 120) {
  const [past, setPast] = useState(false);
  const raf = useRef(0);
  useEffect(() => {
    const on = () => {
      cancelAnimationFrame(raf.current);
      raf.current = requestAnimationFrame(() => setPast(window.scrollY > offset));
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => {
      window.removeEventListener('scroll', on);
      cancelAnimationFrame(raf.current);
    };
  }, [offset]);
  return past;
}

/** Number that glides from its previous value to the new one whenever it changes. */
export const TweenNumber: React.FC<{ value: number; className?: string }> = ({ value, className }) => {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : 0);
  const from = useRef(reduce ? value : 0);
  useEffect(() => {
    if (reduce) {
      setShown(value);
      from.current = value;
      return;
    }
    const controls = animate(from.current, value, {
      duration: 0.9,
      ease: EASE,
      onUpdate: (v) => {
        from.current = v;
        setShown(Math.round(v));
      },
    });
    return () => controls.stop();
  }, [value, reduce]);
  return (
    <span className={className} style={{ fontVariantNumeric: 'tabular-nums' }}>
      {shown.toLocaleString('en-US')}
    </span>
  );
};

/** Numbered steps joined by a line that fills in coconut as the visitor moves forward. */
export const StepIndicator: React.FC<{ current: number; labels: string[] }> = ({ current, labels }) => {
  const reduce = useReducedMotion();
  const n = labels.length;
  const progress = n > 1 ? Math.min(1, Math.max(0, (current - 1) / (n - 1))) : 1;
  return (
    <div className="relative max-w-2xl mx-auto px-2" aria-label={`Step ${current} of ${n}`}>
      <div
        className="absolute top-[17px] h-[3px] rounded-full bg-slate-200"
        style={{ left: `calc(${50 / n}% + 0.5rem)`, right: `calc(${50 / n}% + 0.5rem)` }}
      >
        <motion.div
          className="h-full rounded-full bg-coconut origin-left"
          initial={false}
          animate={{ scaleX: progress }}
          transition={reduce ? { duration: 0 } : { duration: 0.7, ease: EASE }}
        />
      </div>
      <ol className="relative grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {labels.map((label, i) => {
          const idx = i + 1;
          const done = idx < current;
          const active = idx === current;
          return (
            <li key={label} className="flex flex-col items-center gap-2 text-center">
              <motion.span
                className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold border-[1.5px] transition-colors duration-300 ${
                  done
                    ? 'bg-coconut border-coconut text-white'
                    : active
                    ? 'bg-ink border-ink text-white'
                    : 'bg-white border-slate-300 text-slate-400'
                }`}
                animate={active && !reduce ? { scale: [1, 1.12, 1] } : { scale: 1 }}
                transition={{ duration: 0.5, ease: EASE }}
              >
                {done ? '✓' : idx}
              </motion.span>
              <span className={`text-[11px] sm:text-xs font-bold leading-tight ${active ? 'text-ink' : done ? 'text-coconut' : 'text-slate-400'}`}>
                {label}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
};

/** Card wrapper: 22px radius, 1.5px border, lifts with a hard shadow on hover. */
export const LiftCard: React.FC<{ children: React.ReactNode; className?: string; onClick?: () => void; as?: 'div' | 'article' }> = ({
  children,
  className = '',
  onClick,
  as = 'div',
}) => {
  const Tag = as;
  return (
    <Tag
      onClick={onClick}
      className={`rounded-[22px] border-[1.5px] border-slate-200 bg-white transition-all duration-300 hover:-translate-y-1 hover:border-ink hover:shadow-hard ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
    >
      {children}
    </Tag>
  );
};
