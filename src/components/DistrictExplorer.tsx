import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useInView,
  useReducedMotion,
} from 'motion/react';
import { ArrowRight, MapPin, Search } from 'lucide-react';
import { Location } from '../types';

const EASE = [0.22, 1, 0.36, 1] as const;

/* ------------------------------------------------------------------ */
/* Geography (stylised, for decoration only)                           */
/* ------------------------------------------------------------------ */

// Map frame: longitude 79.6°E → 81.95°E, latitude 9.9°N → 5.85°N.
const LON0 = 79.6;
const LAT0 = 9.9;
const SCALE = 100;
const VIEW_W = 240;
const VIEW_H = 412;
const project = (lon: number, lat: number) => ({ x: (lon - LON0) * SCALE, y: (LAT0 - lat) * SCALE });

// Rough coastline, clockwise from Point Pedro. Smoothed into a curve below.
const COAST: Array<[number, number]> = [
  [80.25, 9.83], [80.05, 9.8], [79.9, 9.72], [80.05, 9.55], [80.1, 9.45], [79.95, 9.32],
  [79.72, 9.1], [79.92, 8.98], [79.86, 8.62], [79.76, 8.22], [79.8, 7.98], [79.82, 7.5],
  [79.84, 7.2], [79.86, 6.93], [79.96, 6.58], [80.02, 6.42], [80.2, 6.03], [80.6, 5.92],
  [80.82, 6.02], [81.12, 6.12], [81.5, 6.4], [81.82, 6.88], [81.85, 7.2], [81.7, 7.72],
  [81.48, 8.02], [81.25, 8.58], [81.05, 8.92], [80.85, 9.25], [80.6, 9.5], [80.45, 9.62],
];

// Approximate district centres (lon, lat), keyed by location slug.
const DISTRICT_COORDS: Record<string, [number, number]> = {
  colombo: [79.95, 6.88], gampaha: [80.05, 7.1], kalutara: [80.15, 6.6],
  kandy: [80.65, 7.3], matale: [80.65, 7.65], 'nuwara-eliya': [80.75, 6.95],
  galle: [80.25, 6.15], matara: [80.55, 6.1], hambantota: [81.1, 6.25],
  jaffna: [80.05, 9.65], kilinochchi: [80.4, 9.35], mannar: [80.0, 8.85],
  vavuniya: [80.5, 8.75], mullaitivu: [80.75, 9.15], batticaloa: [81.55, 7.75],
  ampara: [81.6, 7.25], trincomalee: [81.05, 8.5], kurunegala: [80.35, 7.55],
  puttalam: [79.9, 8.0], anuradhapura: [80.45, 8.3], polonnaruwa: [81.05, 7.95],
  badulla: [81.1, 7.0], monaragala: [81.35, 6.75], ratnapura: [80.45, 6.65],
  kegalle: [80.35, 7.2],
};

/** Closed Catmull-Rom spline through the points, as an SVG path. */
const smoothClosedPath = (pts: Array<{ x: number; y: number }>) => {
  const n = pts.length;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return `${d} Z`;
};

const ISLAND_PATH = smoothClosedPath(COAST.map(([lon, lat]) => project(lon, lat)));

const shortProvince = (p: string) => p.replace(/\s*Province$/i, '');
const coordsFor = (loc?: Location) => (loc ? DISTRICT_COORDS[loc.slug] : undefined);
const formatCoords = ([lon, lat]: [number, number]) => `${lat.toFixed(2)}°N  ${lon.toFixed(2)}°E`;

/* ------------------------------------------------------------------ */

interface DistrictExplorerProps {
  locations: Location[];
  onNavigate: (path: string) => void;
}

/**
 * "Jobs in all 25 districts" — a stylised island map that draws itself in, with a pin per
 * district, beside a province filter and a district grid. Pointing at a district on either
 * side lights it up on both.
 */
