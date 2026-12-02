import React, { useEffect, useState } from 'react';
import {
  Linkedin,
  Globe,
  Mail,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  Building2,
  Sparkles,
  MapPin,
  Briefcase,
  Copy,
  Check,
  ArrowRight,
  Code2,
  Compass
} from 'lucide-react';
import { safeJsonLdStringify } from '../lib/sanitizeHtml';

interface CeoProfilePageProps {
  onNavigate: (path: string) => void;
  variant?: 'ceo' | 'founder';
}

export const CeoProfilePage: React.FC<CeoProfilePageProps> = ({ onNavigate, variant }) => {
  const isFounderRoute =
    variant === 'founder' ||
    (typeof window !== 'undefined' && window.location.pathname.toLowerCase() === '/founder');
  const [copiedEmail, setCopiedEmail] = useState(false);

  const contactEmail = 'info@gareeb.site';
  const personalWebsiteUrl = 'https://gareeb.site';
  const linkedInUrl =
    'https://www.linkedin.com/in/nidhaaul-gareeb-714055340?utm_source=share_via&utm_content=profile&utm_medium=member_android';
  const ceoPhotoPath = '/assets/media/image_8bdc6726.png';

  // Dynamic SEO & Structured Data Injection for Search Engines
  useEffect(() => {
    const pagePath = isFounderRoute ? '/founder' : '/ceo';
    const originalTitle = document.title;
    document.title = isFounderRoute
      ? 'Founder & CEO M.N Nidhaaul Gareeb – Founder of JobSmart.lk'
      : 'Founder & CEO M.N Nidhaaul Gareeb | JobSmart.lk';

    // Meta Description
    let metaDescription = document.querySelector('meta[name="description"]');
    const prevDesc = metaDescription?.getAttribute('content') || '';
    if (!metaDescription) {
      metaDescription = document.createElement('meta');
      metaDescription.setAttribute('name', 'description');
      document.head.appendChild(metaDescription);
    }
    metaDescription.setAttribute(
      'content',
      'Official profile of Founder & CEO M.N Nidhaaul Gareeb (M.N.N. Gareeb), Founder and Chief Executive Officer of JobSmart.lk. Software Developer and Entrepreneur leading verified digital recruitment across Sri Lanka.'
    );

    // OpenGraph Tags
    const setMetaTag = (property: string, content: string) => {
      let tag = document.querySelector(`meta[property="${property}"]`);
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute('property', property);
        document.head.appendChild(tag);
      }
      tag.setAttribute('content', content);
    };

    setMetaTag('og:title', 'Founder & CEO M.N Nidhaaul Gareeb – JobSmart.lk');
    setMetaTag(
      'og:description',
      'Official profile of Founder & CEO M.N Nidhaaul Gareeb, Founder & Chief Executive Officer of JobSmart.lk. Software Developer & Entrepreneur in Sri Lanka.'
    );
    setMetaTag('og:type', 'profile');
    setMetaTag('og:image', `${window.location.origin}${ceoPhotoPath}`);
    setMetaTag('og:url', `${window.location.origin}${pagePath}`);

    // Schema.org Person & Organization JSON-LD Script
    const scriptId = 'jobsmart-ceo-jsonld';
    let scriptTag = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!scriptTag) {
      scriptTag = document.createElement('script');
      scriptTag.id = scriptId;
      scriptTag.type = 'application/ld+json';
      document.head.appendChild(scriptTag);
    }

    const structuredData = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Person',
          '@id': `${window.location.origin}/ceo#person`,
          name: 'M.N.N. Gareeb',
          alternateName: ['M.N Nidhaaul Gareeb', 'Nidhaaul Gareeb'],
          givenName: 'Nidhaaul',
          familyName: 'Gareeb',
          jobTitle: 'Founder & CEO',
          description:
            'Software Developer & Entrepreneur. Founder and Chief Executive Officer of JobSmart.lk, Sri Lanka’s dedicated recruitment and job search platform.',
          image: `${window.location.origin}${ceoPhotoPath}`,
          url: `${window.location.origin}/ceo`,
          sameAs: [linkedInUrl, personalWebsiteUrl, `${window.location.origin}/founder`],
          worksFor: {
            '@type': 'Organization',
            '@id': `${window.location.origin}/#organization`,
            name: 'Jobsmart.lk',
            url: window.location.origin,
            logo: `${window.location.origin}/assets/media/image_8bdc6726.png`,
            founder: {
              '@type': 'Person',
              name: 'M.N Nidhaaul Gareeb',
            },
            contactPoint: {
              '@type': 'ContactPoint',
              email: contactEmail,
              contactType: 'Executive Office',
              areaServed: 'LK',
            },
          },
          knowsAbout: [
            'Software Development',
            'Full-Stack Web Engineering',
            'Digital Recruitment Platforms',
            'Entrepreneurship',
            'Technology Ventures',
          ],
        },
        {
          '@type': 'ProfilePage',
          '@id': `${window.location.origin}/ceo#webpage`,
          url: `${window.location.origin}/ceo`,
          name: 'M.N Nidhaaul Gareeb – Leadership Profile',
          isPartOf: {
            '@type': 'WebSite',
            '@id': `${window.location.origin}/#website`,
            name: 'Jobsmart.lk',
            url: window.location.origin,
          },
          about: {
            '@id': `${window.location.origin}/ceo#person`,
          },
          primaryImageOfPage: {
            '@type': 'ImageObject',
            contentUrl: `${window.location.origin}${ceoPhotoPath}`,
          },
        },
      ],
    };

    scriptTag.text = safeJsonLdStringify(structuredData);

    return () => {
      document.title = originalTitle;
      if (metaDescription && prevDesc) {
        metaDescription.setAttribute('content', prevDesc);
      }
      const existingScript = document.getElementById(scriptId);
      if (existingScript) existingScript.remove();
    };
  }, [isFounderRoute]);

  const handleCopyEmail = () => {
    navigator.clipboard.writeText(contactEmail);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2500);
  };

  return (
    <div className="bg-slate-50 text-slate-900 min-h-screen">
      {/* ============================================================== */}
      {/* 1. EXECUTIVE HERO SECTION (Jobsmart Signature Deep Blue/Slate) */}
      {/* ============================================================== */}
      <section className="relative bg-ink text-white pt-16 pb-20 sm:pt-24 sm:pb-28 overflow-hidden">
        <div aria-hidden="true" className="absolute -top-40 -right-40 w-[520px] h-[520px] rounded-full bg-coconut/25 blur-3xl animate-bob pointer-events-none" />
        <div aria-hidden="true" className="absolute -bottom-48 -left-40 w-[420px] h-[420px] rounded-full bg-coconut/10 blur-3xl pointer-events-none" />
        {/* Subtle radial tech background grid */}
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#f07f1f_1px,transparent_1px)] [background-size:24px_24px] pointer-events-none" />

        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="flex flex-col items-center text-center">
            {/* Verified Official Badge */}
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-coconut bg-white/5 border border-white/15 px-3.5 py-1.5 rounded-full mb-8 shadow-xs">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
              <span>Official Leadership Profile · Jobsmart.lk</span>
            </div>

            {/* CEO Photograph (Circular PNG with Official Dual-Ring Border & Hover Animation) */}
            <div className="relative group mb-7">
              {/* Animated ambient glow ring */}
              <div className="absolute -inset-1.5 bg-gradient-to-r from-coconut via-blue-300 to-coconut rounded-full blur-md opacity-70 group-hover:opacity-100 transition duration-700 group-hover:scale-105" />

              {/* Outer border ring */}
              <div className="relative w-44 h-44 sm:w-56 sm:h-56 rounded-full p-1.5 bg-gradient-to-b from-slate-200 via-slate-400 to-slate-700 shadow-2xl">
                {/* Inner circular photo frame */}
                <div className="w-full h-full rounded-full overflow-hidden bg-white border-2 border-white/40 shadow-inner">
                  <img
                    src={ceoPhotoPath}
                    alt="M.N Nidhaaul Gareeb – Founder & CEO, Jobsmart.lk"
                    className="w-full h-full object-cover object-center scale-[1.08] group-hover:scale-[1.15] transition-transform duration-500 ease-out"
                    loading="eager"
                  />
                </div>
              </div>

              {/* Verified Badge Icon Overlap */}
              <div
                className="absolute bottom-2 right-2 sm:bottom-3 sm:right-3 bg-coconut text-white p-2 sm:p-2.5 rounded-full shadow-lg border-2 border-ink flex items-center justify-center"
                title="Verified Executive Officer"
              >
                <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
            </div>

            {/* Full Name & Titles */}
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
              Founder &amp; CEO M.N Nidhaaul Gareeb
            </h1>
            <p className="text-xs sm:text-sm font-medium text-slate-300 mt-1">
              (M.N.N. Gareeb)
            </p>

            <p className="text-lg sm:text-xl font-semibold text-blue-400 mt-2.5 tracking-tight">
              Founder &amp; Chief Executive Officer of JobSmart.lk
            </p>

            <p className="text-sm sm:text-base text-slate-300 font-medium mt-1">
              Software Developer &amp; Entrepreneur
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-slate-400 mt-3 font-medium">
              <span className="flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-blue-400" />
                <span>Jobsmart.lk</span>
              </span>
              <span className="text-slate-600">·</span>
              <span className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                <span>Sri Lanka</span>
              </span>
              <span className="text-slate-600">·</span>
              <span className="flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-blue-300" />
                <span>Executive Leadership</span>
              </span>
            </div>

            {/* Primary Action Buttons (LinkedIn, Website, Contact Email) */}
            <div className="flex flex-wrap items-center justify-center gap-3 mt-8">
              {/* LinkedIn Button */}
              <a
                href={linkedInUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-[#0A66C2] hover:bg-[#004182] text-white font-bold text-xs sm:text-sm px-5 py-3 rounded-xl shadow-lg transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
              >
                <Linkedin className="w-4 h-4 fill-current" />
                <span>Connect on LinkedIn</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-80" />
              </a>

              {/* Personal Website Button */}
              <a
                href={personalWebsiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs sm:text-sm px-5 py-3 rounded-xl border border-slate-700 shadow-md transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
              >
                <Globe className="w-4 h-4 text-blue-300" />
                <span>Gareeb.site</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-70" />
              </a>

              {/* Email Contact Button */}
              <a
                href={`mailto:${contactEmail}`}
                className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm px-5 py-3 rounded-xl shadow-md transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
              >
                <Mail className="w-4 h-4" />
                <span>Contact via Email</span>
              </a>
            </div>

            {/* Email quick-copy bar */}
            <div className="mt-4 flex items-center justify-center gap-2 text-xs text-slate-400 font-mono">
              <span>Direct: {contactEmail}</span>
              <button
                type="button"
                onClick={handleCopyEmail}
                className="inline-flex items-center gap-1 text-[11px] text-blue-400 hover:text-blue-300 font-semibold cursor-pointer transition-colors"
                title="Copy email address"
              >
                {copiedEmail ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-400" />
                    <span className="text-emerald-400">Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================== */}
      {/* 2. BIOGRAPHY & STRATEGIC VISION (Bento-Grid Content Section)  */}
      {/* ============================================================== */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 -mt-8 relative z-20 pb-20">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Card 1: Biography & Leadership Background */}
          <div className="md:col-span-7 bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 text-blue-700">
              <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center font-bold">
                <Code2 className="w-4 h-4 text-blue-700" />
              </div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                Executive Biography &amp; Professional Background
              </h2>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              <strong>M.N Nidhaaul Gareeb</strong> is a Sri Lankan software developer and technology entrepreneur. As the Founder and Chief Executive Officer of <strong>Jobsmart.lk</strong>, he leads platform strategy, engineering architecture, and digital operations to build Sri Lanka’s most trusted job recruitment and employment directory.
            </p>

            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              With a background in full-stack software development and digital venture creation, he conceptualized Jobsmart.lk to solve widespread regional recruitment fragmentation—bridging the gap between corporate employers, growing local businesses, and job seekers across all provinces in Sri Lanka.
            </p>

            <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-2 text-xs">
              <span className="px-3 py-1 bg-slate-100 text-slate-700 font-medium rounded-lg">
                Full-Stack Architecture
              </span>
              <span className="px-3 py-1 bg-slate-100 text-slate-700 font-medium rounded-lg">
                Employment Technology
              </span>
              <span className="px-3 py-1 bg-slate-100 text-slate-700 font-medium rounded-lg">
                Digital Entrepreneurship
              </span>
            </div>
          </div>

          {/* Card 2: Company Vision & Platform Mission */}
          <div className="md:col-span-5 bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 text-blue-700">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center font-bold">
                <Compass className="w-4 h-4 text-emerald-700" />
              </div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                Company Vision
              </h2>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Under Nidhaaul Gareeb’s leadership, Jobsmart.lk is built upon a single focused mission:
            </p>

            <blockquote className="p-4 bg-slate-50 border-l-2 border-blue-600 text-xs sm:text-sm font-medium text-slate-800 rounded-r-xl italic leading-relaxed">
              “To democratize verified career opportunities for every Sri Lankan job seeker—regardless of district or background—while equipping employers with fast, modern, and trustworthy recruitment tools.”
            </blockquote>

            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
              This vision drives our continuous investment in district-level job discovery, instant multi-channel social distribution, verified employer listings, and partner referral incentives.
            </p>
          </div>
        </div>

        {/* ============================================================== */}
        {/* 3. KEY PLATFORM PILLARS (Under Executive Leadership)          */}
        {/* ============================================================== */}
        <div className="mt-8 bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">
              Platform Foundations
            </h3>
            <h4 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight mt-1">
              Core Principles Established Under Company Leadership
            </h4>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="p-5 rounded-xl bg-slate-50 border border-slate-100 space-y-2">
              <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs">
                01
              </div>
              <h5 className="text-sm font-bold text-slate-900">
                All 25 Districts Island-Wide Reach
              </h5>
              <p className="text-xs text-slate-600 leading-relaxed">
                Breaking Colombo-centric employment barriers by connecting candidates and regional employers across every district in Sri Lanka.
              </p>
            </div>

            <div className="p-5 rounded-xl bg-slate-50 border border-slate-100 space-y-2">
              <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs">
                02
              </div>
              <h5 className="text-sm font-bold text-slate-900">
                Verified Vacancies &amp; Anti-Fraud Rigor
              </h5>
              <p className="text-xs text-slate-600 leading-relaxed">
                Manual and automated administrative review workflows ensuring job seekers only apply to legitimate, verified opportunities.
              </p>
            </div>

            <div className="p-5 rounded-xl bg-slate-50 border border-slate-100 space-y-2">
              <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs">
                03
              </div>
              <h5 className="text-sm font-bold text-slate-900">
                Community-Driven Partner Growth
              </h5>
              <p className="text-xs text-slate-600 leading-relaxed">
                Empowering independent Sri Lankan job referrers through our dedicated Partner CRM, link tracking, and transparent payouts.
              </p>
            </div>
          </div>
        </div>

        {/* ============================================================== */}
        {/* 4. VERIFIED CONTACT & OFFICIAL INQUIRIES CARD                 */}
        {/* ============================================================== */}
        <div className="mt-8 bg-ink text-white rounded-2xl p-6 sm:p-8 shadow-md">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1.5 max-w-xl">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-950/80 border border-emerald-800 px-3 py-1 rounded-full">
                <Sparkles className="w-3 h-3" />
                <span>Executive Office &amp; Partnerships</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Connect Directly with Company Leadership
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                For corporate partnerships, media inquiries, or technical collaborations with Jobsmart.lk, reach out directly through the verified channels below.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
              <a
                href={linkedInUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 bg-[#0A66C2] hover:bg-[#004182] text-white font-bold text-xs px-4 py-3 rounded-xl transition-colors cursor-pointer"
              >
                <Linkedin className="w-4 h-4 fill-current" />
                <span>LinkedIn Message</span>
              </a>

              <a
                href={`mailto:${contactEmail}`}
                className="inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs px-4 py-3 rounded-xl transition-colors cursor-pointer"
              >
                <Mail className="w-4 h-4 text-blue-700" />
                <span>info@gareeb.site</span>
              </a>
            </div>
          </div>
        </div>

        {/* Internal Links for Discoverability (/ceo, /founder, /jobs, /interview-prep, /blog) */}
        <div className="mt-8 bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-xs text-slate-600 text-center sm:text-left">
            <span className="font-bold text-slate-900">Official Leadership Pages: </span>
            <a
              href="/ceo"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/ceo');
              }}
              className={`underline underline-offset-4 font-semibold mr-3 ${
                !isFounderRoute ? 'text-blue-700' : 'text-slate-600 hover:text-blue-700'
              }`}
            >
              CEO Profile (/ceo)
            </a>
            <a
              href="/founder"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/founder');
              }}
              className={`underline underline-offset-4 font-semibold mr-3 ${
                isFounderRoute ? 'text-blue-700' : 'text-slate-600 hover:text-blue-700'
              }`}
            >
              Founder Profile (/founder)
            </a>
            <a
              href="/md"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/md');
              }}
              className="underline underline-offset-4 font-semibold text-slate-600 hover:text-blue-700"
            >
              Managing Director (/md)
            </a>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-semibold">
            <button
              type="button"
              onClick={() => onNavigate('/jobs')}
              className="text-blue-700 hover:text-blue-800 cursor-pointer"
            >
              Browse Jobs
            </button>
            <span className="text-slate-300">·</span>
            <button
              type="button"
              onClick={() => onNavigate('/interview-prep')}
              className="text-blue-700 hover:text-blue-800 cursor-pointer"
            >
              Interview Preparation
            </button>
            <span className="text-slate-300">·</span>
            <button
              type="button"
              onClick={() => onNavigate('/blog')}
              className="text-blue-700 hover:text-blue-800 cursor-pointer"
            >
              Career Blog
            </button>
            <span className="text-slate-300">·</span>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <span>JobSmart.lk Home</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
