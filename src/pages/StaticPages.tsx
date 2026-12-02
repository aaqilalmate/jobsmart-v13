import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Mail,
  Phone,
  Send,
  CheckCircle2,
  AlertCircle,
  MessageCircle,
  Target,
  Users,
  Building2,
  ArrowUpRight,
} from 'lucide-react';
import { apiClient } from '../lib/api';
import { Reveal, Stagger, StaggerItem } from '../components/motion';
import { PageHero, SweepButton, Eyebrow } from '../components/PageKit';

interface StaticPageProps {
  onNavigate: (path: string) => void;
}

export const AboutPage: React.FC<StaticPageProps> = ({ onNavigate }) => {
  const pillars = [
    {
      icon: Target,
      title: 'Our mission',
      body: 'Jobsmart.lk was founded to bridge the gap between talented Sri Lankan job seekers and growing local organizations. We believe recruitment should be transparent, accessible, and free of unnecessary barriers.',
    },
    {
      icon: Users,
      title: 'For job seekers',
      body: 'Our platform is 100% free for candidates. We maintain clean, structured, and verified text-based vacancy cards with clear descriptions, essential requirements, confirmed application deadlines, and direct channels to employers via Career Portals, WhatsApp, and official emails.',
    },
    {
      icon: Building2,
      title: 'For employers & recruiters',
      body: (
        <>
          We offer an accessible, flat-rate advertising package for only <strong className="text-ink">LKR 1,000</strong>. To support small-to-medium businesses and enterprises alike, every advertising package includes a{' '}
          <strong className="text-ink">complimentary custom poster design worth LKR 500</strong>, distributed to over 5,000+ active candidates in our recruitment networks.
        </>
      ),
    },
  ];

  return (
    <div className="pb-20">
      <PageHero
        eyebrow="About us"
        title="About"
        accent="Jobsmart.lk"
        intro="Sri Lanka's dedicated career vacancies directory and recruitment advertising platform."
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <Stagger className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {pillars.map((p, i) => (
            <StaggerItem key={p.title} className="h-full">
              <div
                className={`h-full rounded-[22px] border-[1.5px] p-7 space-y-4 transition-all duration-300 hover:-translate-y-1 ${
                  i === 0 ? 'bg-ink text-white border-ink shadow-hard-orange' : 'bg-white border-slate-200 hover:border-ink hover:shadow-hard'
                }`}
              >
                <span
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center ${
                    i === 0 ? 'bg-coconut text-white' : 'bg-coconut-soft text-coconut'
                  }`}
                >
                  <p.icon className="w-5 h-5" />
                </span>
                <h2 className={`text-xl font-bold ${i === 0 ? 'text-white' : 'text-ink'}`}>{p.title}</h2>
                <p className={`text-sm leading-relaxed ${i === 0 ? 'text-slate-300' : 'text-slate-600'}`}>{p.body}</p>
              </div>
            </StaggerItem>
          ))}
        </Stagger>

        <Reveal className="rounded-[22px] bg-coconut-soft border-[1.5px] border-blue-200 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div>
            <Eyebrow>Where to next</Eyebrow>
            <div className="mt-2 font-display text-2xl font-bold text-ink">Find your next step.</div>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <SweepButton onClick={() => onNavigate('/jobs')}>Explore vacancies</SweepButton>
            {[
              { path: '/interview-prep', label: 'Interview preparation' },
              { path: '/blog', label: 'Career blog' },
              { path: '/advertise', label: 'Advertise with us' },
            ].map((l) => (
              <button
                key={l.path}
                onClick={() => onNavigate(l.path)}
                className="bg-white border-[1.5px] border-ink text-ink text-sm font-bold px-5 py-3 rounded-full hover:bg-ink hover:text-white transition-colors cursor-pointer"
              >
                {l.label}
              </button>
            ))}
          </div>
        </Reveal>
      </div>
    </div>
  );
};

export const ContactPage: React.FC<StaticPageProps> = () => {
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    subject: '',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await apiClient.submitContact(formData);
      if (res.success) {
        setSuccess(true);
        setFormData({ full_name: '', email: '', phone: '', subject: '', message: '' });
      } else {
        throw new Error(res.message || 'Failed to send message');
      }
    } catch (err: any) {
      setError(err.message || 'Error sending inquiry. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    'w-full text-sm p-3 bg-ground border-[1.5px] border-slate-200 rounded-2xl focus:outline-none focus:border-blue-500';
  const labelCls = 'text-xs font-bold text-ink block mb-1.5';

  const options = [
    { icon: MessageCircle, label: 'WhatsApp', value: '+94 72 031 2630', href: 'https://wa.me/94720312630', hint: 'Chat with us', tone: 'leaf' as const },
    { icon: Phone, label: 'Call us', value: '+94 72 031 2630', href: 'tel:+94720312630', hint: 'Call the team' },
    { icon: Mail, label: 'Email', value: 'info@jobsmart.lk', href: 'mailto:info@jobsmart.lk', hint: 'Write to us' },
  ];

  return (
    <div className="pb-20">
      <PageHero
        eyebrow="Contact"
        title="Let's talk"
        accent="hiring."
        intro="Have an inquiry about posting a vacancy or need assistance? Reach out to our support team."
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Contact options as icon cards */}
        <Stagger className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {options.map((o) => (
            <StaggerItem key={o.label} className="h-full">
              <a
                href={o.href}
                target={o.href.startsWith('http') ? '_blank' : undefined}
                rel={o.href.startsWith('http') ? 'noreferrer' : undefined}
                className={`group h-full flex items-start gap-4 rounded-[22px] border-[1.5px] p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-hard ${
                  o.tone === 'leaf' ? 'bg-leaf border-ink text-white' : 'bg-white border-slate-200 hover:border-ink'
                }`}
              >
                <span
                  className={`shrink-0 w-12 h-12 rounded-2xl flex items-center justify-center transition-transform duration-300 group-hover:-rotate-6 ${
                    o.tone === 'leaf' ? 'bg-white/15 text-white' : 'bg-coconut-soft text-coconut'
                  }`}
                >
                  <o.icon className="w-5 h-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-[11px] font-bold uppercase tracking-[0.14em] ${o.tone === 'leaf' ? 'text-emerald-100' : 'text-slate-400'}`}>
                    {o.label}
                  </span>
                  <span className={`block mt-0.5 font-bold break-words ${o.tone === 'leaf' ? 'text-white' : 'text-ink'}`}>{o.value}</span>
                  <span className={`block text-xs mt-1 ${o.tone === 'leaf' ? 'text-emerald-100' : 'text-slate-500'}`}>{o.hint}</span>
                </span>
                <ArrowUpRight className={`w-5 h-5 shrink-0 transition-transform duration-300 group-hover:rotate-45 ${o.tone === 'leaf' ? 'text-white' : 'text-ink'}`} />
              </a>
            </StaggerItem>
          ))}
        </Stagger>

        {/* Contact Form */}
        <Reveal>
          <div className="bg-white rounded-[22px] border-[1.5px] border-slate-200 p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-4 space-y-3">
              <Eyebrow>Send a message</Eyebrow>
              <h2 className="text-2xl sm:text-3xl font-bold text-ink">
                Write to <span className="text-coconut">us.</span>
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Tell us about your vacancy or question and we'll get back to you.
              </p>

            </div>

            <div className="lg:col-span-8">
              <AnimatePresence mode="wait" initial={false}>
                {success ? (
                  <motion.div
                    key="ok"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    className="text-center py-10 space-y-3"
                  >
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: 'spring', stiffness: 300, damping: 18, delay: 0.1 }}
                      className="w-16 h-16 rounded-full bg-emerald-50 flex items-center justify-center mx-auto"
                    >
                      <CheckCircle2 className="w-8 h-8 text-leaf" />
                    </motion.div>
                    <h3 className="text-lg font-bold text-ink">Message sent successfully!</h3>
                    <p className="text-sm text-slate-500 max-w-xs mx-auto">
                      Thank you for reaching out. A representative from Jobsmart.lk will respond shortly.
                    </p>
                    <button
                      onClick={() => setSuccess(false)}
                      className="text-sm font-bold text-ink border-b-2 border-coconut pt-2 cursor-pointer"
                    >
                      Send another message
                    </button>
                  </motion.div>
                ) : (
                  <motion.form key="form" onSubmit={handleSubmit} className="space-y-4" exit={{ opacity: 0 }}>
                    {error && (
                      <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{error}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className={labelCls}>Full Name</label>
                        <input
                          type="text"
                          required
                          value={formData.full_name}
                          onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                          className={inputCls}
                        />
                      </div>

                      <div>
                        <label className={labelCls}>Email</label>
                        <input
                          type="email"
                          required
                          value={formData.email}
                          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                          className={inputCls}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className={labelCls}>Phone Number (Optional)</label>
                        <input
                          type="tel"
                          value={formData.phone}
                          onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                          className={inputCls}
                        />
                      </div>

                      <div>
                        <label className={labelCls}>Subject</label>
                        <input
                          type="text"
                          required
                          value={formData.subject}
                          onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                          className={inputCls}
                        />
                      </div>
                    </div>

                    <div>
                      <label className={labelCls}>Message</label>
                      <textarea
                        rows={5}
                        required
                        value={formData.message}
                        onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                        className={inputCls}
                      />
                    </div>

                    <SweepButton type="submit" disabled={submitting} icon={<Send className="w-4 h-4" />}>
                      {submitting ? 'Sending...' : 'Send message'}
                    </SweepButton>
                  </motion.form>
                )}
              </AnimatePresence>
            </div>
          </div>
        </Reveal>
      </div>
    </div>
  );
};

