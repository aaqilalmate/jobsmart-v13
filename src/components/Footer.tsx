import React from 'react';
import { motion, useReducedMotion, type Variants } from 'motion/react';
import { ArrowRight, ArrowUp, Mail, MessageCircle, Phone, ShieldCheck } from 'lucide-react';

interface FooterProps {
  onNavigate: (path: string) => void;
  onOpenReferralPopup: () => void;
}

const EASE = [0.22, 1, 0.36, 1] as const;
const WHATSAPP_URL = 'https://wa.me/94720312630';
const WORDMARK = 'Jobsmart.lk';

const columnsParent: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.09, delayChildren: 0.1 } },
};
const columnChild: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
};

type FooterLinkItem = { label: string; onClick: () => void; accent?: boolean };

export const Footer: React.FC<FooterProps> = ({ onNavigate, onOpenReferralPopup }) => {
  const reduce = !!useReducedMotion();

  const seekerLinks: FooterLinkItem[] = [
    { label: 'Browse All Vacancies', onClick: () => onNavigate('/jobs') },
    { label: 'Jobs by Industry', onClick: () => onNavigate('/categories') },
    { label: 'Jobs by District', onClick: () => onNavigate('/locations') },
    { label: 'Full-Time Careers', onClick: () => onNavigate('/jobs?employment_type=Full-Time') },
    { label: 'Remote Opportunities', onClick: () => onNavigate('/jobs?workplace_type=Remote') },
    { label: 'Interview Preparation', onClick: () => onNavigate('/interview-prep'), accent: true },
    { label: 'Career Blog & Insights', onClick: () => onNavigate('/blog'), accent: true },
  ];
  const employerLinks: FooterLinkItem[] = [
    { label: 'Post a Vacancy', onClick: () => onNavigate('/advertise/apply'), accent: true },
    { label: 'Track Request Status', onClick: () => onNavigate('/track') },
    { label: 'Corporate Inquiries', onClick: () => onNavigate('/contact') },
    { label: 'Referral Program', onClick: onOpenReferralPopup },
  ];

  const backToTop = () => window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });

  return (
    <footer className="relative bg-ink text-slate-300 pt-12 sm:pt-16 pb-10 rounded-t-[32px] sm:rounded-t-[48px] overflow-x-clip">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* CTA band */}
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '0px 0px -10% 0px' }}
          transition={{ duration: 0.8, ease: EASE }}
          className="relative overflow-hidden rounded-[24px] sm:rounded-[28px] bg-white/[0.04] border border-white/10 p-6 sm:p-8 lg:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
        >
          <span
            aria-hidden
            className="pointer-events-none absolute -right-24 -top-24 w-[360px] h-[360px] rounded-full"
            style={{ background: 'radial-gradient(circle, rgba(240,127,31,0.28), rgba(240,127,31,0) 65%)' }}
          />
          <div className="relative">
            <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-coconut">For employers</span>
            <p className="mt-2 font-display text-2xl sm:text-3xl lg:text-[34px] font-bold leading-[1.15] tracking-tight text-white max-w-[22ch] sm:max-w-none">
              Hiring? Reach job seekers in all 25 districts.
            </p>
          </div>
          <div className="relative flex flex-col sm:flex-row gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('/advertise/apply')}
              className="group inline-flex items-center justify-center gap-2 bg-coconut hover:bg-white hover:text-ink text-white font-bold text-sm pl-6 pr-5 py-3.5 rounded-full transition-colors duration-300 cursor-pointer"
            >
              Post a vacancy
              <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
            </button>
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noreferrer"
              className="group inline-flex items-center justify-center gap-2 border-[1.5px] border-white/20 hover:border-emerald-400 hover:bg-emerald-400/10 text-white font-bold text-sm px-6 py-3.5 rounded-full transition-colors duration-300"
            >
              <MessageCircle className="w-4 h-4 text-emerald-400 transition-transform duration-300 group-hover:-rotate-12" />
              WhatsApp us
            </a>
          </div>
        </motion.div>

        {/* Columns */}
        <motion.div
          variants={columnsParent}
          initial={reduce ? false : 'hidden'}
          whileInView="show"
          viewport={{ once: true, margin: '0px 0px -10% 0px' }}
          className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-10 pt-12 sm:pt-14 pb-12 border-b border-white/10"
        >
          {/* Brand */}
          <motion.div variants={columnChild} className="col-span-2 md:col-span-1 space-y-4">
            <div className="flex items-center gap-2.5">
              <img
                src="/assets/media/45258159-573a-4607-97d8-833700daca85_ba489a17.jpg"
                alt="Jobsmart.lk – Sri Lanka Job Bank & Verified Recruitment Portal"
                className="w-10 h-10 rounded-full object-cover ring-2 ring-coconut/40"
              />
              <span className="text-xl font-bold text-white tracking-tight">Jobsmart.lk</span>
            </div>
            <p className="text-[13px] text-slate-400 leading-relaxed max-w-[34ch]">
              Sri Lanka's dedicated career vacancies and recruitment advertising platform. Connecting qualified
              job seekers with top employers across all 9 provinces.
            </p>
          </motion.div>

          <motion.div variants={columnChild}>
            <ColumnHeading>Job Seekers</ColumnHeading>
            <ul className="space-y-2.5">
              {seekerLinks.map((l) => (
                <li key={l.label}>
                  <FooterLink {...l} />
                </li>
              ))}
            </ul>
          </motion.div>

          <motion.div variants={columnChild}>
            <ColumnHeading>Employers &amp; Referrers</ColumnHeading>
            <ul className="space-y-2.5">
              {employerLinks.map((l) => (
                <li key={l.label}>
                  <FooterLink {...l} />
                </li>
              ))}
            </ul>
          </motion.div>

          <motion.div variants={columnChild} className="col-span-2 md:col-span-1">
            <ColumnHeading>Contact &amp; Support</ColumnHeading>
            <ul className="space-y-3 text-[13px]">
              <ContactRow icon={<Mail className="w-4 h-4" />} href="mailto:info@jobsmart.lk" label="info@jobsmart.lk" />
              <ContactRow
                icon={<MessageCircle className="w-4 h-4" />}
                href={WHATSAPP_URL}
                external
                label="WhatsApp: 072 031 2630"
                tone="emerald"
              />
              <ContactRow icon={<Phone className="w-4 h-4" />} href="tel:+94722002009" label="Call: 072 200 2009" />
            </ul>
          </motion.div>
        </motion.div>

        {/* Wordmark */}
        <Wordmark reduce={reduce} />

        {/* Bottom bar */}
        <div className="pt-6 grid grid-cols-1 md:grid-cols-3 items-center gap-4 text-xs text-slate-500">
          <p className="text-center md:text-left">
            © {new Date().getFullYear()} Jobsmart.lk. All rights reserved. Sri Lanka's Trusted Job Directory.
          </p>
          <div className="flex items-center justify-center gap-5">
            <button
              type="button"
              onClick={() => onNavigate('/privacy-policy')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
            <span className="w-1 h-1 rounded-full bg-slate-600" aria-hidden />
            <button
              type="button"
              onClick={() => onNavigate('/terms')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Terms & Conditions
            </button>
          </div>
          <div className="flex items-center justify-center md:justify-end gap-4">
            <button
              type="button"
              onClick={() => onNavigate('/editme')}
              className="flex items-center gap-1.5 hover:text-slate-300 transition-colors cursor-pointer"
              title="Super Admin Portal (/editme)"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
              <span>Verified Vacancies · No Application Fees</span>
            </button>
            <button
              type="button"
              onClick={backToTop}
              aria-label="Back to top"
              title="Back to top"
              className="group shrink-0 w-10 h-10 rounded-full border-[1.5px] border-white/15 hover:border-coconut hover:bg-coconut text-white flex items-center justify-center transition-colors duration-300 cursor-pointer"
            >
              <ArrowUp className="w-4 h-4 transition-transform duration-300 group-hover:-translate-y-0.5" />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};

/* ------------------------------------------------------------------ */

const ColumnHeading: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h4 className="text-[11px] font-bold uppercase tracking-[0.18em] text-coconut mb-4">{children}</h4>
);

