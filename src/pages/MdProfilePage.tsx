import React, { useEffect, useState } from 'react';
import {
  Globe,
  Mail,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  Building2,
  MapPin,
  Briefcase,
  Copy,
  Check,
  ArrowRight,
  Compass,
  UserCheck,
  Clock,
  Linkedin,
  Edit3,
  Save,
  X,
  Plus,
  Trash2,
  Camera,
} from 'lucide-react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { apiClient } from '../lib/api';
import { safeJsonLdStringify } from '../lib/sanitizeHtml';

interface MdProfilePageProps {
  onNavigate: (path: string) => void;
}

interface ExperienceTimelineItem {
  id: string;
  role: string;
  organization: string;
  period: string;
  description: string;
  isPlaceholder: boolean;
}

interface MdProfileData {
  fullName: string;
  designation: string;
  company: string;
  email: string;
  website: string;
  photoUrl: string;
  biographyParagraph1: string;
  biographyParagraph2: string;
  visionStatement: string;
  visionSummary: string;
  linkedinUrl: string;
  otherSocialLabel: string;
  otherSocialUrl: string;
  experienceItems: ExperienceTimelineItem[];
  updatedAt?: string;
}

const DEFAULT_MD_PHOTO =
  '/assets/media/WhatsApp_Image_2026-11-10_at_8.25.00_AM_cda915e5.jpeg';

const DEFAULT_MD_PROFILE: MdProfileData = {
  fullName: 'M.A. Aaqil',
  designation: 'Managing Director (MD)',
  company: 'Jobsmart.lk',
  email: 'aaqil@jobsmart.lk',
  website: 'https://aaqil.site',
  photoUrl: DEFAULT_MD_PHOTO,
  biographyParagraph1:
    'M.A. Aaqil serves as the Managing Director (MD) of Jobsmart.lk, overseeing executive operations, corporate growth, and employer-candidate engagement across Sri Lanka.',
  biographyParagraph2:
    'This official leadership biography section is maintained by Jobsmart.lk and remains open for additional verified biographical details, academic credentials, and executive milestones provided by the Managing Director.',
  visionStatement:
    'To establish Jobsmart.lk as one of Sri Lanka’s leading job portals—seamlessly connecting verified employers with talented job seekers across every province and district.',
  visionSummary:
    'As Managing Director (MD), M.A. Aaqil focuses on strengthening employer trust, streamlining vacancy accessibility for Sri Lankan candidates, and expanding transparent recruitment channels island-wide.',
  linkedinUrl: '',
  otherSocialLabel: '',
  otherSocialUrl: '',
  experienceItems: [
    {
      id: 'exp-md-jobsmart',
      role: 'Managing Director (MD)',
      organization: 'Jobsmart.lk',
      period: 'Present · Official Leadership Role',
      description:
        'Directing corporate operations, strategic partnerships, and platform growth to connect employers and job seekers across Sri Lanka.',
      isPlaceholder: false,
    },
  ],
};

const LOCAL_STORAGE_MD_KEY = 'jobsmart_md_profile_v1';

