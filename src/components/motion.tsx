import React, { useEffect, useRef, useState } from 'react';
import {
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useSpring,
  animate,
  type Variants,
} from 'motion/react';

/**
 * Shared animation building blocks for the public site.
 * Everything respects the visitor's reduced-motion setting and only animates once,
 * so content is never left hidden.
 */

const EASE = [0.22, 1, 0.36, 1] as const;

/** Fade and rise into place when scrolled into view. */
export const Reveal: React.FC<{
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  as?: 'div' | 'section' | 'li' | 'article';
}> = ({ children, className, delay = 0, y = 28, as = 'div' }) => {
  const reduce = useReducedMotion();
  const Tag = motion[as];
  return (
    <Tag
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -10% 0px' }}
      transition={{ duration: 0.7, ease: EASE, delay }}
    >
      {children}
    </Tag>
  );
};

const staggerParent: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06, delayChildren: 0.05 } },
};
const staggerChild: Variants = {
  hidden: { opacity: 0, y: 22, scale: 0.98 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.55, ease: EASE } },
};

/** A grid or list whose children cascade in one after another. */
export const Stagger: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className,
}) => {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      variants={staggerParent}
      initial={reduce ? false : 'hidden'}
      whileInView="show"
      viewport={{ once: true, margin: '0px 0px -8% 0px' }}
    >
      {children}
    </motion.div>
  );
};

export const StaggerItem: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className,
}) => (
  <motion.div className={className} variants={staggerChild}>
    {children}
  </motion.div>
);

/** Number that counts up the first time it is seen. */
export const CountUp: React.FC<{ to: number; suffix?: string; className?: string; duration?: number }> = ({
  to,
  suffix = '',
  className,
  duration = 1.6,
}) => {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '0px 0px -10% 0px' });
  const reduce = useReducedMotion();
  const [val, setVal] = useState(reduce ? to : 0);

  useEffect(() => {
    if (!inView || reduce) {
      setVal(to);
      return;
    }
    const controls = animate(0, to, {
      duration,
      ease: EASE,
      onUpdate: (v) => setVal(Math.round(v)),
    });
    return () => controls.stop();
  }, [inView, to, reduce, duration]);

  return (
    <span ref={ref} className={className} style={{ fontVariantNumeric: 'tabular-nums' }}>
      {val.toLocaleString('en-US')}
      {val === to ? suffix : ''}
    </span>
  );
};

/** Thin orange bar across the top that fills as the page scrolls. */
export const ScrollProgress: React.FC = () => {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 30, mass: 0.3 });
  return (
    <motion.div
      aria-hidden="true"
      className="fixed top-0 inset-x-0 h-[3px] bg-coconut origin-left z-[60]"
      style={{ scaleX }}
    />
  );
};

/** Endless sideways ticker. Children are rendered twice for a seamless loop. */
export const Marquee: React.FC<{ children: React.ReactNode; className?: string; reverse?: boolean }> = ({
  children,
  className,
  reverse,
}) => (
  <div className={`overflow-hidden ${className || ''}`}>
    <div
      className="flex w-max animate-marquee hover:[animation-play-state:paused]"
      style={reverse ? { animationDirection: 'reverse' } : undefined}
    >
      <div className="flex shrink-0">{children}</div>
      <div className="flex shrink-0" aria-hidden="true">
        {children}
      </div>
    </div>
  </div>
);

/** Words of a headline slide up out of a mask on first paint. */
export const MaskLines: React.FC<{ lines: React.ReactNode[]; className?: string; lineClassName?: string[] }> = ({
  lines,
  className,
  lineClassName = [],
}) => {
  const reduce = useReducedMotion();
  return (
    <span className={className}>
      {lines.map((line, i) => (
        <span key={i} className="block overflow-hidden pb-[0.08em]">
          <motion.span
            className={`block ${lineClassName[i] || ''}`}
            initial={reduce ? false : { y: '105%' }}
            animate={{ y: 0 }}
            transition={{ duration: 0.9, ease: EASE, delay: 0.1 + i * 0.12 }}
          >
            {line}
          </motion.span>
        </span>
      ))}
    </span>
  );
};

export { EASE };
