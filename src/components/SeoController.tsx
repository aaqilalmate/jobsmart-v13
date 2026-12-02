import React, { useEffect, useMemo } from 'react';
import { INITIAL_CATEGORIES, SRI_LANKA_DISTRICTS } from '../data/sriLankanData';

interface SeoControllerProps {
  currentPath: string;
}

interface RouteSeoProfile {
  title: string;
  description: string;
  canonicalPath: string;
  headingSrOnly: string;
  summarySrOnly: string;
  keywords: string[];
  sinhalaKeywords: string[];
  tamilKeywords: string[];
  breadcrumbName?: string;
}

// ============================================================================
// COMPLETE 100-KEYWORD CLUSTERS (ENGLISH, SINHALA, TAMIL — NON-VISIBLE LAYER)
// ============================================================================
const HOMEPAGE_BROAD_KEYWORDS = [
  'jobs in sri lanka',
  'job vacancies sri lanka',
  'job vacancies',
  'today job vacancies',
  'job vacancies today sri lanka',
  'latest jobs sri lanka',
  'private jobs sri lanka',
  'apply online jobs sri lanka',
  'jobs near me sri lanka',
  'topjobs',
  'top jobs',
  'ikman jobs',
  'xpressjobs',
  'careers360 sri lanka',
  'maruads jobs',
  'jobeka sri lanka',
  'sri lanka job bank',
  'job application form sri lanka',
  'job results sri lanka',
];

const SINHALA_KEYWORDS = [
  'රැකියා',
  'රැකියා ඇබෑර්තු',
  'අද රැකියා',
  'රජයේ රැකියා',
  'පුද්ගලික රැකියා',
  'කොළඹ රැකියා',
  'ගුරු රැකියා',
  'ගෙදර සිට රැකියා',
  'අර්ධකාලීන රැකියා',
];

const TAMIL_KEYWORDS = [
  'வேலைவாய்ப்பு',
  'இலங்கை வேலைவாய்ப்பு',
  'அரசாங்க வேலைகள்',
  'தனியார் வேலைகள்',
  'கொழும்பு வேலைவாய்ப்பு',
];

const GOVERNMENT_KEYWORDS = [
  'government job vacancies',
  'government jobs',
  'government jobs 2026',
  'government job exam sri lanka',
  'government job application sri lanka',
  'government gazette sri lanka',
  'government job gazette',
  'latest government vacancies',
  'job results sri lanka',
  'රජයේ රැකියා',
  'அரசாங்க வேலைகள்',
];

const REMOTE_WORK_FROM_HOME_KEYWORDS = [
  'work from home jobs sri lanka',
  'remote jobs sri lanka',
  'online jobs sri lanka',
  'data entry jobs sri lanka',
  'online typing jobs sri lanka',
  'freelance jobs sri lanka',
  'ගෙදර සිට රැකියා',
];

const PART_TIME_STUDENT_KEYWORDS = [
  'part time jobs sri lanka',
  'weekend jobs sri lanka',
  'student jobs sri lanka',
  'after A level jobs sri lanka',
  'after O level jobs sri lanka',
  'jobs for school leavers sri lanka',
  'internships sri lanka',
  'jobs without experience sri lanka',
  'අර්ධකාලීන රැකියා',
];

const WALK_IN_AND_GENERAL_KEYWORDS = [
  'walk in interview sri lanka',
  'jobs with accommodation sri lanka',
  'jobs for females sri lanka',
  'jobs for males sri lanka',
  'jobs without experience sri lanka',
  'job application form sri lanka',
];

const DISTRICT_KEYWORD_MAP: Record<string, string[]> = {
  colombo: [
    'jobs colombo',
    'job vacancies colombo',
    'private jobs sri lanka',
    'office jobs sri lanka',
    'කොළඹ රැකියා',
    'கொழும்பு வேலைவாய்ப்பு',
  ],
  kandy: ['job vacancies kandy', 'jobs in sri lanka', 'private jobs sri lanka', 'hotel jobs sri lanka'],
  gampaha: ['job vacancies gampaha', 'job vacancies negombo', 'factory jobs sri lanka', 'office jobs sri lanka'],
  negombo: ['job vacancies negombo', 'hotel jobs sri lanka', 'airport jobs sri lanka', 'job vacancies gampaha'],
  kurunegala: ['job vacancies kurunegala', 'jobs in sri lanka', 'sales jobs sri lanka', 'bank jobs sri lanka'],
  galle: ['job vacancies galle', 'hotel jobs sri lanka', 'hotel vacancies sri lanka', 'private jobs sri lanka'],
  jaffna: ['job vacancies jaffna', 'இலங்கை வேலைவாய்ப்பு', 'teaching jobs sri lanka', 'bank jobs sri lanka'],
};

