import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { EASE } from '../components/motion';
import { PageHero, PillTabs } from '../components/PageKit';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Lightbulb,
  MessageSquare,
  Play,
  Pause,
  RotateCcw,
  Search,
  Sparkles,
  Target,
  Briefcase,
  Award,
  ArrowRight,
  CheckSquare,
  Square,
  HelpCircle,
  MapPin,
  Building2,
  BadgeCheck,
} from 'lucide-react';
import { Job } from '../types';
import { apiClient } from '../lib/api';

interface InterviewPrepPageProps {
  onNavigate: (path: string) => void;
}

interface InterviewQuestionItem {
  id: string;
  category: 'General & HR' | 'IT & Software' | 'Banking & Finance' | 'Sales & Marketing' | 'Government & Corporate' | 'Fresh Graduates';
  question: string;
  whyAsked: string;
  sampleAnswer: string;
  keyTip: string;
}

const INTERVIEW_QUESTIONS: InterviewQuestionItem[] = [
  {
    id: 'q1',
    category: 'General & HR',
    question: 'Tell me about yourself and your professional background.',
    whyAsked:
      'Recruiters use this opening question to evaluate your communication clarity, confidence, and how well your career story aligns with the vacancy.',
    sampleAnswer:
      'I am a results-driven professional with over 3 years of experience in operations and client coordination in Colombo. In my current role, I streamlined daily order processing and improved customer response times by 30%. I am now looking to bring my organizational and problem-solving skills to a growing team like yours.',
    keyTip:
      'Use the Present–Past–Future formula (60–90 seconds). Avoid reciting your entire CV line by line.',
  },
  {
    id: 'q2',
    category: 'General & HR',
    question: 'Why do you want to work for our company?',
    whyAsked:
      'Employers want to see whether you researched their organization, products, and market reputation in Sri Lanka rather than mass-applying blindly.',
    sampleAnswer:
      'I have followed your company’s expansion across Sri Lanka, especially your recent digital transformation initiatives. Your focus on service reliability and employee growth matches my career goals, and I am excited to contribute my experience in customer lifecycle management to support your upcoming projects.',
    keyTip:
      'Mention 1–2 specific facts about the company (recent projects, industry leadership, or workplace values).',
  },
  {
    id: 'q3',
    category: 'General & HR',
    question: 'What are your salary expectations (in LKR)?',
    whyAsked:
      'HR teams verify whether your expectation fits their approved budget band for the role and experience level.',
    sampleAnswer:
      'Based on my 4 years of hands-on experience, industry benchmarks in Sri Lanka for this role, and the responsibilities we discussed, I am looking for a gross monthly package in the range of Rs. 120,000 to Rs. 145,000. However, I am flexible and open to discussing the overall compensation structure and benefits.',
    keyTip:
      'Always provide a researched LKR range rather than a single rigid figure, and express openness to total benefits.',
  },
  {
    id: 'q4',
    category: 'IT & Software',
    question: 'Describe a challenging technical bug or production issue you resolved under a tight deadline.',
    whyAsked:
      'Tech leads assess your debugging methodology, ownership under pressure, and ability to prevent recurring incidents.',
    sampleAnswer:
      'During a peak campaign release, our checkout API experienced intermittent timeouts due to unindexed database queries. I isolated the bottleneck using query logs, implemented composite indexing and caching, and reduced response latency from 4.2 seconds to 180ms within two hours—preventing any customer downtime.',
    keyTip:
      'Focus on your diagnostic process, the measurable fix, and what you documented to prevent future issues.',
  },
  {
    id: 'q5',
    category: 'IT & Software',
    question: 'How do you keep your technical skills updated while working full-time?',
    whyAsked:
      'Software and IT roles evolve rapidly; hiring managers value continuous self-learners.',
    sampleAnswer:
      'I dedicate time each week to reading official documentation, building small proof-of-concept projects, and participating in local Sri Lankan tech community discussions. Recently, I completed a practical certification in cloud deployment and applied automated CI/CD workflows to our team repository.',
    keyTip:
      'Highlight a recent tool, framework, or workflow you learned and actually applied.',
  },
  {
    id: 'q6',
    category: 'Banking & Finance',
    question: 'How do you ensure 100% accuracy and compliance when handling financial reconciliations?',
    whyAsked:
      'Banks, finance companies, and audit firms in Sri Lanka prioritize regulatory compliance, attention to detail, and risk control.',
    sampleAnswer:
      'I follow a structured two-tier verification checklist for every reconciliation batch. First, I cross-verify ledger entries against source vouchers and automated variance formulas. Second, I flag and document any discrepancy immediately before sign-off, which helped my previous branch pass three consecutive internal audits with zero findings.',
    keyTip:
      'Emphasize systematic checklists, SLFRS/accounting standards awareness, and audit readiness.',
  },
  {
    id: 'q7',
    category: 'Banking & Finance',
    question: 'How would you handle a dissatisfied walk-in customer or corporate client regarding a delayed transaction?',
    whyAsked:
      'Tests emotional intelligence, regulatory tact, and service recovery in customer-facing banking or finance roles.',
    sampleAnswer:
      'I listen calmly without interrupting, acknowledge their frustration, and immediately verify the transaction reference in the system. I then give them a transparent timeline, escalate to the relevant clearing unit if needed, and follow up personally by phone until the funds are confirmed.',
    keyTip:
      'Show empathy first, then clear verification and proactive follow-up.',
  },
  {
    id: 'q8',
    category: 'Sales & Marketing',
    question: 'How do you build a sales pipeline or achieve targets in a competitive Sri Lankan market?',
    whyAsked:
      'Sales managers want practical evidence of territory planning, relationship building, and conversion discipline.',
    sampleAnswer:
      'I segment prospects by high-value repeat accounts and new leads, schedule structured follow-ups via WhatsApp and in-person visits, and track conversion stages daily. In my previous territory, this consultative approach increased monthly repeat orders by 25% within one quarter.',
    keyTip:
      'Mention concrete metrics (targets achieved, percentage growth, or retention rates).',
  },
  {
    id: 'q9',
    category: 'Government & Corporate',
    question: 'How do you prioritize tasks when multiple senior managers assign urgent deadlines simultaneously?',
    whyAsked:
      'Evaluates time management, diplomatic communication, and structured execution in corporate and administrative environments.',
    sampleAnswer:
      'I assess each task by business impact and deadline urgency, organize them into a clear priority matrix, and proactively communicate realistic delivery times to each stakeholder. If two critical tasks conflict, I align with the managers early so expectations remain transparent and quality is never compromised.',
    keyTip:
      'Highlight proactive communication and structured prioritization.',
  },
  {
    id: 'q10',
    category: 'Fresh Graduates',
    question: 'You do not have full-time industry experience yet. Why should we hire you?',
    whyAsked:
      'Employers hiring interns, trainees, or school leavers look for adaptability, work ethic, and foundational skills.',
    sampleAnswer:
      'While I am starting my full-time career, I have completed hands-on academic projects, volunteered as event coordinator for our student society, and built strong proficiency in Excel, business communication, and digital tools. I am eager to learn fast, follow processes carefully, and contribute reliable energy from day one.',
    keyTip:
      'Connect internships, coursework projects, sports/society leadership, or freelance work to workplace reliability.',
  },
];