/** Shared layout for the legal pages: hero, then one readable card per numbered section. */
const LegalPage: React.FC<{
  title: string;
  accent: string;
  stamp: string;
  sections: { title: string; body: React.ReactNode }[];
}> = ({ title, accent, stamp, sections }) => (
  <div className="pb-20">
    <PageHero eyebrow="Legal" title={title} accent={accent} size="md" intro={<span className="font-mono text-sm text-slate-500">{stamp}</span>} />
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
      {sections.map((s, i) => (
        <Reveal key={s.title} delay={i * 0.04}>
          <section className="bg-white rounded-[22px] border-[1.5px] border-slate-200 p-6 sm:p-8 grid grid-cols-[auto_1fr] gap-x-5">
            <span className="font-display text-2xl font-extrabold text-coconut tabular-nums leading-none pt-1">
              {String(i + 1).padStart(2, '0')}
            </span>
            <div>
              <h2 className="text-lg font-bold text-ink" style={{ fontFamily: 'var(--font-sans)', letterSpacing: '-0.01em' }}>
                {s.title}
              </h2>
              <p className="mt-2 text-[15px] text-slate-700 leading-[1.8] max-w-[70ch]">{s.body}</p>
            </div>
          </section>
        </Reveal>
      ))}
    </div>
  </div>
);