const CATEGORY_KEYWORD_MAP: Record<string, string[]> = {
  'it-software': ['IT jobs sri lanka', 'IT vacancies sri lanka', 'remote jobs sri lanka', 'work from home jobs sri lanka'],
  'information-technology': ['IT jobs sri lanka', 'IT vacancies sri lanka', 'data entry jobs sri lanka', 'online jobs sri lanka'],
  'banking-insurance': ['bank jobs sri lanka', 'bank vacancies sri lanka', 'accounting jobs sri lanka', 'after A level jobs sri lanka'],
  'banking-finance': ['bank jobs sri lanka', 'bank vacancies sri lanka', 'accountant vacancies sri lanka', 'office jobs sri lanka'],
  'accounting-finance': ['accounting jobs sri lanka', 'accountant vacancies sri lanka', 'bank jobs sri lanka', 'internships sri lanka'],
  'accounting-auditing': ['accounting jobs sri lanka', 'accountant vacancies sri lanka', 'office jobs sri lanka'],
  'education': ['teaching jobs sri lanka', 'teaching vacancies sri lanka', 'ගුරු රැකියා', 'part time jobs sri lanka'],
  'healthcare': ['nursing jobs sri lanka', 'nursing vacancies sri lanka', 'jobs for females sri lanka'],
  'healthcare-medical': ['nursing jobs sri lanka', 'nursing vacancies sri lanka', 'private jobs sri lanka'],
  'hospitality-tourism': ['hotel jobs sri lanka', 'hotel vacancies sri lanka', 'jobs with accommodation sri lanka', 'airport jobs sri lanka'],
  'engineering': ['engineering jobs sri lanka', 'construction jobs sri lanka', 'factory jobs sri lanka'],
  'engineering-technical': ['engineering jobs sri lanka', 'factory jobs sri lanka', 'airport jobs sri lanka'],
  'sales-marketing': ['sales jobs sri lanka', 'marketing jobs sri lanka', 'walk in interview sri lanka', 'jobs without experience sri lanka'],
  'human-resources': ['HR jobs sri lanka', 'office jobs sri lanka', 'private jobs sri lanka'],
  'hr-administration': ['HR jobs sri lanka', 'office jobs sri lanka', 'data entry jobs sri lanka'],
  'administration': ['office jobs sri lanka', 'data entry jobs sri lanka', 'online typing jobs sri lanka', 'jobs for females sri lanka'],
  'customer-service': ['customer service jobs sri lanka', 'work from home jobs sri lanka', 'after O level jobs sri lanka', 'after A level jobs sri lanka'],
  'customer-support': ['customer service jobs sri lanka', 'online jobs sri lanka', 'part time jobs sri lanka'],
  'retail-supermarket': ['cashier jobs sri lanka', 'sales jobs sri lanka', 'walk in interview sri lanka', 'jobs without experience sri lanka'],
  'logistics-transportation': ['driver jobs sri lanka', 'airport jobs sri lanka', 'jobs for males sri lanka'],
  'supply-chain-logistics': ['driver jobs sri lanka', 'factory jobs sri lanka', 'airport jobs sri lanka'],
  'construction': ['construction jobs sri lanka', 'engineering jobs sri lanka', 'jobs for males sri lanka'],
  'manufacturing': ['factory jobs sri lanka', 'jobs with accommodation sri lanka', 'jobs without experience sri lanka'],
  'labour-general-workers': ['security jobs sri lanka', 'factory jobs sri lanka', 'driver jobs sri lanka', 'jobs with accommodation sri lanka'],
  'housekeeping': ['hotel jobs sri lanka', 'security jobs sri lanka', 'jobs with accommodation sri lanka'],
  'government-public-sector': GOVERNMENT_KEYWORDS,
};

const ALL_100_KEYWORDS_DEDUPED = Array.from(
  new Set([
    ...HOMEPAGE_BROAD_KEYWORDS,
    ...SINHALA_KEYWORDS,
    ...TAMIL_KEYWORDS,
    ...GOVERNMENT_KEYWORDS,
    ...REMOTE_WORK_FROM_HOME_KEYWORDS,
    ...PART_TIME_STUDENT_KEYWORDS,
    ...WALK_IN_AND_GENERAL_KEYWORDS,
    ...Object.values(DISTRICT_KEYWORD_MAP).flat(),
    ...Object.values(CATEGORY_KEYWORD_MAP).flat(),
  ])
);