export const MdProfilePage: React.FC<MdProfilePageProps> = ({ onNavigate }) => {
  const [profile, setProfile] = useState<MdProfileData>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_MD_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return { ...DEFAULT_MD_PROFILE, ...parsed };
      }
    } catch {
      // Ignore storage error
    }
    return DEFAULT_MD_PROFILE;
  });

  const [copiedEmail, setCopiedEmail] = useState(false);
  const [canEdit, setCanEdit] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draftProfile, setDraftProfile] = useState<MdProfileData>(profile);
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  // Load persisted profile from Firestore settings/md_profile and check admin session
  useEffect(() => {
    let mounted = true;

    async function loadProfileAndPermissions() {
      try {
        const [snap, adminUser] = await Promise.all([
          getDoc(doc(db, 'settings', 'md_profile')).catch(() => null),
          apiClient.getAdminMe().catch(() => null),
        ]);

        if (mounted && adminUser && adminUser.role !== 'referrer') {
          setCanEdit(true);
        }

        if (mounted && snap && snap.exists()) {
          const data = snap.data() as Partial<MdProfileData>;
          const merged: MdProfileData = {
            ...DEFAULT_MD_PROFILE,
            ...data,
            experienceItems:
              Array.isArray(data.experienceItems) && data.experienceItems.length > 0
                ? data.experienceItems
                : DEFAULT_MD_PROFILE.experienceItems,
          };
          setProfile(merged);
          setDraftProfile(merged);
          try {
            localStorage.setItem(LOCAL_STORAGE_MD_KEY, JSON.stringify(merged));
          } catch {
            // Ignore localStorage error
          }
        }
      } catch (err) {
        console.error('Error loading MD profile:', err);
      }
    }

    loadProfileAndPermissions();
    return () => {
      mounted = false;
    };
  }, []);

  // Dynamic SEO, OpenGraph, Canonical URL, and Schema.org Person + Organization JSON-LD
  useEffect(() => {
    const origin =
      typeof window !== 'undefined' && window.location.origin
        ? window.location.origin
        : 'https://jobsmart.lk';
    const canonicalUrl = `${origin}/md`;
    const fullImageUrl = profile.photoUrl.startsWith('http')
      ? profile.photoUrl
      : `${origin}${profile.photoUrl}`;

    const pageTitle = 'M.A. Aaqil – Managing Director (MD) | Jobsmart.lk';
    const pageDescription =
      'Official leadership profile of M.A. Aaqil, Managing Director (MD) of Jobsmart.lk. Learn about the Managing Director’s vision for connecting employers with job seekers across Sri Lanka.';

    const originalTitle = document.title;
    document.title = pageTitle;

    const upsertMeta = (
      attrName: 'name' | 'property',
      attrValue: string,
      content: string
    ) => {
      let tag = document.querySelector(
        `meta[${attrName}="${attrValue}"]`
      ) as HTMLMetaElement | null;
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute(attrName, attrValue);
        document.head.appendChild(tag);
      }
      tag.setAttribute('content', content);
    };

    upsertMeta('name', 'description', pageDescription);
    upsertMeta(
      'name',
      'keywords',
      [
        'Jobsmart.lk Managing Director',
        'Jobsmart.lk MD',
        'M.A. Aaqil',
        'M.A. Aaqil Jobsmart',
        'Managing Director of Jobsmart.lk',
        'Jobsmart Sri Lanka Leadership',
      ].join(', ')
    );
    upsertMeta(
      'name',
      'robots',
      'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    );

    // Open Graph Metadata
    upsertMeta('property', 'og:title', pageTitle);
    upsertMeta('property', 'og:description', pageDescription);
    upsertMeta('property', 'og:type', 'profile');
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:image', fullImageUrl);
    upsertMeta('property', 'og:site_name', 'Jobsmart.lk');

    // Twitter Card Metadata
    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', pageTitle);
    upsertMeta('name', 'twitter:description', pageDescription);
    upsertMeta('name', 'twitter:image', fullImageUrl);

    // Canonical URL
    let canonicalLink = document.querySelector(
      'link[rel="canonical"]'
    ) as HTMLLinkElement | null;
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.setAttribute('href', canonicalUrl);

    // Schema.org Person & Organization Structured Data
    const scriptId = 'jobsmart-md-jsonld';
    let scriptTag = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!scriptTag) {
      scriptTag = document.createElement('script');
      scriptTag.id = scriptId;
      scriptTag.type = 'application/ld+json';
      document.head.appendChild(scriptTag);
    }

    const sameAsLinks = [profile.website].filter(Boolean);
    if (profile.linkedinUrl && profile.linkedinUrl.trim().startsWith('http')) {
      sameAsLinks.push(profile.linkedinUrl.trim());
    }
    if (profile.otherSocialUrl && profile.otherSocialUrl.trim().startsWith('http')) {
      sameAsLinks.push(profile.otherSocialUrl.trim());
    }

    const structuredData = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Person',
          '@id': `${canonicalUrl}#person`,
          name: profile.fullName,
          alternateName: ['M.A. Aaqil Jobsmart', 'Aaqil'],
          jobTitle: 'Managing Director (MD)',
          description: pageDescription,
          email: `mailto:${profile.email}`,
          image: fullImageUrl,
          url: canonicalUrl,
          sameAs: sameAsLinks,
          worksFor: {
            '@type': 'Organization',
            '@id': `${origin}/#organization`,
            name: 'Jobsmart.lk',
            url: origin,
            contactPoint: {
              '@type': 'ContactPoint',
              email: profile.email,
              contactType: 'Managing Director Office',
              areaServed: 'LK',
            },
          },
        },
        {
          '@type': 'ProfilePage',
          '@id': `${canonicalUrl}#webpage`,
          url: canonicalUrl,
          name: pageTitle,
          description: pageDescription,
          isPartOf: {
            '@type': 'WebSite',
            '@id': `${origin}/#website`,
            name: 'Jobsmart.lk',
            url: origin,
          },
          about: {
            '@id': `${canonicalUrl}#person`,
          },
          primaryImageOfPage: {
            '@type': 'ImageObject',
            contentUrl: fullImageUrl,
          },
        },
      ],
    };

    scriptTag.text = safeJsonLdStringify(structuredData);

    return () => {
      document.title = originalTitle;
      const existingScript = document.getElementById(scriptId);
      if (existingScript) existingScript.remove();
    };
  }, [profile]);

  const handleCopyEmail = () => {
    navigator.clipboard.writeText(profile.email);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2500);
  };

  const handlePhotoFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraftProfile((prev) => ({ ...prev, photoUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddExperienceItem = () => {
    setDraftProfile((prev) => ({
      ...prev,
      experienceItems: [
        ...prev.experienceItems,
        {
          id: `exp-${Date.now()}`,
          role: 'Verified Role Title',
          organization: 'Organization Name',
          period: 'Year – Year',
          description: 'Verified responsibilities and executive contributions.',
          isPlaceholder: false,
        },
      ],
    }));
  };

  const handleRemoveExperienceItem = (id: string) => {
    setDraftProfile((prev) => ({
      ...prev,
      experienceItems: prev.experienceItems.filter((item) => item.id !== id),
    }));
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveFeedback(null);

    const updated: MdProfileData = {
      ...draftProfile,
      designation: 'Managing Director (MD)',
      company: 'Jobsmart.lk',
      updatedAt: new Date().toISOString(),
    };

    try {
      localStorage.setItem(LOCAL_STORAGE_MD_KEY, JSON.stringify(updated));
    } catch {
      // Ignore localStorage error
    }

    try {
      await setDoc(
        doc(db, 'settings', 'md_profile'),
        updated,
        { merge: true }
      );
      setProfile(updated);
      setIsEditing(false);
      setSaveFeedback('Official Managing Director profile updated and saved.');
    } catch {
      setProfile(updated);
      setIsEditing(false);
      setSaveFeedback('Profile changes saved locally for this browser session.');
    } finally {
      setSaving(false);
      setTimeout(() => setSaveFeedback(null), 4000);
    }
  };

  const hasVerifiedLinkedIn =
    Boolean(profile.linkedinUrl) && profile.linkedinUrl.trim().startsWith('http');
  const hasVerifiedOtherSocial =
    Boolean(profile.otherSocialUrl) &&
    profile.otherSocialUrl.trim().startsWith('http');

  return (
    <div className="bg-slate-50 text-slate-900 min-h-screen">
      {/* ============================================================== */}
      {/* 1. EXECUTIVE HERO & PERSONAL INFORMATION SECTION               */}
      {/* ============================================================== */}
      <section className="relative bg-ink text-white pt-16 pb-20 sm:pt-24 sm:pb-28 overflow-hidden">
        <div aria-hidden="true" className="absolute -top-40 -right-40 w-[520px] h-[520px] rounded-full bg-coconut/25 blur-3xl animate-bob pointer-events-none" />
        <div aria-hidden="true" className="absolute -bottom-48 -left-40 w-[420px] h-[420px] rounded-full bg-coconut/10 blur-3xl pointer-events-none" />
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#f07f1f_1px,transparent_1px)] [background-size:24px_24px] pointer-events-none" />

        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="flex flex-col items-center text-center">
            {/* Verified Official Badge */}
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-coconut bg-white/5 border border-white/15 px-3.5 py-1.5 rounded-full mb-8">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
              <span>Official Managing Director Profile · Jobsmart.lk</span>
            </div>

            {/* 1. Dedicated Professional Photograph Section */}
            <div className="relative mb-7">
              <div className="relative w-44 h-44 sm:w-56 sm:h-56 rounded-full p-1.5 bg-gradient-to-b from-slate-200 via-slate-400 to-slate-700 shadow-2xl">
                <div className="w-full h-full rounded-full overflow-hidden bg-white border-2 border-white/40">
                  <img
                    src={profile.photoUrl || DEFAULT_MD_PHOTO}
                    alt="M.A. Aaqil – Managing Director (MD) of Jobsmart.lk"
                    className="w-full h-full object-cover object-top"
                    loading="eager"
                  />
                </div>
              </div>

              <div
                className="absolute bottom-2 right-2 sm:bottom-3 sm:right-3 bg-coconut text-white p-2 sm:p-2.5 rounded-full shadow-lg border-2 border-ink flex items-center justify-center"
                title="Verified Managing Director (MD) of Jobsmart.lk"
              >
                <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
            </div>

            {/* 2. Personal Information (H1 Name & Official MD Designation) */}
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
              {profile.fullName}
            </h1>

            <p className="text-lg sm:text-xl font-semibold text-blue-400 mt-2.5 tracking-tight">
              Managing Director (MD) of Jobsmart.lk
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-slate-300 mt-3 font-medium">
              <span className="flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-blue-400" />
                <span>Jobsmart.lk</span>
              </span>
              <span className="text-slate-600">·</span>
              <span className="flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-blue-300" />
                <span>Managing Director (MD)</span>
              </span>
              <span className="text-slate-600">·</span>
              <span className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                <span>Sri Lanka</span>
              </span>
            </div>

            {/* Official Action Buttons (Website, Email, and Verified Socials) */}
            <div className="flex flex-wrap items-center justify-center gap-3 mt-8">
              <a
                href={profile.website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm px-5 py-3 rounded-xl shadow-md transition-colors cursor-pointer"
              >
                <Globe className="w-4 h-4" />
                <span>aaqil.site</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-80" />
              </a>

              <a
                href={`mailto:${profile.email}`}
                className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm px-5 py-3 rounded-xl shadow-md transition-colors cursor-pointer"
              >
                <Mail className="w-4 h-4" />
                <span>{profile.email}</span>
              </a>

              {hasVerifiedLinkedIn && (
                <a
                  href={profile.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 bg-[#0A66C2] hover:bg-[#004182] text-white font-bold text-xs sm:text-sm px-5 py-3 rounded-xl shadow-md transition-colors cursor-pointer"
                >
                  <Linkedin className="w-4 h-4 fill-current" />
                  <span>Official LinkedIn</span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                </a>
              )}
            </div>

            {/* Direct Email Copy Bar */}
            <div className="mt-4 flex items-center justify-center gap-2 text-xs text-slate-400 font-mono">
              <span>Official Email: {profile.email}</span>
              <button
                type="button"
                onClick={handleCopyEmail}
                className="inline-flex items-center gap-1 text-[11px] text-blue-400 hover:text-blue-300 font-semibold cursor-pointer transition-colors"
                title="Copy official email address"
              >
                {copiedEmail ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-400" />
                    <span className="text-emerald-400">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            {/* Editable Mode Trigger (for Admin / Website Owner Updates) */}
            {canEdit && !isEditing && (
              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => {
                    setDraftProfile(profile);
                    setIsEditing(true);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200 hover:text-white bg-slate-800/90 hover:bg-slate-800 border border-slate-700 px-4 py-2 rounded-xl transition-colors cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5 text-blue-400" />
                  <span>Edit Managing Director Profile Details</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ============================================================== */}
      {/* MAIN CONTENT CONTAINER                                         */}
      {/* ============================================================== */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 -mt-8 relative z-20 pb-20 space-y-8">
        {saveFeedback && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-4 py-3 text-xs font-semibold flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{saveFeedback}</span>
            </div>
            <button
              type="button"
              onClick={() => setSaveFeedback(null)}
              className="text-emerald-700 hover:text-emerald-900"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* ============================================================ */}
        {/* INLINE OWNER / ADMIN EDITOR MODAL CARD                       */}
        {/* ============================================================ */}
        {isEditing && (
          <form
            onSubmit={handleSaveProfile}
            className="bg-white rounded-2xl p-6 sm:p-8 border-2 border-blue-600 shadow-lg space-y-6"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                  Update Verified Managing Director (MD) Profile Information
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Update photograph, biography, verified experience timeline, and official social links for M.A. Aaqil.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="p-2 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={draftProfile.fullName}
                  onChange={(e) =>
                    setDraftProfile({ ...draftProfile, fullName: e.target.value })
                  }
                  className="w-full text-xs px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Official Designation (Locked to MD)
                </label>
                <input
                  type="text"
                  disabled
                  value="Managing Director (MD)"
                  className="w-full text-xs px-3 py-2.5 bg-slate-100 border border-slate-200 rounded-xl font-semibold text-slate-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Official Email
                </label>
                <input
                  type="email"
                  required
                  value={draftProfile.email}
                  onChange={(e) =>
                    setDraftProfile({ ...draftProfile, email: e.target.value })
                  }
                  className="w-full text-xs px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Official Website
                </label>
                <input
                  type="url"
                  required
                  value={draftProfile.website}
                  onChange={(e) =>
                    setDraftProfile({ ...draftProfile, website: e.target.value })
                  }
                  className="w-full text-xs px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                />
              </div>
            </div>

            {/* Profile Photograph Upload / Path */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-800">
                    Official Profile Photograph
                  </label>
                  <p className="text-[11px] text-slate-500">
                    Upload a new portrait photograph or enter a verified image URL.
                  </p>
                </div>
                <label className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-3 py-2 rounded-xl cursor-pointer">
                  <Camera className="w-3.5 h-3.5" />
                  <span>Upload Replacement Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoFileUpload}
                    className="hidden"
                  />
                </label>
              </div>
              <input
                type="text"
                value={draftProfile.photoUrl}
                onChange={(e) =>
                  setDraftProfile({ ...draftProfile, photoUrl: e.target.value })
                }
                placeholder="/assets/media/..."
                className="w-full text-xs px-3 py-2 bg-white border border-slate-200 rounded-lg font-mono"
              />
            </div>

            {/* Editable Biography */}
            <div className="space-y-3">
              <label className="block text-xs font-bold text-slate-700">
                Professional Biography (Paragraph 1)
              </label>
              <textarea
                rows={3}
                value={draftProfile.biographyParagraph1}
                onChange={(e) =>
                  setDraftProfile({
                    ...draftProfile,
                    biographyParagraph1: e.target.value,
                  })
                }
                className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl"
              />

              <label className="block text-xs font-bold text-slate-700">
                Professional Biography (Paragraph 2 / Additional Verified Notes)
              </label>
              <textarea
                rows={3}
                value={draftProfile.biographyParagraph2}
                onChange={(e) =>
                  setDraftProfile({
                    ...draftProfile,
                    biographyParagraph2: e.target.value,
                  })
                }
                className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>

            {/* Editable Company Vision */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Managing Director Vision Quote
                </label>
                <textarea
                  rows={3}
                  value={draftProfile.visionStatement}
                  onChange={(e) =>
                    setDraftProfile({
                      ...draftProfile,
                      visionStatement: e.target.value,
                    })
                  }
                  className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Vision Supporting Summary
                </label>
                <textarea
                  rows={3}
                  value={draftProfile.visionSummary}
                  onChange={(e) =>
                    setDraftProfile({
                      ...draftProfile,
                      visionSummary: e.target.value,
                    })
                  }
                  className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            {/* Editable Experience Timeline */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-slate-700">
                  Verified Professional Experience Timeline
                </label>
                <button
                  type="button"
                  onClick={handleAddExperienceItem}
                  className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:text-blue-800 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Experience Milestone</span>
                </button>
              </div>

              <div className="space-y-3">
                {draftProfile.experienceItems.map((item, idx) => (
                  <div
                    key={item.id}
                    className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700">
                        Experience Entry #{idx + 1}
                      </span>
                      {draftProfile.experienceItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveExperienceItem(item.id)}
                          className="text-xs text-red-600 hover:text-red-700 inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        value={item.role}
                        onChange={(e) => {
                          const updated = [...draftProfile.experienceItems];
                          updated[idx] = { ...item, role: e.target.value };
                          setDraftProfile({
                            ...draftProfile,
                            experienceItems: updated,
                          });
                        }}
                        placeholder="Role / Designation"
                        className="text-xs px-3 py-2 bg-white border border-slate-200 rounded-lg"
                      />
                      <input
                        type="text"
                        value={item.organization}
                        onChange={(e) => {
                          const updated = [...draftProfile.experienceItems];
                          updated[idx] = { ...item, organization: e.target.value };
                          setDraftProfile({
                            ...draftProfile,
                            experienceItems: updated,
                          });
                        }}
                        placeholder="Company / Organization"
                        className="text-xs px-3 py-2 bg-white border border-slate-200 rounded-lg"
                      />
                      <input
                        type="text"
                        value={item.period}
                        onChange={(e) => {
                          const updated = [...draftProfile.experienceItems];
                          updated[idx] = { ...item, period: e.target.value };
                          setDraftProfile({
                            ...draftProfile,
                            experienceItems: updated,
                          });
                        }}
                        placeholder="Period (e.g. Present)"
                        className="text-xs px-3 py-2 bg-white border border-slate-200 rounded-lg"
                      />
                    </div>

                    <textarea
                      rows={2}
                      value={item.description}
                      onChange={(e) => {
                        const updated = [...draftProfile.experienceItems];
                        updated[idx] = {
                          ...item,
                          description: e.target.value,
                          isPlaceholder: false,
                        };
                        setDraftProfile({
                          ...draftProfile,
                          experienceItems: updated,
                        });
                      }}
                      placeholder="Verified description"
                      className="w-full text-xs p-2.5 bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Verified Social Links */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Official LinkedIn URL (Leave blank until verified)
                </label>
                <input
                  type="url"
                  value={draftProfile.linkedinUrl}
                  onChange={(e) =>
                    setDraftProfile({
                      ...draftProfile,
                      linkedinUrl: e.target.value,
                    })
                  }
                  placeholder="https://www.linkedin.com/in/..."
                  className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Other Verified Social Label
                </label>
                <input
                  type="text"
                  value={draftProfile.otherSocialLabel}
                  onChange={(e) =>
                    setDraftProfile({
                      ...draftProfile,
                      otherSocialLabel: e.target.value,
                    })
                  }
                  placeholder="e.g. X / GitHub / Official Profile"
                  className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Other Verified Social URL
                </label>
                <input
                  type="url"
                  value={draftProfile.otherSocialUrl}
                  onChange={(e) =>
                    setDraftProfile({
                      ...draftProfile,
                      otherSocialUrl: e.target.value,
                    })
                  }
                  placeholder="https://..."
                  className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : 'Save Verified Profile'}</span>
              </button>
            </div>
          </form>
        )}

        {/* ============================================================ */}
        {/* 3. PROFESSIONAL BIOGRAPHY & 5. COMPANY VISION                */}
        {/* ============================================================ */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Section 3: Professional Biography */}
          <article className="md:col-span-7 bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 text-blue-700">
                <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center font-bold">
                  <UserCheck className="w-4 h-4 text-blue-700" />
                </div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                  Professional Biography
                </h2>
              </div>
              <span className="text-[11px] font-mono text-slate-500 bg-slate-100 px-2.5 py-1 rounded-md">
                Official Profile
              </span>
            </div>

            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              {profile.biographyParagraph1}
            </p>

            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {profile.biographyParagraph2}
            </p>

            <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Full Name
                </div>
                <div className="font-bold text-slate-900 mt-0.5">
                  {profile.fullName}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Designation
                </div>
                <div className="font-bold text-blue-700 mt-0.5">
                  {profile.designation}
                </div>
              </div>
            </div>
          </article>

          {/* Section 5: Company Vision */}
          <article className="md:col-span-5 bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 text-emerald-700">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center font-bold">
                <Compass className="w-4 h-4 text-emerald-700" />
              </div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                Company Vision for Jobsmart.lk
              </h2>
            </div>

            <blockquote className="p-4 bg-slate-50 border-l-2 border-blue-600 text-xs sm:text-sm font-medium text-slate-800 rounded-r-xl italic leading-relaxed">
              “{profile.visionStatement}”
            </blockquote>

            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {profile.visionSummary}
            </p>
          </article>
        </div>

        {/* ============================================================ */}
        {/* 4. PROFESSIONAL EXPERIENCE TIMELINE                          */}
        {/* ============================================================ */}
        <section className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center">
                <Clock className="w-4 h-4 text-indigo-700" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                  Professional Experience
                </h2>
                <p className="text-xs text-slate-500">
                  Verified leadership positions and structured placeholders for career milestones
                </p>
              </div>
            </div>
          </div>

          <div className="relative pl-6 border-l-2 border-slate-200 space-y-6">
            {profile.experienceItems.map((item) => (
              <div key={item.id} className="relative">
                <div
                  className={`w-3.5 h-3.5 rounded-full absolute -left-[31px] top-1.5 border-2 border-white ${
                    item.isPlaceholder ? 'bg-slate-400' : 'bg-blue-600'
                  }`}
                />
                <div
                  className={`p-5 rounded-xl border ${
                    item.isPlaceholder
                      ? 'bg-slate-50/70 border-dashed border-slate-300'
                      : 'bg-slate-50 border-slate-200'
                  } space-y-1.5`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <h3 className="text-sm sm:text-base font-bold text-slate-900">
                      {item.role}
                    </h3>
                    <span className="text-xs font-mono text-slate-500">
                      {item.period}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-blue-700">
                    {item.organization}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed pt-1">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ============================================================ */}
        {/* 6. OFFICIAL CONTACT & VERIFIED SOCIAL PROFILES               */}
        {/* ============================================================ */}
        <section className="bg-ink text-white rounded-2xl p-6 sm:p-8 shadow-md space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1.5 max-w-xl">
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Official Contact &amp; Verified Social Profiles
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Direct executive communication channels for{' '}
                <strong>{profile.fullName}</strong>, Managing Director (MD) of{' '}
                <strong>Jobsmart.lk</strong>.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <a
                href={`mailto:${profile.email}`}
                className="inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs px-4 py-3 rounded-xl transition-colors cursor-pointer"
              >
                <Mail className="w-4 h-4 text-blue-700" />
                <span>{profile.email}</span>
              </a>

              <a
                href={profile.website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-4 py-3 rounded-xl transition-colors cursor-pointer"
              >
                <Globe className="w-4 h-4" />
                <span>https://aaqil.site</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-80" />
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-800 text-xs">
            <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Official Email
              </div>
              <a
                href={`mailto:${profile.email}`}
                className="font-mono font-semibold text-white hover:text-blue-300 mt-1 block break-all"
              >
                {profile.email}
              </a>
            </div>

            <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Official Website
              </div>
              <a
                href={profile.website}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono font-semibold text-blue-300 hover:text-white mt-1 inline-flex items-center gap-1 break-all"
              >
                <span>{profile.website}</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
            </div>

            <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                LinkedIn &amp; Professional Socials
              </div>
              {hasVerifiedLinkedIn || hasVerifiedOtherSocial ? (
                <div className="flex flex-wrap items-center gap-3 mt-1.5">
                  {hasVerifiedLinkedIn && (
                    <a
                      href={profile.linkedinUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-blue-300 hover:text-white"
                    >
                      <Linkedin className="w-3.5 h-3.5" />
                      <span>LinkedIn</span>
                    </a>
                  )}
                  {hasVerifiedOtherSocial && (
                    <a
                      href={profile.otherSocialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-emerald-300 hover:text-white"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>{profile.otherSocialLabel || 'Official Profile'}</span>
                    </a>
                  )}
                </div>
              ) : (
                <div className="text-slate-400 mt-1 font-mono text-[11px]">
                  Pending Official URL Verification
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Internal Site Navigation Footer Card */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-xs text-slate-600 text-center sm:text-left">
            <span className="font-bold text-slate-900">
              Official Leadership Directory:{' '}
            </span>
            <span className="text-blue-700 font-semibold mr-3">
              Managing Director (/md)
            </span>
            <a
              href="/ceo"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/ceo');
              }}
              className="underline underline-offset-4 font-semibold text-slate-600 hover:text-blue-700 mr-3"
            >
              Founder &amp; CEO (/ceo)
            </a>
            <a
              href="/founder"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/founder');
              }}
              className="underline underline-offset-4 font-semibold text-slate-600 hover:text-blue-700"
            >
              Founder (/founder)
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
              <span>Jobsmart.lk Home</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
