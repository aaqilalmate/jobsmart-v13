import React, { useState } from 'react';
import { motion, useMotionValueEvent, useScroll } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';

interface HeaderProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

// Transparent, trimmed version of the original JPG logo (no white box).
const LOGO_SRC = '/assets/jobsmart-logo.png';

export const Header: React.FC<HeaderProps> = ({ currentPath, onNavigate }) => {
  const navLinks = [
    { label: 'Find Jobs', path: '/jobs' },
    { label: 'Interview Prep', path: '/interview-prep' },
    { label: 'Blog', path: '/blog' },
    { label: 'Advertise', path: '/advertise' },
    { label: 'About', path: '/about' },
    { label: 'Contact', path: '/contact' },
  ];

  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);

  // The bar stays pinned; once the page moves it turns solid and slims down a little.
  useMotionValueEvent(scrollY, 'change', (y) => setScrolled(y > 12));

  const pathOnly = currentPath.split('?')[0];
  const activePath =
    navLinks.find((l) => pathOnly === l.path || pathOnly.startsWith(l.path + '/'))?.path ?? null;
  const pillTarget = hovered ?? activePath;

  return (
    <header
      className={`sticky top-0 z-40 transition-[background-color,box-shadow,border-color] duration-300 border-b ${
        scrolled
          ? 'bg-white/85 backdrop-blur-xl border-slate-200/80 shadow-[0_8px_30px_-18px_rgba(10,26,58,0.35)]'
          : 'bg-ground/0 border-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div
          className={`flex items-center justify-between gap-6 h-14 transition-[height] duration-300 ease-out ${
            scrolled ? 'md:h-[60px]' : 'md:h-[72px]'
          }`}
        >
          <button
            onClick={() => onNavigate('/')}
            className="flex items-center gap-2 text-left rounded-lg group cursor-pointer shrink-0"
            aria-label="Jobsmart.lk home"
          >
            {!logoFailed ? (
              <img
                src={LOGO_SRC}
                alt="Jobsmart.lk – Jobs in Sri Lanka"
                className={`h-7 md:h-9 w-auto object-contain origin-left transition-transform duration-500 group-hover:-rotate-2 ${
                  scrolled ? 'md:scale-[0.88] md:group-hover:scale-[0.92]' : 'group-hover:scale-[1.04]'
                }`}
                referrerPolicy="no-referrer"
                onError={() => setLogoFailed(true)}
              />
            ) : (
              <span className="font-display font-extrabold text-lg md:text-xl tracking-tight text-ink">
                jobsmart<span className="text-coconut">.lk</span>
              </span>
            )}
          </button>

          <nav
            className="hidden md:flex items-center gap-1 relative"
            onMouseLeave={() => setHovered(null)}
          >
            {navLinks.map((link) => {
              const isActive = activePath === link.path;
              return (
                <button
                  key={link.path}
                  onClick={() => onNavigate(link.path)}
                  onMouseEnter={() => setHovered(link.path)}
                  className={`relative px-3.5 py-2 text-sm font-semibold whitespace-nowrap rounded-full cursor-pointer transition-colors ${
                    isActive ? 'text-ink' : 'text-slate-500 hover:text-ink'
                  }`}
                >
                  {pillTarget === link.path && (
                    <motion.span
                      layoutId="nav-pill"
                      className="absolute inset-0 rounded-full bg-slate-100"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    />
                  )}
                  <span className="relative">{link.label}</span>
                  {isActive && (
                    <motion.span
                      layoutId="nav-dot"
                      className="absolute left-1/2 -bottom-0.5 w-1.5 h-1.5 -ml-[3px] rounded-full bg-coconut"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <button
            onClick={() => onNavigate('/advertise')}
            className="group relative overflow-hidden inline-flex items-center gap-1.5 bg-ink text-white text-xs md:text-sm font-bold pl-4 pr-3.5 py-2 md:py-2.5 rounded-full cursor-pointer shrink-0"
          >
            <span className="absolute inset-0 bg-coconut translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out" />
            <span className="relative">Post a Vacancy</span>
            <ArrowUpRight className="relative w-4 h-4 transition-transform duration-300 group-hover:rotate-45" />
          </button>
        </div>
      </div>
    </header>
  );
};