export const DistrictExplorer: React.FC<DistrictExplorerProps> = ({ locations, onNavigate }) => {
  const reduce = !!useReducedMotion();
  const [province, setProvince] = useState<string>('all');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const provinces = useMemo(() => {
    const seen: string[] = [];
    locations.forEach((l) => l.province && !seen.includes(l.province) && seen.push(l.province));
    return seen;
  }, [locations]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return locations.filter(
      (l) =>
        (province === 'all' || l.province === province) &&
        (!q || l.name.toLowerCase().includes(q) || l.province.toLowerCase().includes(q))
    );
  }, [locations, province, query]);

  const active =
    filtered.find((l) => l.id === activeId) ||
    locations.find((l) => l.id === activeId) ||
    filtered[0] ||
    locations[0];

  const pickProvince = (p: string) => {
    setProvince(p);
    setActiveId(null);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
      {/* Map */}
      <div className="lg:col-span-5 lg:sticky lg:top-24">
        <IslandMap
          locations={locations}
          visibleIds={new Set(filtered.map((l) => l.id))}
          active={active}
          provinceCount={provinces.length}
          onActivate={setActiveId}
          onNavigate={onNavigate}
          reduce={reduce}
        />
      </div>

      {/* Filters + grid */}
      <div className="lg:col-span-7">
        {/* Province pills */}
        <LayoutGroup id="province-pills">
          <div
            role="tablist"
            aria-label="Filter districts by province"
            className="-mx-4 px-4 sm:mx-0 sm:px-0 flex gap-1.5 overflow-x-auto sm:flex-wrap pb-1 mb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {['all', ...provinces].map((p) => {
              const selected = province === p;
              const count = p === 'all' ? locations.length : locations.filter((l) => l.province === p).length;
              return (
                <button
                  key={p}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => pickProvince(p)}
                  className={`relative shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13px] font-bold transition-colors duration-300 cursor-pointer ${
                    selected ? 'text-white' : 'text-slate-600 hover:text-ink'
                  }`}
                >
                  {selected && (
                    <motion.span
                      layoutId="province-pill"
                      className="absolute inset-0 rounded-full bg-ink"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    />
                  )}
                  {!selected && (
                    <span className="absolute inset-0 rounded-full border-[1.5px] border-slate-200" aria-hidden />
                  )}
                  <span className="relative whitespace-nowrap">{p === 'all' ? 'All provinces' : shortProvince(p)}</span>
                  <span
                    className={`relative text-[11px] tabular-nums font-semibold ${selected ? 'text-coconut' : 'text-slate-400'}`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </LayoutGroup>

        {/* Search */}
        <div className="relative mb-5">
          <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find your district"
            aria-label="Find a district"
            className="w-full text-sm pl-10 pr-4 py-3 bg-white border-[1.5px] border-slate-200 rounded-full focus:outline-none focus:border-ink transition-colors"
          />
        </div>

        {/* District grid */}
        <LayoutGroup id="districts">
          <motion.ul
            layout={!reduce}
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 gap-2.5"
            onPointerLeave={() => setActiveId(null)}
          >
            <AnimatePresence mode="popLayout">
              {filtered.map((loc, i) => (
                <DistrictCard
                  key={loc.id}
                  location={loc}
                  index={i}
                  number={locations.indexOf(loc) + 1}
                  isActive={active?.id === loc.id}
                  onActivate={() => setActiveId(loc.id)}
                  onSelect={() => onNavigate(`/jobs?location=${loc.slug}`)}
                  reduce={reduce}
                />
              ))}
            </AnimatePresence>
          </motion.ul>
        </LayoutGroup>

        <AnimatePresence>
          {filtered.length === 0 && (
            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="text-sm text-slate-500 py-10 text-center"
            >
              No district matches “{query}”.
            </motion.p>
          )}
        </AnimatePresence>

        <button
          type="button"
          onClick={() => onNavigate('/jobs')}
          className="group mt-5 w-full flex items-center justify-center gap-2 py-3 rounded-full border-[1.5px] border-dashed border-slate-300 hover:border-ink hover:bg-white text-sm font-bold text-ink transition-colors cursor-pointer"
        >
          Online and work-from-home roles too
          <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
        </button>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */

const DistrictCard: React.FC<{
  location: Location;
  index: number;
  number: number;
  isActive: boolean;
  onActivate: () => void;
  onSelect: () => void;
  reduce: boolean;
}> = ({ location, index, number, isActive, onActivate, onSelect, reduce }) => (
  <motion.li
    layout={!reduce}
    initial={reduce ? false : { opacity: 0, y: 20, scale: 0.96 }}
    animate={{ opacity: 1, y: 0, scale: 1 }}
    exit={reduce ? undefined : { opacity: 0, scale: 0.9, transition: { duration: 0.18 } }}
    transition={{ duration: 0.5, ease: EASE, delay: Math.min(index, 14) * 0.025 }}
  >
    <button
      type="button"
      onClick={onSelect}
      onPointerEnter={onActivate}
      onFocus={onActivate}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty('--mx', `${((e.clientX - r.left) / r.width) * 100}%`);
        e.currentTarget.style.setProperty('--my', `${((e.clientY - r.top) / r.height) * 100}%`);
      }}
      className={`group relative w-full h-[76px] text-left rounded-2xl border-[1.5px] px-3.5 py-3 flex items-center gap-3 overflow-hidden cursor-pointer transition-colors duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-coconut focus-visible:ring-offset-2 ${
        isActive ? 'border-ink text-white' : 'border-slate-200 bg-white text-ink hover:border-slate-300'
      }`}
    >
      {isActive && (
        <motion.span
          layoutId="district-active"
          className="absolute inset-0 bg-ink rounded-[14px]"
          transition={{ type: 'spring', stiffness: 380, damping: 34 }}
        />
      )}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
        style={{
          background:
            'radial-gradient(160px circle at var(--mx, 50%) var(--my, 50%), rgba(240,127,31,0.25), transparent 65%)',
        }}
      />

      <span
        className={`relative shrink-0 w-9 h-9 rounded-xl flex items-center justify-center font-display text-xs font-bold tabular-nums transition-colors duration-300 ${
          isActive ? 'bg-coconut text-white' : 'bg-slate-100 text-slate-500'
        }`}
      >
        {isActive ? <MapPin className="w-4 h-4 -translate-y-px" /> : String(number).padStart(2, '0')}
      </span>

      <span className="relative min-w-0 flex-1">
        <span className="flex items-center gap-1">
          <span className="text-[13px] sm:text-[14px] font-bold leading-tight line-clamp-2 break-words">{location.name}</span>
          <ArrowRight
            className={`w-3 h-3 shrink-0 transition-all duration-300 ${
              isActive ? 'opacity-100 translate-x-0 text-coconut' : 'opacity-0 -translate-x-1'
            }`}
          />
        </span>
        <span
          className={`block mt-0.5 text-[11px] font-medium truncate transition-colors ${
            isActive ? 'text-slate-300' : 'text-slate-400'
          }`}
        >
          {shortProvince(location.province)}
        </span>
      </span>
    </button>
  </motion.li>
);