export const PrivacyPolicyPage: React.FC = () => (
  <LegalPage
    title="Privacy"
    accent="Policy"
    stamp="Last updated: October 2026"
    sections={[
      {
        title: 'Information We Collect',
        body: 'Jobsmart.lk collects information provided by employers when submitting job advertisement requests, including company name, contact details, vacancy requirements, and uploaded graphic assets.',
      },
      {
        title: 'Use of Information',
        body: 'Submitted job vacancies are published on our website and distributed across our official social channels to connect candidates with opportunities. Private contact details (such as administrative billing emails) are retained internally and not exposed to unauthorized third parties.',
      },
      {
        title: 'Data Retention & Security',
        body: 'All uploaded files and request records are stored in secure relational databases and authenticated storage. We do not sell or monetize personal data to third-party ad brokers.',
      },
    ]}
  />
);

export const TermsPage: React.FC = () => (
  <LegalPage
    title="Terms and"
    accent="Conditions"
    stamp="Effective: October 2026"
    sections={[
      {
        title: 'General Platform Terms',
        body: 'Jobsmart.lk provides an advertising and vacancy directory service in Sri Lanka. By using the platform or requesting an advertisement, you agree to comply with these terms.',
      },
      {
        title: 'Advertising Package & Verification',
        body: 'The standard advertising package fee is LKR 1,000, which includes one custom advertisement poster design. Submission of an advertisement request constitutes a service inquiry and is subject to verification by our administrative moderation team. Jobsmart.lk reserves the right to reject vacancies that violate Sri Lankan labor laws, constitute fraudulent schemes, or misrepresent employment terms.',
      },
      {
        title: 'Job Seeker Protections',
        body: 'Advertisers may not request payments, interview charges, or deposits from candidates through listings published on Jobsmart.lk.',
      },
    ]}
  />
);

export const NotFoundPage: React.FC<StaticPageProps> = ({ onNavigate }) => {
  return (
    <div className="max-w-md mx-auto px-4 py-24 text-center space-y-4">
      <div className="font-display text-7xl font-extrabold text-coconut animate-bob">404</div>
      <h2 className="text-2xl font-bold text-ink">Page not found</h2>
      <p className="text-sm text-slate-500">The page you are looking for does not exist or may have been moved.</p>
      <SweepButton onClick={() => onNavigate('/')}>Return to homepage</SweepButton>
    </div>
  );
};