export const SeoController: React.FC<SeoControllerProps> = ({ currentPath }) => {
  const [pathname, rawSearch] = currentPath.split('?');
  const searchParams = useMemo(() => new URLSearchParams(rawSearch || ''), [rawSearch]);

  const seoProfile = useMemo<RouteSeoProfile>(() => {
    // Skip overriding /ceo, /founder, and individual /blog/:slug posts because those pages manage their own schema & titles
    if (pathname === '/ceo' || pathname === '/founder') {
      const isFounder = pathname === '/founder';
      return {
        title: isFounder
          ? 'M.N.N. Gareeb (M.N Nidhaaul Gareeb) – Founder of JobSmart.lk'
          : 'M.N.N. Gareeb (M.N Nidhaaul Gareeb) – Founder & CEO | JobSmart.lk',
        description:
          'Official executive leadership profile of M.N.N. Gareeb (M.N Nidhaaul Gareeb), Founder & CEO of JobSmart.lk. Software Developer and Entrepreneur in Sri Lanka.',
        canonicalPath: isFounder ? '/founder' : '/ceo',
        headingSrOnly: 'M.N.N. Gareeb (M.N Nidhaaul Gareeb) – Founder & CEO of JobSmart.lk',
        summarySrOnly:
          'Official company leadership profile of M.N.N. Gareeb, Software Developer and Entrepreneur leading JobSmart.lk.',
        keywords: [
          'M.N.N. Gareeb',
          'M.N Nidhaaul Gareeb',
          'JobSmart.lk CEO',
          'JobSmart.lk Founder',
          'Jobsmart Sri Lanka Founder',
        ],
        sinhalaKeywords: SINHALA_KEYWORDS,
        tamilKeywords: TAMIL_KEYWORDS,
        breadcrumbName: isFounder ? 'Founder Profile' : 'Founder & CEO',
      };
    }

    if (pathname === '/md') {
      return {
        title: 'M.A. Aaqil – Managing Director (MD) | Jobsmart.lk',
        description:
          'Official leadership profile of M.A. Aaqil, Managing Director (MD) of Jobsmart.lk. Learn about the Managing Director’s vision for connecting employers with job seekers across Sri Lanka.',
        canonicalPath: '/md',
        headingSrOnly: 'M.A. Aaqil – Managing Director (MD) of Jobsmart.lk',
        summarySrOnly:
          'Official Managing Director (MD) leadership profile of M.A. Aaqil at Jobsmart.lk.',
        keywords: [
          'Jobsmart.lk Managing Director',
          'Jobsmart.lk MD',
          'M.A. Aaqil',
          'M.A. Aaqil Jobsmart',
          'Managing Director of Jobsmart.lk',
        ],
        sinhalaKeywords: SINHALA_KEYWORDS,
        tamilKeywords: TAMIL_KEYWORDS,
        breadcrumbName: 'Managing Director (MD)',
      };
    }

    if (pathname === '/interview-prep') {
      return {
        title: 'Interview Preparation Sri Lanka – Common Questions, Sample Answers & Practice | JobSmart.lk',
        description:
          'Prepare for job interviews in Sri Lanka with common HR and technical interview questions, sample answers, etiquette tips, and interactive STAR method practice exercises on JobSmart.lk.',
        canonicalPath: '/interview-prep',
        headingSrOnly:
          'Job Interview Preparation Guide, Sample Answers & Practical Exercises in Sri Lanka',
        summarySrOnly:
          'Master corporate, banking, IT, teaching, and entry-level job interviews in Sri Lanka with structured sample answers, tips, and interactive practice tools.',
        keywords: [
          'interview preparation sri lanka',
          'interview questions and answers sri lanka',
          'job interview tips sri lanka',
          ...HOMEPAGE_BROAD_KEYWORDS.slice(0, 6),
        ],
        sinhalaKeywords: SINHALA_KEYWORDS,
        tamilKeywords: TAMIL_KEYWORDS,
        breadcrumbName: 'Interview Preparation',
      };
    }

    if (pathname === '/blog' || pathname.startsWith('/blog/')) {
      return {
        title: 'Career Blog & Employment Insights in Sri Lanka | JobSmart.lk',
        description:
          'Read career advice, CV writing guides, salary insights, and Sri Lankan job market updates on the official JobSmart.lk Blog.',
        canonicalPath: pathname,
        headingSrOnly: 'JobSmart.lk Career Blog – Recruitment Guides & Sri Lanka Job Market Insights',
        summarySrOnly:
          'Published articles, interview guides, and career growth resources for Sri Lankan job seekers and employers.',
        keywords: [
          'career blog sri lanka',
          'cv writing sri lanka',
          'job market sri lanka',
          ...HOMEPAGE_BROAD_KEYWORDS.slice(0, 6),
        ],
        sinhalaKeywords: SINHALA_KEYWORDS,
        tamilKeywords: TAMIL_KEYWORDS,
        breadcrumbName: 'Career Blog',
      };
    }

    // 1. Dedicated Search-Intent Landing Pages
    if (pathname === '/government-jobs') {
      return {
        title: 'Government Job Vacancies in Sri Lanka 2026 & Gazette Jobs | Jobsmart.lk',
        description:
          'Browse the latest Sri Lanka government job vacancies 2026, government gazette notifications, public sector exams, and online applications on Jobsmart.lk.',
        canonicalPath: '/government-jobs',
        headingSrOnly:
          'Government Job Vacancies 2026, Gazette Notifications & Public Sector Careers in Sri Lanka',
        summarySrOnly:
          'Find verified government job vacancies, government gazette Sri Lanka updates, government job exam notifications, and public sector application forms across all 25 districts.',
        keywords: [...GOVERNMENT_KEYWORDS, ...HOMEPAGE_BROAD_KEYWORDS.slice(0, 6)],
        sinhalaKeywords: SINHALA_KEYWORDS,
        tamilKeywords: TAMIL_KEYWORDS,
        breadcrumbName: 'Government Jobs Sri Lanka',
      };
    }

    if (pathname === '/work-from-home-jobs') {
      return {
        title: 'Work From Home, Remote & Online Jobs in Sri Lanka | Jobsmart.lk',
        description:
          'Find genuine work from home jobs in Sri Lanka, remote IT careers, online typing jobs, data entry positions, and freelance opportunities on Jobsmart.lk.',
        canonicalPath: '/work-from-home-jobs',
        headingSrOnly:
          'Work From Home Jobs, Remote Careers, Online Data Entry & Freelance Jobs in Sri Lanka',
        summarySrOnly:
          'Apply online for verified work from home jobs in Sri Lanka, remote software development, customer service, data entry, and online typing vacancies.',
        keywords: [...REMOTE_WORK_FROM_HOME_KEYWORDS, ...PART_TIME_STUDENT_KEYWORDS.slice(0, 4)],
        sinhalaKeywords: SINHALA_KEYWORDS,
        tamilKeywords: TAMIL_KEYWORDS,
        breadcrumbName: 'Work From Home & Remote Jobs',
      };
    }

    if (pathname === '/part-time-student-jobs' || pathname === '/school-leaver-internships') {
      return {
        title: 'Part-Time Jobs, Internships & School Leaver Vacancies in Sri Lanka | Jobsmart.lk',
        description:
          'Discover part-time jobs, weekend jobs, internships, and entry-level vacancies after O/L and A/L for school leavers and students in Sri Lanka.',
        canonicalPath: pathname,
        headingSrOnly:
          'Part-Time Jobs, Student Jobs, Internships & After O/L and A/L School Leaver Jobs in Sri Lanka',
        summarySrOnly:
          'Browse entry-level jobs without experience, internships in Sri Lanka, after A level and after O level banking, cashier, retail, and IT training opportunities.',
        keywords: [...PART_TIME_STUDENT_KEYWORDS, ...WALK_IN_AND_GENERAL_KEYWORDS],
        sinhalaKeywords: SINHALA_KEYWORDS,
        tamilKeywords: TAMIL_KEYWORDS,
        breadcrumbName: 'Part-Time & School Leaver Jobs',
      };
    }

    if (pathname === '/walk-in-interviews') {
      return {
        title: 'Walk-In Interviews & Urgent Job Vacancies in Sri Lanka | Jobsmart.lk',
        description:
          'Find today job vacancies and walk-in interviews in Sri Lanka. Immediate hiring for sales, cashier, customer service, hotel, driver, and factory jobs.',
        canonicalPath: '/walk-in-interviews',
        headingSrOnly:
          'Walk-In Interviews in Sri Lanka, Today Job Vacancies & Immediate Hiring Positions',
        summarySrOnly:
          'Explore urgent job vacancies today in Sri Lanka with direct walk-in interviews, jobs with accommodation, and positions for males and females across Colombo and all districts.',
        keywords: [...WALK_IN_AND_GENERAL_KEYWORDS, ...HOMEPAGE_BROAD_KEYWORDS.slice(0, 8)],
        sinhalaKeywords: SINHALA_KEYWORDS,
        tamilKeywords: TAMIL_KEYWORDS,
        breadcrumbName: 'Walk-In Interviews Sri Lanka',
      };
    }

    // 2. Category Pages (/categories/:slug or /jobs?category=...)
    const categorySlug = pathname.startsWith('/categories/')
      ? pathname.replace('/categories/', '')
      : searchParams.get('category');

    if (categorySlug && categorySlug !== 'all') {
      const matchedCat = INITIAL_CATEGORIES.find(
        (c) => c.slug === categorySlug || c.id === categorySlug
      );
      const catName = matchedCat ? matchedCat.name : categorySlug.replace(/-/g, ' ');
      const catKeywords = CATEGORY_KEYWORD_MAP[categorySlug] || [
        `${catName.toLowerCase()} jobs sri lanka`,
        `${catName.toLowerCase()} vacancies sri lanka`,
        'job vacancies sri lanka',
      ];
      return {
        title: `${catName} Jobs in Sri Lanka – Latest ${catName} Vacancies | Jobsmart.lk`,
        description: `Apply online for verified ${catName} jobs in Sri Lanka. Browse today's latest ${catName.toLowerCase()} vacancies in Colombo, Kandy, Gampaha, Galle, and all 25 districts on Jobsmart.lk.`,
        canonicalPath: `/categories/${matchedCat?.slug || categorySlug}`,
        headingSrOnly: `${catName} Job Vacancies in Sri Lanka – Private & Corporate Careers`,
        summarySrOnly: `Explore latest ${catName} vacancies in Sri Lanka. Direct WhatsApp, email, and online job applications for experienced professionals, graduates, and school leavers.`,
        keywords: [...catKeywords, ...HOMEPAGE_BROAD_KEYWORDS.slice(0, 6)],
        sinhalaKeywords: SINHALA_KEYWORDS,
        tamilKeywords: TAMIL_KEYWORDS,
        breadcrumbName: `${catName} Jobs`,
      };
    }

    // 3. District / Location Pages (/locations/:slug or /jobs?location=...)
    const locationSlug = pathname.startsWith('/locations/')
      ? pathname.replace('/locations/', '')
      : searchParams.get('location');

    if (locationSlug && locationSlug !== 'all') {
      const matchedLoc = SRI_LANKA_DISTRICTS.find(
        (l) => l.slug === locationSlug || l.id === locationSlug
      );
      const locName =
        locationSlug === 'negombo'
          ? 'Negombo'
          : matchedLoc
          ? matchedLoc.name
          : locationSlug.charAt(0).toUpperCase() + locationSlug.slice(1);
      const locKeywords = DISTRICT_KEYWORD_MAP[locationSlug.toLowerCase()] || [
        `job vacancies ${locName.toLowerCase()}`,
        `jobs ${locName.toLowerCase()}`,
        'jobs in sri lanka',
        'today job vacancies',
      ];
      return {
        title: `Jobs in ${locName} – Today Job Vacancies in ${locName}, Sri Lanka | Jobsmart.lk`,
        description: `Find the latest job vacancies in ${locName}, Sri Lanka. Browse private, corporate, banking, IT, teaching, hotel, retail, and part-time jobs in ${locName} on Jobsmart.lk.`,
        canonicalPath: `/locations/${matchedLoc?.slug || locationSlug.toLowerCase()}`,
        headingSrOnly: `Job Vacancies in ${locName} – Full-Time, Part-Time & Private Sector Jobs`,
        summarySrOnly: `Search and apply online for verified job vacancies in ${locName}. Updated daily with corporate, banking, IT, retail, driver, factory, and office jobs near ${locName}.`,
        keywords: [...locKeywords, ...HOMEPAGE_BROAD_KEYWORDS.slice(0, 6)],
        sinhalaKeywords: SINHALA_KEYWORDS,
        tamilKeywords: TAMIL_KEYWORDS,
        breadcrumbName: `Jobs in ${locName}`,
      };
    }

    // 4. All Jobs Explorer (/jobs)
    if (pathname === '/jobs' || pathname === '/search') {
      return {
        title: 'All Job Vacancies in Sri Lanka – Search Today Jobs Online | Jobsmart.lk',
        description:
          'Search all verified job vacancies in Sri Lanka by category, district, and salary. Explore IT, banking, accounting, teaching, nursing, hotel, engineering, and part-time jobs.',
        canonicalPath: '/jobs',
        headingSrOnly:
          'Browse All Job Vacancies in Sri Lanka – Private, Government, Remote & Part-Time Careers',
        summarySrOnly:
          'Complete Sri Lanka job bank and vacancy directory covering all 25 districts and 28 industries.',
        keywords: ALL_100_KEYWORDS_DEDUPED,
        sinhalaKeywords: SINHALA_KEYWORDS,
        tamilKeywords: TAMIL_KEYWORDS,
        breadcrumbName: 'All Job Vacancies',
      };
    }

    // 5. Advertise / Post a Job (/advertise, /post-job)
    if (pathname === '/advertise' || pathname === '/advertise/apply' || pathname === '/post-job') {
      return {
        title: 'Post a Job Vacancy in Sri Lanka – Employer Recruitment Advertising | Jobsmart.lk',
        description:
          'Publish your job vacancy on Jobsmart.lk and reach 23,000+ active Sri Lankan job seekers across our website, WhatsApp Community, WhatsApp Channel, and Facebook Page.',
        canonicalPath: pathname === '/post-job' ? '/post-job' : '/advertise',
        headingSrOnly: 'Employer Job Advertising & Recruitment Portal in Sri Lanka – Jobsmart.lk',
        summarySrOnly:
          'Post free website job listings or promote vacancies across Sri Lanka with custom job poster design.',
        keywords: [
          'post job sri lanka',
          'job advertising sri lanka',
          'topjobs sri lanka alternative',
          'xpressjobs alternative',
          'ikman jobs sri lanka',
          ...HOMEPAGE_BROAD_KEYWORDS.slice(0, 8),
        ],
        sinhalaKeywords: SINHALA_KEYWORDS,
        tamilKeywords: TAMIL_KEYWORDS,
        breadcrumbName: 'Post a Vacancy',
      };
    }

    // 6. Default: HOMEPAGE (Primary Ranking Destination for Broad Sri Lanka Keywords)
    return {
      title: 'Jobsmart.lk – #1 Job Vacancies in Sri Lanka | Today Private, IT, Bank & Government Jobs',
      description:
        'Find today job vacancies in Sri Lanka on Jobsmart.lk. Apply online for verified private, corporate, IT, banking, accounting, teaching, nursing, hotel, remote, and part-time jobs across all 25 districts.',
      canonicalPath: '/',
      headingSrOnly:
        'Jobsmart.lk – Sri Lanka’s Premier Job Portal for Private, Government, IT, Banking, Teaching & Remote Job Vacancies',
      summarySrOnly:
        'Discover today job vacancies in Sri Lanka across Colombo, Kandy, Gampaha, Kurunegala, Galle, Jaffna, and Negombo. Search full-time, part-time, work from home, walk-in interview, internship, after O/L and after A/L jobs for school leavers.',
      keywords: ALL_100_KEYWORDS_DEDUPED,
      sinhalaKeywords: SINHALA_KEYWORDS,
      tamilKeywords: TAMIL_KEYWORDS,
    };
  }, [pathname, searchParams]);

  useEffect(() => {
    // CeoProfilePage (/ceo, /founder), MdProfilePage (/md), individual Jobs (/jobs/:slug), and Blog posts (/blog/:slug) manage their own metadata & schema
    if (
      pathname === '/ceo' ||
      pathname === '/founder' ||
      pathname === '/md' ||
      pathname.startsWith('/blog/') ||
      pathname.startsWith('/jobs/')
    )
      return;

    const origin =
      typeof window !== 'undefined' && window.location.origin
        ? window.location.origin
        : 'https://jobsmart.lk';
    const canonicalUrl = `${origin}${seoProfile.canonicalPath === '/' ? '' : seoProfile.canonicalPath}`;

    // 1. Update Document Title
    document.title = seoProfile.title;

    // Helper to set or create meta tags
    const upsertMeta = (attrName: 'name' | 'property', attrValue: string, content: string) => {
      let el = document.querySelector(`meta[${attrName}="${attrValue}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attrName, attrValue);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    upsertMeta('name', 'description', seoProfile.description);
    upsertMeta('name', 'keywords', seoProfile.keywords.join(', '));
    upsertMeta(
      'name',
      'robots',
      pathname.startsWith('/editme') ||
      pathname.startsWith('/admin') ||
      pathname.startsWith('/referrer') ||
      pathname.startsWith('/refferer') ||
      pathname.startsWith('/staff001')
        ? 'noindex, nofollow'
        : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    );
    upsertMeta('name', 'geo.region', 'LK');
    upsertMeta('name', 'geo.placename', 'Sri Lanka');
    upsertMeta('name', 'language', 'English, Sinhala, Tamil');

    // OpenGraph & Twitter Card Updates
    upsertMeta('property', 'og:title', seoProfile.title);
    upsertMeta('property', 'og:description', seoProfile.description);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:locale', 'en_LK');
    upsertMeta('property', 'og:locale:alternate', 'si_LK');
    upsertMeta('name', 'twitter:title', seoProfile.title);
    upsertMeta('name', 'twitter:description', seoProfile.description);

    // Canonical Link
    let canonicalLink = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.setAttribute('href', canonicalUrl);

    // Hreflang Links for Sri Lanka (en-LK, si-LK, ta-LK, x-default)
    const hreflangs = ['en-LK', 'si-LK', 'ta-LK', 'x-default'];
    hreflangs.forEach((lang) => {
      let link = document.querySelector(
        `link[rel="alternate"][hreflang="${lang}"]`
      ) as HTMLLinkElement | null;
      if (!link) {
        link = document.createElement('link');
        link.setAttribute('rel', 'alternate');
        link.setAttribute('hreflang', lang);
        document.head.appendChild(link);
      }
      link.setAttribute('href', canonicalUrl);
    });

    // Inject Comprehensive Schema.org JSON-LD Graph
    const scriptId = 'jobsmart-global-seo-jsonld';
    let scriptEl = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = scriptId;
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }

    const breadcrumbItems = [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Jobs in Sri Lanka (Jobsmart.lk)',
        item: origin,
      },
    ];
    if (seoProfile.breadcrumbName && seoProfile.canonicalPath !== '/') {
      breadcrumbItems.push({
        '@type': 'ListItem',
        position: 2,
        name: seoProfile.breadcrumbName,
        item: canonicalUrl,
      });
    }

    const jsonLdGraph = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebSite',
          '@id': `${origin}/#website`,
          name: 'Jobsmart.lk',
          alternateName: [
            'Jobsmart Sri Lanka',
            'Sri Lanka Job Bank',
            'Top Jobs Sri Lanka Directory',
            'රැකියා ඇබෑර්තු ශ්‍රී ලංකා',
            'இலங்கை வேலைவாய்ப்பு',
          ],
          url: origin,
          inLanguage: ['en-LK', 'si-LK', 'ta-LK'],
          keywords: ALL_100_KEYWORDS_DEDUPED.join(', '),
          potentialAction: {
            '@type': 'SearchAction',
            target: {
              '@type': 'EntryPoint',
              urlTemplate: `${origin}/jobs?q={search_term_string}`,
            },
            'query-input': 'required name=search_term_string',
          },
        },
        {
          '@type': 'EmploymentAgency',
          '@id': `${origin}/#organization`,
          name: 'Jobsmart.lk',
          url: origin,
          logo: `${origin}/assets/media/82a6b71b-b6ef-4c17-b9ab-a400eb8df2ab_8d2ada0f.jpg`,
          image: `${origin}/assets/media/ab24e034-e4b3-46bc-a94f-d779914c1a8b_7467cf00.jpg`,
          description: seoProfile.description,
          areaServed: {
            '@type': 'Country',
            name: 'Sri Lanka',
            sameAs: 'https://en.wikipedia.org/wiki/Sri_Lanka',
          },
          address: {
            '@type': 'PostalAddress',
            addressLocality: 'Colombo',
            addressRegion: 'Western Province',
            addressCountry: 'LK',
          },
          contactPoint: {
            '@type': 'ContactPoint',
            telephone: '+94-72-031-2630',
            contactType: 'customer service',
            areaServed: 'LK',
            availableLanguage: ['English', 'Sinhala', 'Tamil'],
          },
          knowsAbout: ALL_100_KEYWORDS_DEDUPED,
        },
        {
          '@type': 'CollectionPage',
          '@id': `${canonicalUrl}#webpage`,
          url: canonicalUrl,
          name: seoProfile.title,
          description: seoProfile.description,
          isPartOf: { '@id': `${origin}/#website` },
          about: { '@id': `${origin}/#organization` },
          inLanguage: 'en-LK',
          keywords: seoProfile.keywords.join(', '),
        },
        {
          '@type': 'BreadcrumbList',
          '@id': `${canonicalUrl}#breadcrumb`,
          itemListElement: breadcrumbItems,
        },
        {
          '@type': 'FAQPage',
          '@id': `${canonicalUrl}#faq`,
          mainEntity: [
            {
              '@type': 'Question',
              name: 'How to find today job vacancies in Sri Lanka on Jobsmart.lk?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Jobsmart.lk updates verified private jobs, government job vacancies, IT jobs, bank jobs, teaching jobs, nursing vacancies, hotel jobs, and part-time jobs across all 25 districts in Sri Lanka including Colombo, Kandy, Gampaha, Kurunegala, Galle, Jaffna, and Negombo.',
              },
            },
            {
              '@type': 'Question',
              name: 'Are there work from home, online, part-time, and school leaver jobs in Sri Lanka?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Yes. Job seekers can filter for remote jobs, work from home jobs, online data entry jobs, part-time weekend jobs, internships, and entry-level vacancies after O/L and after A/L without prior experience.',
              },
            },
            {
              '@type': 'Question',
              name: 'ශ්‍රී ලංකාවේ අද රැකියා ඇබෑර්තු (රජයේ සහ පුද්ගලික රැකියා) සොයා ගන්නේ කෙසේද?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Jobsmart.lk හරහා කොළඹ රැකියා, පුද්ගලික රැකියා, රජයේ රැකියා, ගුරු රැකියා, ගෙදර සිට රැකියා සහ අර්ධකාලීන රැකියා ඇබෑර්තු සඳහා පහසුවෙන් අයදුම් කළ හැකිය.',
              },
            },
            {
              '@type': 'Question',
              name: 'இலங்கை வேலைவாய்ப்பு மற்றும் அரசாங்க, தனியார் வேலைகளை எவ்வாறு தேடுவது?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Jobsmart.lk இணையத்தளத்தில் கொழும்பு வேலைவாய்ப்பு, தனியார் வேலைகள் மற்றும் அரசாங்க வேலைகள் விபரங்களை உடனுக்குடன் பார்வையிட்டு விண்ணப்பிக்கலாம்.',
              },
            },
          ],
        },
      ],
    };

    scriptEl.text = JSON.stringify(jsonLdGraph);
  }, [pathname, seoProfile]);

  // Do not render duplicate sr-only blocks inside Admin or Referrer dashboards
  if (
    pathname.startsWith('/editme') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/referrer') ||
    pathname.startsWith('/refferer') ||
    pathname.startsWith('/staff001')
  ) {
    return null;
  }

  return (
    <div
      className="sr-only pointer-events-none select-none overflow-hidden"
      data-seo-layer="non-visible"
    >
      <article>
        <h2>{seoProfile.headingSrOnly}</h2>
        <p>{seoProfile.summarySrOnly}</p>

        {/* English Contextual Semantic Index (Non-Visible Layer) */}
        <section lang="en-LK">
          <h3>Sri Lanka Job Vacancies &amp; Career Directory</h3>
          <p>
            Homepage Broad &amp; Brand Alternative Directory: {HOMEPAGE_BROAD_KEYWORDS.join(', ')}.
            Search and apply online for {seoProfile.keywords.join(', ')}. Jobsmart.lk connects Sri
            Lankan job seekers with verified employers offering full-time, part-time, remote, work
            from home, walk-in interview, and internship career opportunities.
          </p>
        </section>

        {/* Sinhala Contextual Semantic Index (Non-Visible Layer) */}
        <section lang="si">
          <h3>ශ්‍රී ලංකාවේ රැකියා ඇබෑර්තු – Jobsmart.lk</h3>
          <p>
            {seoProfile.sinhalaKeywords.join(', ')} ඇතුළු දිවයිනේ දිස්ත්‍රික්ක 25 පුරා පවතින නවතම
            රැකියා අවස්ථා සඳහා අන්තර්ජාලයෙන් අයදුම් කරන්න.
          </p>
        </section>

        {/* Tamil Contextual Semantic Index (Non-Visible Layer) */}
        <section lang="ta">
          <h3>இலங்கை வேலைவாய்ப்பு விபரங்கள் – Jobsmart.lk</h3>
          <p>
            {seoProfile.tamilKeywords.join(', ')} மற்றும் இலங்கையின் அனைத்து மாவட்டங்களிலும் உள்ள
            புதிய வேலைவாய்ப்புகளுக்கு இணையம் வழியாக விண்ணப்பிக்கவும்.
          </p>
        </section>

        {/* Crawlable Internal Semantic Links for Search Engine Discovery */}
        <nav aria-label="Sri Lanka Job Search Categories and Districts">
          <ul>
            <li>
              <a href="/">Jobs in Sri Lanka – Today Job Vacancies</a>
            </li>
            <li>
              <a href="/jobs">Latest Job Vacancies Sri Lanka</a>
            </li>
            <li>
              <a href="/interview-prep">Interview Preparation Sri Lanka – Questions &amp; Sample Answers</a>
            </li>
            <li>
              <a href="/blog">JobSmart.lk Career Blog &amp; Hiring Insights</a>
            </li>
            <li>
              <a href="/ceo">M.N.N. Gareeb – Founder &amp; CEO of JobSmart.lk</a>
            </li>
            <li>
              <a href="/founder">M.N.N. Gareeb – Founder of JobSmart.lk</a>
            </li>
            <li>
              <a href="/md">M.A. Aaqil – Managing Director (MD) of Jobsmart.lk</a>
            </li>
            <li>
              <a href="/government-jobs">Government Job Vacancies 2026 &amp; Gazette Sri Lanka</a>
            </li>
            <li>
              <a href="/work-from-home-jobs">
                Work From Home, Remote, Online Typing &amp; Data Entry Jobs Sri Lanka
              </a>
            </li>
            <li>
              <a href="/part-time-student-jobs">
                Part-Time Jobs, Student Jobs, After A Level &amp; After O Level Jobs Sri Lanka
              </a>
            </li>
            <li>
              <a href="/school-leaver-internships">
                Internships &amp; Jobs for School Leavers Without Experience Sri Lanka
              </a>
            </li>
            <li>
              <a href="/walk-in-interviews">
                Walk-In Interview Jobs, Jobs With Accommodation, Male &amp; Female Vacancies
              </a>
            </li>
            <li>
              <a href="/locations/colombo">Job Vacancies Colombo</a>
            </li>
            <li>
              <a href="/locations/kandy">Job Vacancies Kandy</a>
            </li>
            <li>
              <a href="/locations/gampaha">Job Vacancies Gampaha</a>
            </li>
            <li>
              <a href="/locations/negombo">Job Vacancies Negombo</a>
            </li>
            <li>
              <a href="/locations/kurunegala">Job Vacancies Kurunegala</a>
            </li>
            <li>
              <a href="/locations/galle">Job Vacancies Galle</a>
            </li>
            <li>
              <a href="/locations/jaffna">Job Vacancies Jaffna</a>
            </li>
            <li>
              <a href="/categories/it-software">IT Jobs &amp; IT Vacancies Sri Lanka</a>
            </li>
            <li>
              <a href="/categories/banking-insurance">Bank Jobs &amp; Bank Vacancies Sri Lanka</a>
            </li>
            <li>
              <a href="/categories/accounting-finance">
                Accounting Jobs &amp; Accountant Vacancies Sri Lanka
              </a>
            </li>
            <li>
              <a href="/categories/education">Teaching Jobs &amp; Teaching Vacancies Sri Lanka</a>
            </li>
            <li>
              <a href="/categories/healthcare">Nursing Jobs &amp; Nursing Vacancies Sri Lanka</a>
            </li>
            <li>
              <a href="/categories/hospitality-tourism">
                Hotel Jobs &amp; Hotel Vacancies Sri Lanka
              </a>
            </li>
            <li>
              <a href="/categories/engineering">Engineering &amp; Construction Jobs Sri Lanka</a>
            </li>
            <li>
              <a href="/categories/sales-marketing">Sales &amp; Marketing Jobs Sri Lanka</a>
            </li>
            <li>
              <a href="/categories/human-resources">HR &amp; Office Jobs Sri Lanka</a>
            </li>
            <li>
              <a href="/categories/customer-service">Customer Service Jobs Sri Lanka</a>
            </li>
            <li>
              <a href="/categories/retail-supermarket">Cashier &amp; Retail Jobs Sri Lanka</a>
            </li>
            <li>
              <a href="/categories/logistics-transportation">
                Driver &amp; Airport Jobs Sri Lanka
              </a>
            </li>
            <li>
              <a href="/categories/manufacturing">
                Factory, Construction &amp; Security Jobs Sri Lanka
              </a>
            </li>
          </ul>
        </nav>
      </article>
    </div>
  );
};