/* ------------------------------------------------------------------ */

const IslandMap: React.FC<{
  locations: Location[];
  visibleIds: Set<string>;
  active?: Location;
  provinceCount: number;
  onActivate: (id: string | null) => void;
  onNavigate: (path: string) => void;
  reduce: boolean;
}> = ({ locations, visibleIds, active, provinceCount, onActivate, onNavigate, reduce }) => {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '0px 0px -15% 0px' });
  const drawn = reduce || inView;

  // Pins sorted north → south so they drop in down the island.
  const pins = useMemo(
    () =>
      locations
        .map((l) => ({ loc: l, c: DISTRICT_COORDS[l.slug] }))
        .filter((p): p is { loc: Location; c: [number, number] } => !!p.c)
        .map((p) => ({ ...p, ...project(p.c[0], p.c[1]) }))
        .sort((a, b) => a.y - b.y),
    [locations]
  );

  // A soft ping that wanders between districts, so the map feels alive.
  const [pingId, setPingId] = useState<string | null>(null);
  useEffect(() => {
    if (reduce || !inView || pins.length === 0) return;
    const t = setInterval(() => {
      setPingId(pins[Math.floor(Math.random() * pins.length)].loc.id);
    }, 1700);
    return () => clearInterval(t);
  }, [reduce, inView, pins]);

  const activePin = pins.find((p) => p.loc.id === active?.id);
  const activeCoords = coordsFor(active);

  return (
    <motion.div
      ref={ref}
      initial={reduce ? false : { opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.8, ease: EASE }}
      className="relative overflow-hidden rounded-[28px] bg-ink text-white p-6 sm:p-8 flex flex-col"
    >
      {/* grid texture */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            'linear-gradient(white 1px, transparent 1px), linear-gradient(90deg, white 1px, transparent 1px)',
          backgroundSize: '28px 28px',
          maskImage: 'radial-gradient(ellipse at 50% 45%, black, transparent 75%)',
          WebkitMaskImage: 'radial-gradient(ellipse at 50% 45%, black, transparent 75%)',
        }}
      />
      {/* ocean glow */}
      <span
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-[42%] -translate-x-1/2 -translate-y-1/2 w-[420px] h-[420px] rounded-full"
        style={{ background: 'radial-gradient(circle, rgba(240,127,31,0.18), rgba(240,127,31,0) 65%)' }}
      />

      <div className="relative flex items-center justify-between gap-3 text-[11px] sm:text-xs font-bold uppercase tracking-[0.16em] whitespace-nowrap">
        <span className="text-coconut inline-flex items-center gap-2">
          <span className="relative flex w-2 h-2">
            {!reduce && <span className="absolute inset-0 rounded-full bg-coconut animate-ping opacity-60" />}
            <span className="relative w-2 h-2 rounded-full bg-coconut" />
          </span>
          Island-wide
        </span>
        <span className="text-slate-400 tabular-nums">
          {locations.length} districts<span className="hidden sm:inline"> · {provinceCount} provinces</span>
        </span>
      </div>

      {/* Map */}
      <div className="relative mx-auto mt-4 w-full max-w-[200px] sm:max-w-[270px] lg:max-w-[290px]">
        <svg viewBox={`-12 -12 ${VIEW_W + 24} ${VIEW_H + 24}`} className="w-full h-auto overflow-visible" aria-hidden>
          <defs>
            <linearGradient id="dx-land" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.09" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0.03" />
            </linearGradient>
            <linearGradient id="dx-scan" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f07f1f" stopOpacity="0" />
              <stop offset="100%" stopColor="#f07f1f" stopOpacity="0.22" />
            </linearGradient>
            <clipPath id="dx-clip">
              <path d={ISLAND_PATH} />
            </clipPath>
          </defs>

          {/* land fill */}
          <motion.path
            d={ISLAND_PATH}
            fill="url(#dx-land)"
            initial={reduce ? false : { opacity: 0 }}
            animate={drawn ? { opacity: 1 } : undefined}
            transition={{ duration: 1, delay: 1.1 }}
          />
          {/* scan line sweeping down the island */}
          {!reduce && drawn && (
            <g clipPath="url(#dx-clip)">
              <motion.rect
                x={-20}
                width={VIEW_W + 40}
                height={70}
                fill="url(#dx-scan)"
                initial={{ y: -80 }}
                animate={{ y: VIEW_H + 10 }}
                transition={{ duration: 5.5, repeat: Infinity, repeatDelay: 2.5, ease: 'easeInOut', delay: 1.6 }}
              />
            </g>
          )}
          {/* coastline drawing itself */}
          <motion.path
            d={ISLAND_PATH}
            fill="none"
            stroke="rgba(255,255,255,0.55)"
            strokeWidth={1.2}
            strokeLinejoin="round"
            initial={reduce ? false : { pathLength: 0 }}
            animate={drawn ? { pathLength: 1 } : undefined}
            transition={{ duration: 1.8, ease: EASE }}
          />

          {/* pins */}
          {pins.map((p, i) => {
            const isActive = p.loc.id === active?.id;
            const visible = visibleIds.has(p.loc.id);
            return (
              <g
                key={p.loc.id}
                transform={`translate(${p.x} ${p.y})`}
                className="cursor-pointer"
                onPointerEnter={() => onActivate(p.loc.id)}
                onClick={() => onNavigate(`/jobs?location=${p.loc.slug}`)}
              >
                {/* larger invisible hit area */}
                <circle r={11} fill="transparent" />
                {pingId === p.loc.id && !isActive && (
                  <motion.circle
                    key={`ping-${pingId}`}
                    r={4}
                    fill="none"
                    stroke="#f07f1f"
                    strokeWidth={1}
                    initial={{ scale: 1, opacity: 0.9 }}
                    animate={{ scale: 4.5, opacity: 0 }}
                    transition={{ duration: 1.6, ease: 'easeOut' }}
                  />
                )}
                {isActive && !reduce && (
                  <>
                    {[0, 0.8].map((d) => (
                      <motion.circle
                        key={d}
                        r={5}
                        fill="none"
                        stroke="#f07f1f"
                        strokeWidth={1.2}
                        initial={{ scale: 1, opacity: 0.8 }}
                        animate={{ scale: 3.6, opacity: 0 }}
                        transition={{ duration: 1.6, repeat: Infinity, delay: d, ease: 'easeOut' }}
                      />
                    ))}
                  </>
                )}
                <motion.circle
                  initial={reduce ? false : { scale: 0, opacity: 0 }}
                  animate={
                    drawn
                      ? {
                          scale: isActive ? 1.9 : 1,
                          opacity: visible ? 1 : 0.22,
                        }
                      : undefined
                  }
                  transition={
                    isActive
                      ? { type: 'spring', stiffness: 420, damping: 18 }
                      : { duration: 0.5, ease: EASE, delay: reduce ? 0 : 0.9 + i * 0.045 }
                  }
                  r={3.4}
                  fill={isActive ? '#f07f1f' : visible ? '#ffffff' : 'rgba(255,255,255,0.6)'}
                  stroke={isActive ? '#0a1a3a' : 'none'}
                  strokeWidth={1.2}
                />
              </g>
            );
          })}

          {/* label for the active pin */}
          <AnimatePresence>
            {activePin && drawn && (
              <motion.g
                key={activePin.loc.id}
                initial={reduce ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4, transition: { duration: 0.15 } }}
                transition={{ duration: 0.3, ease: EASE }}
                style={{ pointerEvents: 'none' }}
              >
                <MapLabel x={activePin.x} y={activePin.y} text={activePin.loc.name} />
              </motion.g>
            )}
          </AnimatePresence>
        </svg>
      </div>

      {/* Spotlight */}
      <div className="relative mt-4 pt-5 border-t border-white/10">
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0 overflow-hidden">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={active?.id || 'none'}
                initial={reduce ? false : { y: '60%', opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={reduce ? undefined : { y: '-50%', opacity: 0 }}
                transition={{ duration: 0.35, ease: EASE }}
              >
                <h3 className="font-display text-3xl sm:text-4xl font-bold leading-[1.1] tracking-tight truncate">
                  {active?.name || 'Sri Lanka'}
                </h3>
                <p className="mt-1 text-sm text-slate-400 truncate">
                  {active ? `${active.province}` : 'Every district'}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>
          {activeCoords && (
            <span className="hidden sm:block shrink-0 text-right font-mono text-[11px] leading-relaxed text-slate-500 tabular-nums whitespace-pre">
              {formatCoords(activeCoords).replace('  ', '\n')}
            </span>
          )}
        </div>

        <button
          type="button"
          disabled={!active}
          onClick={() => active && onNavigate(`/jobs?location=${active.slug}`)}
          className="group mt-5 w-full inline-flex items-center justify-between gap-3 bg-white text-ink rounded-full pl-6 pr-2 py-2 font-bold text-sm hover:bg-coconut hover:text-white transition-colors cursor-pointer"
        >
          <span className="truncate">Browse jobs in {active ? active.name : 'Sri Lanka'}</span>
          <span className="shrink-0 w-9 h-9 rounded-full bg-ink text-white flex items-center justify-center transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-rotate-45">
            <ArrowRight className="w-4 h-4" />
          </span>
        </button>
      </div>
    </motion.div>
  );
};

/** Small pill label beside a pin; flips to the left on the east side of the island. */
const MapLabel: React.FC<{ x: number; y: number; text: string }> = ({ x, y, text }) => {
  const w = text.length * 6.4 + 16;
  const h = 18;
  const flip = x > VIEW_W * 0.55;
  const lx = flip ? x - 12 - w : x + 12;
  const ly = y - h / 2;
  return (
    <g>
      <line
        x1={x + (flip ? -6 : 6)}
        y1={y}
        x2={flip ? lx + w : lx}
        y2={y}
        stroke="#f07f1f"
        strokeWidth={1}
      />
      <rect x={lx} y={ly} width={w} height={h} rx={9} fill="#f07f1f" />
      <text
        x={lx + w / 2}
        y={y + 0.5}
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={10.5}
        fontWeight={700}
        fill="#ffffff"
        style={{ fontFamily: 'inherit' }}
      >
        {text}
      </text>
    </g>
  );
};