const CATEGORIES = [
  'All Categories',
  'General & HR',
  'IT & Software',
  'Banking & Finance',
  'Sales & Marketing',
  'Government & Corporate',
  'Fresh Graduates',
] as const;

const SELF_CHECKLIST_ITEMS = [
  'Researched the company’s services, branches, and recent news in Sri Lanka',
  'Tailored my CV and saved a clean PDF copy (plus 2 printed copies for in-person interviews)',
  'Prepared 3 STAR-method examples (leadership, problem-solving, teamwork)',
  'Checked travel route / arrival 15 minutes early (or tested camera, mic & internet for Zoom/WhatsApp video)',
  'Prepared 2 thoughtful questions to ask the interviewer at the end',
];

export const InterviewPrepPage: React.FC<InterviewPrepPageProps> = ({ onNavigate }) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All Categories');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>('q1');

  // Exercise 1: Interactive STAR Builder State
  const [starRole, setStarRole] = useState('');
  const [starSituation, setStarSituation] = useState('');
  const [starTask, setStarTask] = useState('');
  const [starAction, setStarAction] = useState('');
  const [starResult, setStarResult] = useState('');
  const [copiedStar, setCopiedStar] = useState(false);

  // Exercise 2: 2-Minute Mock Practice Timer & Checklist
  const [practiceQuestionIndex, setPracticeQuestionIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(120);
  const [timerRunning, setTimerRunning] = useState(false);
  const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>({});

  // Live Firebase Jobs & FAQ State
  const [liveJobs, setLiveJobs] = useState<Job[]>([]);
  const [totalPublicJobs, setTotalPublicJobs] = useState(0);
  const [loadingLiveJobs, setLoadingLiveJobs] = useState(true);
  const [expandedFaqId, setExpandedFaqId] = useState<string | null>('faq1');

  useEffect(() => {
    async function loadLiveFirebaseJobs() {
      setLoadingLiveJobs(true);
      try {
        const res = await apiClient.getJobs({ limit: 50 });
        setLiveJobs(res.jobs || []);
        setTotalPublicJobs(res.pagination?.total || (res.jobs || []).length);
      } catch (err) {
        console.warn('Could not load live jobs for interview prep:', err);
      } finally {
        setLoadingLiveJobs(false);
      }
    }
    loadLiveFirebaseJobs();
  }, []);

  useEffect(() => {
    if (!timerRunning) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerRunning]);

  // Dynamically generate role-specific interview Q&As from live Firebase jobs
  const liveJobQuestions: InterviewQuestionItem[] = liveJobs.slice(0, 6).map((job, idx) => {
    const rawCat = (job.category_name || '').toLowerCase();
    let mappedCat: InterviewQuestionItem['category'] = 'General & HR';
    if (rawCat.includes('it') || rawCat.includes('software') || rawCat.includes('data')) {
      mappedCat = 'IT & Software';
    } else if (rawCat.includes('bank') || rawCat.includes('account') || rawCat.includes('finance')) {
      mappedCat = 'Banking & Finance';
    } else if (rawCat.includes('sale') || rawCat.includes('market') || rawCat.includes('customer') || rawCat.includes('retail')) {
      mappedCat = 'Sales & Marketing';
    } else if (rawCat.includes('gov') || rawCat.includes('admin') || rawCat.includes('hr')) {
      mappedCat = 'Government & Corporate';
    } else if ((job.employment_type || '').toLowerCase().includes('intern')) {
      mappedCat = 'Fresh Graduates';
    }

    const cleanReqSnippet = (job.requirements || job.description || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 140);

    return {
      id: `live_job_q_${job.id || idx}`,
      category: mappedCat,
      question: `How does your experience prepare you for the ${job.title} role at ${job.company_name} (${job.location_name || 'Sri Lanka'})?`,
      whyAsked: `Tailored to the live ${job.title} vacancy currently open on JobSmart.lk. Recruiters at ${job.company_name} evaluate how closely your practical skills match their listed requirements.`,
      sampleAnswer: `I noticed your live vacancy on JobSmart.lk for ${job.title} in ${job.location_name || 'Sri Lanka'}. My background in ${job.category_name || 'this industry'} aligns directly with your requirements${cleanReqSnippet ? ` (${cleanReqSnippet}...)` : ''}. In my previous work, I consistently delivered accurate results on schedule, and I am ready to contribute immediately to ${job.company_name}.`,
      keyTip: `Review the full ${job.title} job listing on JobSmart.lk before your interview and prepare 2 concrete examples matching ${job.company_name}'s requirements.`,
    };
  });

  const combinedQuestions = [...INTERVIEW_QUESTIONS, ...liveJobQuestions];

  const filteredQuestions = combinedQuestions.filter((item) => {
    const matchesCategory =
      selectedCategory === 'All Categories' || item.category === selectedCategory;
    const term = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !term ||
      item.question.toLowerCase().includes(term) ||
      item.sampleAnswer.toLowerCase().includes(term) ||
      item.category.toLowerCase().includes(term);
    return matchesCategory && matchesSearch;
  });

  const verifiedLiveJobsCount = liveJobs.filter((j) => Boolean(j.is_verified)).length;
  const activeDistrictNames = Array.from(
    new Set(liveJobs.map((j) => j.location_name).filter(Boolean))
  ).slice(0, 5);
  const topFaqItems = [
    {
      id: 'faq1',
      question: 'How many public jobs are currently available on JobSmart.lk?',
      answer: `There are currently ${totalPublicJobs} published, active public job vacancies available on JobSmart.lk${activeDistrictNames.length > 0 ? ` across districts including ${activeDistrictNames.join(', ')}` : ' across all 25 districts in Sri Lanka'}. Expired, closed, draft, and private listings are automatically excluded so you only see open opportunities.`,
    },
    {
      id: 'faq2',
      question: 'Is JobSmart.lk 100% free for Sri Lankan job seekers?',
      answer:
        'Yes. Searching job listings, using this Interview Preparation guide, and applying directly to employers via WhatsApp, Email, or company career portals is 100% free for all candidates. Never pay any registration or interview fee.',
    },
    {
      id: 'faq3',
      question: 'What does the "Verified" badge next to a job vacancy mean?',
      answer: `A Verified badge (${verifiedLiveJobsCount} currently active in our public feed) indicates that the JobSmart.lk administration team has reviewed and verified the vacancy details. Only administrators can grant the Verified badge—employers and referrers cannot mark their own jobs as verified.`,
    },
    {
      id: 'faq4',
      question: 'How should I apply for a job via WhatsApp on JobSmart.lk?',
      answer:
        'Click the "Apply via WhatsApp" button on the job detail page. Send a polite, professional introductory message mentioning the exact Job Title you saw on JobSmart.lk, and attach your updated CV as a clean PDF document (not mobile camera screenshots).',
    },
    {
      id: 'faq5',
      question: 'What documents should I bring to an in-person or walk-in interview in Sri Lanka?',
      answer:
        'Carry a neat folder containing 2–3 printed copies of your CV, your original National Identity Card (NIC) plus a photocopy, original GCE O/L and A/L certificates, higher education/professional transcripts, and past service letters.',
    },
    {
      id: 'faq6',
      question: 'How do I answer "What are your salary expectations?" during an interview?',
      answer:
        'Research similar roles on the JobSmart.lk Jobs page using the Salary (LKR) filter first. Quote a realistic gross monthly LKR range (e.g., Rs. 85,000 – Rs. 110,000) based on your experience and express flexibility regarding allowances, EPF/ETF, and performance incentives.',
    },
    {
      id: 'faq7',
      question: 'Can school leavers (after O/L or A/L) without experience find jobs here?',
      answer:
        'Yes. Filter by "Internship" or "Part-Time" on the Jobs page, or visit /school-leaver-internships and /part-time-student-jobs to find trainee banking, cashier, customer support, IT trainee, and office assistant roles that welcome first-time applicants.',
    },
    {
      id: 'faq8',
      question: 'How early should I arrive for an interview or join a Zoom/WhatsApp video call?',
      answer:
        'For on-site interviews in Colombo or regional centers, arrive 15–20 minutes early to allow for traffic and security check-in. For Zoom, Google Meet, or WhatsApp video interviews, test your camera, microphone, and backup data connection 15 minutes before the scheduled time.',
    },
    {
      id: 'faq9',
      question: 'What is the STAR method for answering behavioral interview questions?',
      answer:
        'STAR stands for Situation, Task, Action, and Result. Instead of giving vague answers, you briefly set the context (Situation), state your goal (Task), explain the specific steps you took (Action), and share the measurable outcome (Result). You can practice this using our interactive STAR Builder above.',
    },
    {
      id: 'faq10',
      question: 'How can employers or referrers publish a vacancy on JobSmart.lk?',
      answer:
        'Employers can click "Post a Vacancy" (/advertise) to submit a Free Website Listing or choose a Rs. 1,000 / Rs. 2,400 Social Media & Featured package reaching 23,000+ active job seekers. Community partners can also join the Referrer Portal (/referrer) to share referral links and submit vacancies.',
    },
  ];

  const assembledStarAnswer = [
    starSituation.trim() ? `Situation: ${starSituation.trim()}` : '',
    starTask.trim() ? `Task: ${starTask.trim()}` : '',
    starAction.trim() ? `Action: ${starAction.trim()}` : '',
    starResult.trim() ? `Result: ${starResult.trim()}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const spokenParagraphAnswer = [
    starSituation.trim(),
    starTask.trim(),
    starAction.trim(),
    starResult.trim(),
  ]
    .filter(Boolean)
    .join(' ');

  const handleCopyStar = () => {
    if (!spokenParagraphAnswer) return;
    navigator.clipboard.writeText(spokenParagraphAnswer);
    setCopiedStar(true);
    setTimeout(() => setCopiedStar(false), 2500);
  };

  const formatTimer = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const pickNextPracticeQuestion = () => {
    setPracticeQuestionIndex((prev) => (prev + 1) % INTERVIEW_QUESTIONS.length);
    setSecondsLeft(120);
    setTimerRunning(false);
  };

  return (
    <div className="min-h-screen pb-20">
      {/* Hero */}
      <PageHero
        scrollRise
        eyebrow="Career resource centre"
        title="Walk in ready."
        accent="Walk out hired."
        intro="Common interview questions with proven sample answers, etiquette tips for Sri Lankan employers, and interactive practice to help you land the offer."
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href="#common-questions"
            className="group relative overflow-hidden inline-flex items-center gap-2 bg-ink text-white font-bold text-sm px-5 py-3 rounded-full"
          >
            <span className="absolute inset-0 bg-coconut translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out" />
            <MessageSquare className="relative w-4 h-4" />
            <span className="relative">Questions & answers</span>
          </a>
          {[
            { href: '#practical-exercises', icon: Target, label: 'Practice exercises' },
            { href: '#top-faqs', icon: HelpCircle, label: 'Top 10 FAQs' },
          ].map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="inline-flex items-center gap-2 bg-white border-[1.5px] border-ink text-ink font-bold text-sm px-5 py-3 rounded-full hover:shadow-hard hover:-translate-y-0.5 transition-all"
            >
              <l.icon className="w-4 h-4 text-coconut" />
              {l.label}
            </a>
          ))}
          <button
            type="button"
            onClick={() => onNavigate('/jobs')}
            className="inline-flex items-center gap-2 text-sm font-bold text-ink border-b-2 border-coconut py-1 ml-1 cursor-pointer"
          >
            <Briefcase className="w-4 h-4" /> Browse {totalPublicJobs} live jobs
          </button>
        </div>
      </PageHero>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-4 space-y-20">
        {/* LIVE FIREBASE JOBS INTERVIEW PREP STRIP */}
        {!loadingLiveJobs && liveJobs.length > 0 && (
          <section className="bg-white rounded-[22px] border-[1.5px] border-slate-200 p-6 sm:p-7 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-[0.16em] text-coconut">
                  Live from Firebase Database · {totalPublicJobs} Active Public Vacancies
                </span>
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1">
                  Practice for Roles Currently Hiring on JobSmart.lk
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                  Select any live vacancy below to load a tailored STAR interview template or view the full job details.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/jobs')}
                className="text-xs font-bold text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <span>View all {totalPublicJobs} open jobs</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {liveJobs.slice(0, 6).map((job) => (
                <div
                  key={job.id}
                  className="p-4 rounded-2xl bg-ground border-[1.5px] border-slate-200 hover:border-ink hover:-translate-y-0.5 transition-all duration-300 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-blue-700 truncate">
                        {job.category_name || 'General'}
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 truncate">
                        <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                        {job.location_name || 'Sri Lanka'}
                      </span>
                    </div>
                    <h3 className="text-sm font-extrabold text-slate-900 line-clamp-1">
                      {job.title}
                    </h3>
                    <p className="text-xs text-slate-600 flex items-center gap-1 font-medium">
                      <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{job.company_name}</span>
                      {job.is_verified && (
                        <BadgeCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      )}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setStarRole(`${job.title} (${job.company_name})`);
                        setStarSituation(
                          `While working in ${job.category_name || 'my previous role'}, I handled key responsibilities similar to those required for ${job.title} at ${job.company_name}.`
                        );
                        setStarTask(
                          `My objective was to deliver high accuracy, meet daily deadlines, and support team targets in ${job.location_name || 'Sri Lanka'}.`
                        );
                        setStarAction(
                          `I organized my workflow systematically, communicated proactively with stakeholders, and applied my practical skills to resolve bottlenecks early.`
                        );
                        setStarResult(
                          `I consistently achieved 100% on-time delivery and improved operational quality, which I am ready to bring to ${job.company_name}.`
                        );
                        const el = document.getElementById('practical-exercises');
                        if (el) el.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="text-xs font-bold text-blue-700 hover:text-blue-900 underline underline-offset-2 cursor-pointer"
                    >
                      Practice Answer
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate(`/jobs/${job.slug}`)}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>View Job</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
        {/* SECTION 1: Common Interview Questions & Sample Answers */}
        <section id="common-questions" className="scroll-mt-24">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.16em] text-coconut">
                Section 01 • Sample Answers
              </span>
              <h2 className="text-3xl sm:text-4xl font-bold text-ink mt-2">
                Common Interview Questions & Sample Answers
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Filter by industry or keyword to study structured sample answers and recruiter insights.
              </p>
            </div>

            {/* Search Input */}
            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search questions or keywords..."
                className="w-full pl-9 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Category Filter Tabs */}
          <PillTabs
            id="prep-cats"
            options={CATEGORIES.map((cat) => ({ value: cat, label: cat }))}
            value={selectedCategory}
            onChange={setSelectedCategory}
            className="pb-2 mb-6"
          />

          {/* Questions Accordion List */}
          <div className="space-y-4">
            {filteredQuestions.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
                <HelpCircle className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-700">No matching interview questions found.</p>
                <p className="text-xs text-slate-500 mt-1">Try clearing your search filter or selecting All Categories.</p>
              </div>
            ) : (
              filteredQuestions.map((item, index) => {
                const isOpen = expandedId === item.id;
                return (
                  <div
                    key={item.id}
                    className={`bg-white rounded-[22px] border-[1.5px] overflow-hidden transition-colors duration-300 ${isOpen ? 'border-ink' : 'border-slate-200 hover:border-slate-400'}`}
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedId(isOpen ? null : item.id)}
                      className="w-full text-left px-5 sm:px-6 py-4 sm:py-5 flex items-start justify-between gap-4 hover:bg-slate-50/70 transition-colors cursor-pointer"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-md bg-blue-50 text-blue-700 font-bold text-[11px] border border-blue-100">
                            {item.category}
                          </span>
                          <span className="text-xs font-semibold text-slate-400">
                            Question #{index + 1}
                          </span>
                        </div>
                        <h3 className="text-base sm:text-lg font-bold text-slate-900">
                          {item.question}
                        </h3>
                      </div>
                      <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 shrink-0 mt-1">
                        <ChevronDown className={`w-4 h-4 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
                      </div>
                    </button>

                    <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.35, ease: EASE }}
                        className="overflow-hidden"
                      >
                      <div className="px-5 sm:px-6 pb-6 pt-4 border-t border-slate-100 space-y-4">
                        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
                          <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                            Why Employers Ask This
                          </p>
                          <p className="text-sm text-slate-700 leading-relaxed">{item.whyAsked}</p>
                        </div>

                        <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200">
                          <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-800 mb-1.5 flex items-center gap-1.5">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Sample High-Impact Answer
                          </p>
                          <p className="text-sm text-slate-800 leading-relaxed italic">
                            “{item.sampleAnswer}”
                          </p>
                        </div>

                        <div className="flex items-start gap-2.5 text-xs text-blue-800 bg-blue-50/70 border border-blue-100 px-4 py-3 rounded-xl">
                          <Lightbulb className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                          <div>
                            <span className="font-bold">Coaching Tip: </span>
                            {item.keyTip}
                          </div>
                        </div>
                      </div>
                      </motion.div>
                    )}
                    </AnimatePresence>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* SECTION 2: Essential Interview Tips for Sri Lankan Candidates */}
        <section id="interview-tips" className="scroll-mt-24">
          <div className="mb-6">
            <span className="text-xs font-bold uppercase tracking-[0.16em] text-coconut">
              Section 02 • Best Practices
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-ink mt-2">
              Essential Interview Tips & Etiquette
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Practical advice tailored for in-person, online, and WhatsApp interviews across Sri Lanka.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-white rounded-[22px] p-6 border-[1.5px] border-slate-200 space-y-3 transition-all duration-300 hover:-translate-y-1 hover:border-ink hover:shadow-hard">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                <BookOpen className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900">1. Before the Interview</h3>
              <ul className="text-xs text-slate-600 space-y-2 leading-relaxed">
                <li>• Review the original job description and highlight 3 matching skills on your CV.</li>
                <li>• Check the company’s official website, LinkedIn page, and Sri Lankan operations.</li>
                <li>• Keep original certificates, NIC, and 2 printed CV copies in a neat folder.</li>
              </ul>
            </div>

            <div className="bg-white rounded-[22px] p-6 border-[1.5px] border-slate-200 space-y-3 transition-all duration-300 hover:-translate-y-1 hover:border-ink hover:shadow-hard">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                <Award className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900">2. Professional Etiquette</h3>
              <ul className="text-xs text-slate-600 space-y-2 leading-relaxed">
                <li>• Arrive 15 minutes early for on-site interviews to account for Colombo or district traffic.</li>
                <li>• Maintain polite eye contact, a calm tone, and structured answers under 2 minutes.</li>
                <li>• Never speak negatively about a former employer or manager.</li>
              </ul>
            </div>

            <div className="bg-white rounded-[22px] p-6 border-[1.5px] border-slate-200 space-y-3 transition-all duration-300 hover:-translate-y-1 hover:border-ink hover:shadow-hard">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
                <MessageSquare className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900">3. Zoom & WhatsApp Calls</h3>
              <ul className="text-xs text-slate-600 space-y-2 leading-relaxed">
                <li>• Choose a quiet, well-lit room with a clean wall background and stable data connection.</li>
                <li>• Keep a digital PDF of your CV open on screen for quick reference.</li>
                <li>• Look directly into the camera lens when speaking to build rapport.</li>
              </ul>
            </div>

            <div className="bg-white rounded-[22px] p-6 border-[1.5px] border-slate-200 space-y-3 transition-all duration-300 hover:-translate-y-1 hover:border-ink hover:shadow-hard">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
                <Lightbulb className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900">4. Closing & Follow-Up</h3>
              <ul className="text-xs text-slate-600 space-y-2 leading-relaxed">
                <li>• Ask 1–2 smart questions about team goals, onboarding, or performance metrics.</li>
                <li>• Thank the panel and confirm the expected timeline for the next hiring stage.</li>
                <li>• Send a polite thank-you email or WhatsApp note within 24 hours.</li>
              </ul>
            </div>
          </div>
        </section>

        {/* SECTION 3: Interactive Practical Exercises */}
        <section id="practical-exercises" className="scroll-mt-24">
          <div className="mb-6">
            <span className="text-xs font-bold uppercase tracking-[0.16em] text-coconut">
              Section 03 • Hands-On Practice
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-ink mt-2">
              Practical Interview Exercises You Can Try Now
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Build your own structured STAR answer and practice speaking against a 2-minute interview timer.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Exercise 1: Interactive STAR Answer Builder (7 cols) */}
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-xs space-y-5">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <span className="px-2.5 py-0.5 rounded-md bg-blue-50 text-blue-700 font-bold text-[11px]">
                    Exercise 01 • Interactive Tool
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900 mt-1">
                    STAR Method Answer Builder
                  </h3>
                  <p className="text-xs text-slate-500">
                    Structure behavioral answers using Situation, Task, Action, and Result.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setStarRole('Customer Service Executive');
                    setStarSituation(
                      'In my previous role, our branch experienced a 40% spike in customer inquiries during a seasonal promotion.'
                    );
                    setStarTask(
                      'My responsibility was to clear the backlog of 120 pending WhatsApp and phone inquiries within 24 hours without dropping service quality.'
                    );
                    setStarAction(
                      'I categorized inquiries by urgency, created quick-response templates for common status checks, and coordinated directly with the dispatch team for real-time updates.'
                    );
                    setStarResult(
                      'We resolved 100% of pending tickets within 18 hours and achieved a 96% positive customer feedback rating that week.'
                    );
                  }}
                  className="text-xs font-bold text-blue-600 hover:text-blue-700 underline cursor-pointer shrink-0"
                >
                  Load Example
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Target Job Role (Optional)
                  </label>
                  <input
                    type="text"
                    value={starRole}
                    onChange={(e) => setStarRole(e.target.value)}
                    placeholder="e.g., Accounts Executive / Software Engineer / Sales Officer"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    1. Situation (What was the context?)
                  </label>
                  <textarea
                    rows={2}
                    value={starSituation}
                    onChange={(e) => setStarSituation(e.target.value)}
                    placeholder="Briefly describe the workplace challenge or context..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    2. Task (What was your goal?)
                  </label>
                  <textarea
                    rows={2}
                    value={starTask}
                    onChange={(e) => setStarTask(e.target.value)}
                    placeholder="What specific target or problem needed to be solved?"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    3. Action (What steps did YOU take?)
                  </label>
                  <textarea
                    rows={2}
                    value={starAction}
                    onChange={(e) => setStarAction(e.target.value)}
                    placeholder="Explain the concrete actions and skills you used..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    4. Result (What was the measurable outcome?)
                  </label>
                  <textarea
                    rows={2}
                    value={starResult}
                    onChange={(e) => setStarResult(e.target.value)}
                    placeholder="Share numbers, time saved, or positive outcomes..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* Generated STAR Output */}
              <div className="p-4 rounded-xl bg-slate-900 text-white space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-blue-300">
                    Your Assembled Interview Script {starRole ? `(${starRole})` : ''}
                  </span>
                  {spokenParagraphAnswer && (
                    <button
                      type="button"
                      onClick={handleCopyStar}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-white transition-colors cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      {copiedStar ? 'Copied!' : 'Copy Answer'}
                    </button>
                  )}
                </div>
                {assembledStarAnswer ? (
                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-line">
                    {spokenParagraphAnswer}
                  </p>
                ) : (
                  <p className="text-xs text-slate-400 italic">
                    Fill in the 4 boxes above (or click “Load Example”) to generate a natural, ready-to-speak interview answer.
                  </p>
                )}
              </div>
            </div>

            {/* Exercise 2: 2-Minute Mock Interview Timer & Readiness Checklist (5 cols) */}
            <div className="lg:col-span-5 space-y-6">
              {/* Mock Timer Card */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
                <div>
                  <span className="px-2.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-bold text-[11px]">
                    Exercise 02 • Timed Speaking Drill
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900 mt-1">
                    2-Minute Mock Answer Timer
                  </h3>
                  <p className="text-xs text-slate-500">
                    Practice answering aloud within 90–120 seconds without rambling.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                    Practice Prompt ({INTERVIEW_QUESTIONS[practiceQuestionIndex].category})
                  </span>
                  <p className="text-sm font-bold text-slate-900 mt-1">
                    “{INTERVIEW_QUESTIONS[practiceQuestionIndex].question}”
                  </p>
                </div>

                <div className="flex items-center justify-between bg-slate-900 text-white px-5 py-4 rounded-xl">
                  <div className="flex items-center gap-2.5">
                    <Clock className="w-5 h-5 text-emerald-400" />
                    <span className="text-2xl font-mono font-extrabold tracking-wider">
                      {formatTimer(secondsLeft)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setTimerRunning((prev) => !prev)}
                      className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {timerRunning ? (
                        <>
                          <Pause className="w-3.5 h-3.5" /> Pause
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" /> Start
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTimerRunning(false);
                        setSecondsLeft(120);
                      }}
                      className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                      title="Reset Timer"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={pickNextPracticeQuestion}
                  className="w-full py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
                >
                  Next Practice Question →
                </button>
              </div>

              {/* Interview Day Readiness Checklist */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-3">
                <h3 className="text-base font-extrabold text-slate-900">
                  Pre-Interview Readiness Checklist
                </h3>
                <div className="space-y-2">
                  {SELF_CHECKLIST_ITEMS.map((text, idx) => {
                    const isChecked = Boolean(checkedItems[idx]);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          setCheckedItems((prev) => ({ ...prev, [idx]: !prev[idx] }))
                        }
                        className="w-full text-left flex items-start gap-2.5 p-2 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        {isChecked ? (
                          <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                        )}
                        <span
                          className={`text-xs leading-relaxed ${
                            isChecked ? 'line-through text-slate-400' : 'text-slate-700 font-medium'
                          }`}
                        >
                          {text}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: Top 10 Frequently Asked Questions (FAQ) */}
        <section id="top-faqs" className="scroll-mt-24">
          <div className="mb-6">
            <span className="text-xs font-bold uppercase tracking-[0.16em] text-coconut">
              Section 04 • Candidate Support &amp; Platform FAQ
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-ink mt-2">
              Top 10 Frequently Asked Questions (FAQ)
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Answers to the most common questions about job applications, verified listings, and interviews in Sri Lanka.
            </p>
          </div>

          <div className="space-y-3">
            {topFaqItems.map((faq, idx) => {
              const isOpen = expandedFaqId === faq.id;
              return (
                <div
                  key={faq.id}
                  className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedFaqId(isOpen ? null : faq.id)}
                    className="w-full text-left px-5 sm:px-6 py-4 flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-mono font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-md shrink-0">
                        FAQ #{idx + 1}
                      </span>
                      <h3 className="text-sm sm:text-base font-bold text-slate-900">
                        {faq.question}
                      </h3>
                    </div>
                    <div className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 shrink-0">
                      <ChevronDown className={`w-4 h-4 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
                    </div>
                  </button>
                  {isOpen && (
                    <div className="px-5 sm:px-6 pb-5 pt-2 border-t border-slate-100 text-xs sm:text-sm text-slate-700 leading-relaxed">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Bottom CTA to Browse Jobs & Read Blog */}
        <section className="relative overflow-hidden bg-ink rounded-[22px] p-8 sm:p-12 text-white flex flex-col md:flex-row items-center justify-between gap-6 shadow-hard-orange">`n          <div aria-hidden="true" className="absolute -right-24 -top-24 w-80 h-80 rounded-full bg-coconut/30 blur-3xl animate-bob pointer-events-none" />
          <div className="relative max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-bold">Ready to apply for <span className="text-coconut">verified vacancies?</span></h2>
            <p className="text-sm text-slate-300 mt-2">
              Put your interview preparation into action by exploring {totalPublicJobs} live public job opportunities across all 25 districts in Sri Lanka or reading our latest career blog articles.
            </p>
          </div>
          <div className="relative flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('/jobs')}
              className="px-5 py-3 rounded-full bg-coconut text-white hover:bg-white hover:text-ink font-bold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              Browse {totalPublicJobs} Available Jobs <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/blog')}
              className="px-5 py-3 rounded-full border-[1.5px] border-white/30 hover:border-white text-white font-bold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              Read Career Blog
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};