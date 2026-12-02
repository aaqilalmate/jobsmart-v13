import React from 'react';
import { MapPin, Building2, ArrowRight, Sparkles, BadgeCheck } from 'lucide-react';
import { Job } from '../types';

interface JobCardProps {
  job: Job;
  onSelect: (jobSlug: string) => void;
}

export const JobCard: React.FC<JobCardProps> = ({ job, onSelect }) => {
  const isFeatured = Boolean(job.featured);
  const isVerified = Boolean(job.is_verified);
  const jobImageUrl = job.image_url || job.poster_url || null;

  // Format salary
  const renderSalary = () => {
    if (!job.salary_visible) return null;
    if (job.salary_min && job.salary_max) {
      return `LKR ${job.salary_min.toLocaleString()} - ${job.salary_max.toLocaleString()} / mo`;
    }
    if (job.salary_min) {
      return `From LKR ${job.salary_min.toLocaleString()} / mo`;
    }
    return null;
  };

  const salaryString = renderSalary();

  const renderLocationDisplay = () => {
    const isOnlineOnly =
      job.location_id === 'online' ||
      job.location_slug === 'online' ||
      job.location_name === 'Online / All Districts';
    const baseLoc = isOnlineOnly
      ? 'Online / All Districts'
      : job.location_name || 'Sri Lanka';
    const withCity = job.city ? `${baseLoc} - ${job.city}` : baseLoc;

    if (job.is_all_island && !isOnlineOnly) {
      return `${withCity} · All Island`;
    }
    const extraCount = Array.isArray(job.additional_district_names)
      ? job.additional_district_names.length
      : Array.isArray(job.additional_districts)
      ? job.additional_districts.length
      : 0;
    if (extraCount > 0) {
      return `${withCity} (+${extraCount} more)`;
    }
    return withCity;
  };

  const locationDisplay = renderLocationDisplay();

  return (
    <div
      role="link"
      tabIndex={0}
      onClick={() => onSelect(job.slug)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onSelect(job.slug);
      }}
      className={`group relative h-full overflow-hidden bg-white rounded-[22px] border-[1.5px] p-6 cursor-pointer transition-[transform,box-shadow,border-color] duration-300 ease-out hover:-translate-x-1 hover:-translate-y-1 ${
        isFeatured
          ? 'border-ink hover:shadow-hard-orange'
          : 'border-slate-200 hover:border-ink hover:shadow-hard'
      }`}
    >
      {/* Poster shows faintly behind the text and comes forward a little on hover */}
      {jobImageUrl && (
        <>
          <img
            src={jobImageUrl}
            alt=""
            aria-hidden="true"
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover opacity-[0.09] scale-105 group-hover:opacity-[0.16] group-hover:scale-110 transition-[opacity,transform] duration-700 ease-out pointer-events-none select-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-white via-white/90 to-white/70 pointer-events-none"
          />
        </>
      )}

      <div className="relative z-10 flex flex-col h-full">
        <div className="flex items-center justify-between gap-2 mb-3 min-h-6">
          {isFeatured ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider bg-coconut text-white px-2.5 py-1 rounded-full">
              <Sparkles className="w-3 h-3" />
              Featured
            </span>
          ) : (
            <span />
          )}
          {isVerified && (
            <span
              className="inline-flex items-center gap-1 text-[11px] font-bold text-leaf"
              title="Verified by Jobsmart.lk"
            >
              <BadgeCheck className="w-3.5 h-3.5 shrink-0" />
              Verified
            </span>
          )}
        </div>

        <h3 className="text-lg sm:text-xl font-extrabold text-ink leading-snug line-clamp-2 mb-1.5">
          <span className="bg-[linear-gradient(var(--color-coconut),var(--color-coconut))] bg-no-repeat bg-[length:0%_2px] bg-[position:0_100%] group-hover:bg-[length:100%_2px] transition-[background-size] duration-500">
            {job.title}
          </span>
        </h3>

        <div className="text-sm font-medium text-slate-500 flex items-center gap-1.5 mb-4">
          <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
          <span className="truncate">{job.company_name}</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 mb-4">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 border border-slate-200 bg-white/80 rounded-full px-2.5 py-1">
            <MapPin className="w-3.5 h-3.5 text-coconut shrink-0" />
            {locationDisplay}
          </span>
          {job.employment_type && (
            <span className="text-xs text-slate-500 border border-slate-200 bg-white/80 rounded-full px-2.5 py-1">
              {job.employment_type}
            </span>
          )}
          {job.workplace_type && (
            <span className="text-xs text-slate-500 border border-slate-200 bg-white/80 rounded-full px-2.5 py-1">
              {job.workplace_type === 'Remote' ? 'Online / Remote' : job.workplace_type}
            </span>
          )}
          {job.category_name && (
            <span className="text-xs text-slate-500 border border-slate-200 bg-white/80 rounded-full px-2.5 py-1">
              {job.category_name}
            </span>
          )}
        </div>

        <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed mb-5">{job.description}</p>

        <div className="mt-auto pt-4 border-t border-dashed border-slate-200 flex items-center justify-between gap-3 text-sm">
          {salaryString ? (
            <span className="font-bold text-ink tabular-nums">{salaryString}</span>
          ) : (
            <span className="text-slate-400">Salary negotiable</span>
          )}
          <span className="inline-flex items-center justify-center w-9 h-9 rounded-full border-[1.5px] border-ink text-ink group-hover:bg-ink group-hover:text-white group-hover:-rotate-45 transition-all duration-300 shrink-0">
            <ArrowRight className="w-4 h-4" />
          </span>
        </div>
      </div>
    </div>
  );
};