const FooterLink: React.FC<FooterLinkItem> = ({ label, onClick, accent }) => (
  <button
    type="button"
    onClick={onClick}
    className={`group relative inline-flex items-center gap-1 text-left text-[13px] transition-colors duration-300 cursor-pointer hover:text-white ${
      accent ? 'text-slate-200 font-semibold' : 'text-slate-400'
    }`}
  >
    <span className="relative">
      {label}
      <span
        aria-hidden
        className="absolute left-0 -bottom-0.5 h-px w-full bg-coconut origin-left scale-x-0 transition-transform duration-300 ease-out group-hover:scale-x-100"
      />
    </span>
    <ArrowRight
      aria-hidden
      className="w-3 h-3 text-coconut opacity-0 -translate-x-1.5 transition-all duration-300 group-hover:opacity-100 group-hover:translate-x-0"
    />
  </button>
);

const ContactRow: React.FC<{
  icon: React.ReactNode;
  href: string;
  label: string;
  external?: boolean;
  tone?: 'coconut' | 'emerald';
}> = ({ icon, href, label, external, tone = 'coconut' }) => (
  <li>
    <a
      href={href}
      {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}
      className="group inline-flex items-center gap-3 text-slate-400 hover:text-white transition-colors duration-300"
    >
      <span
        className={`w-8 h-8 shrink-0 rounded-full flex items-center justify-center bg-white/[0.06] transition-colors duration-300 ${
          tone === 'emerald'
            ? 'text-emerald-400 group-hover:bg-emerald-500 group-hover:text-white'
            : 'text-coconut group-hover:bg-coconut group-hover:text-white'
        }`}
      >
        {icon}
      </span>
      {label}
    </a>
  </li>
);

/**
 * The big "jobsmart.lk" wordmark. It is sized against its own container (cqw) so it fills the
 * content width exactly, keeps room for the j's descender, and only clips sideways.
 */
const Wordmark: React.FC<{ reduce: boolean }> = ({ reduce }) => (
  <div aria-hidden className="pt-8 sm:pt-10 overflow-x-clip [container-type:inline-size]">
    <motion.div
      initial={reduce ? false : 'hidden'}
      whileInView="show"
      viewport={{ once: true, margin: '0px 0px -5% 0px' }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.055 } } }}
      className="group font-display font-extrabold tracking-tight whitespace-nowrap select-none text-white/[0.07] text-[13.1cqw] leading-[1.1] pb-[0.15em]"
    >
      {WORDMARK.split('').map((ch, i) => (
        <motion.span
          key={i}
          className="inline-block"
          variants={{
            hidden: { y: '0.6em', opacity: 0 },
            show: { y: 0, opacity: 1, transition: { duration: 0.9, ease: EASE } },
          }}
        >
          <span
            className="inline-block transition-[color,transform] duration-500 ease-out group-hover:text-coconut group-hover:-translate-y-[0.06em]"
            style={{ transitionDelay: `${i * 30}ms` }}
          >
            {ch}
          </span>
        </motion.span>
      ))}
    </motion.div>
  </div>
);
