import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence, LayoutGroup, useReducedMotion } from 'motion/react';
import { MaskLines, EASE } from '../components/motion';
import { BreathingGlow, Eyebrow, StepIndicator } from '../components/PageKit';
import {
  FileImage,
  Palette,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  Check,
  Globe,
  Megaphone,
  Crown,
  MessageCircle,
  Building2,
  X,
  Search,
  Copy,
  Upload,
  Landmark,
} from 'lucide-react';
import {
  JobCategory,
  Location,
  EmployerPackageType,
  AdRequest,
  ReferralLink,
  BankAccount,
  JobPayment,
} from '../types';
import {
  apiClient,
  EMPLOYER_PACKAGES,
  getEmployerPackage,
  getWhatsAppBankRequestUrl,
  OFFICIAL_WHATSAPP_DISPLAY,
} from '../lib/api';
import { NaturalImageUploader } from '../components/Image16x9Uploader';
import { INITIAL_CATEGORIES, SRI_LANKA_DISTRICTS } from '../data/sriLankanData';

interface AdvertiseApplyPageProps {
  onNavigate: (path: string) => void;
  initialPackage?: string;
  initialRefCode?: string;
}

export const AdvertiseApplyPage: React.FC<AdvertiseApplyPageProps> = ({
  onNavigate,
  initialPackage,
  initialRefCode,
}) => {
  const resolveInitialPkg = (): EmployerPackageType => {
    const paramPkg =
      initialPackage ||
      (typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('package')
        : null);
    if (paramPkg === 'free_web' || paramPkg === 'social_1000' || paramPkg === 'featured_2400') {
      return paramPkg;
    }
    return 'social_1000';
  };

  const [selectedPackage, setSelectedPackage] = useState<EmployerPackageType>(resolveInitialPkg);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [hasPoster, setHasPoster] = useState<boolean | null>(null);
  const [categories, setCategories] = useState<JobCategory[]>(INITIAL_CATEGORIES);
  const [locations, setLocations] = useState<Location[]>(SRI_LANKA_DISTRICTS);
  const [showMultiDistricts, setShowMultiDistricts] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [upgradingPkg, setUpgradingPkg] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [referenceNo, setReferenceNo] = useState<string | null>(null);
  const [submittedRequest, setSubmittedRequest] = useState<AdRequest | null>(null);
  const [showFreeBoostPopup, setShowFreeBoostPopup] = useState(false);

  // Referral Tracking State (Preserved across all form steps & verified against Firestore)
  const [validatedReferral, setValidatedReferral] = useState<ReferralLink | null>(null);
  const [referralError, setReferralError] = useState<string | null>(null);

  // Form Fields
  const [formData, setFormData] = useState({
    employer_name: '',
    contact_person: '',
    email: '',
    phone: '',
    job_title: '',
    category_id: '',
    workplace_type: 'On-site' as 'On-site' | 'Remote' | 'Hybrid',
    location: 'Colombo',
    city: '',
    additional_districts: [] as string[],
    is_all_island: false,
    employment_type: 'Full-Time',
    salary_info: '',
    job_description: '',
    responsibilities: '',
    requirements: '',
    experience_required: '',
    application_deadline: '',
    preferred_publish_date: '',
    application_url: '',
    poster_whatsapp: '',
    poster_email: '',
    brand_colors: '',
    design_instructions: '',
    additional_instructions: '',
    terms_accepted: false,
  });

  // Files
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [posterPreviewDataUrl, setPosterPreviewDataUrl] = useState<string | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [supportingFiles] = useState<File[]>([]);

  // Bank Accounts & Payment Receipt Upload (Step 4)
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [selectedBankId, setSelectedBankId] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [submittingReceipt, setSubmittingReceipt] = useState(false);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const [submittedPayment, setSubmittedPayment] = useState<JobPayment | null>(null);

  useEffect(() => {
    Promise.allSettled([
      apiClient.getCategories(),
      apiClient.getLocations(),
      apiClient.getBankAccounts(true),
    ]).then(([catsRes, locsRes, banksRes]) => {
      if (catsRes.status === 'fulfilled' && catsRes.value && catsRes.value.length > 0) {
        setCategories(catsRes.value);
      }
      if (locsRes.status === 'fulfilled' && locsRes.value && locsRes.value.length > 0) {
        setLocations(locsRes.value);
      }
      if (banksRes.status === 'fulfilled' && banksRes.value && banksRes.value.length > 0) {
        setBankAccounts(banksRes.value);
        const def = banksRes.value.find((b) => b.is_default) || banksRes.value[0];
        if (def) setSelectedBankId(def.id);
      }
    });
  }, []);

  const handleCopyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleUploadReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submittedRequest?.id || !receiptFile) {
      setReceiptError('Please select a payment receipt file (PDF, JPG, JPEG, PNG, or WebP).');
      return;
    }
    setSubmittingReceipt(true);
    setReceiptError(null);
    try {
      const res = await apiClient.submitJobPaymentReceipt({
        requestId: submittedRequest.id,
        bankAccountId: selectedBankId || bankAccounts[0]?.id || null,
        file: receiptFile,
      });
      if (!res.success || !res.payment) {
        throw new Error(res.error || 'Could not upload payment receipt.');
      }
      setSubmittedPayment(res.payment);
      setReceiptFile(null);
    } catch (err: any) {
      setReceiptError(err?.message || 'Failed to upload receipt.');
    } finally {
      setSubmittingReceipt(false);
    }
  };

  // Validate Referral Code & Record Click in Firebase Firestore
  useEffect(() => {
    const urlRefCode =
      initialRefCode ||
      (typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('ref')
        : null);

    if (urlRefCode && urlRefCode.trim()) {
      setReferralError(null);
      apiClient
        .validateAndRecordReferralClick(urlRefCode.trim())
        .then((res) => {
          if (res.valid && res.link) {
            setValidatedReferral(res.link);
          } else if (res.error) {
            setReferralError(res.error);
          }
        })
        .catch(() => {});
    } else {
      // Check if an active referral was validated earlier in this session
      try {
        const rawStored = sessionStorage.getItem('jobsmart_active_referral');
        if (rawStored) {
          const parsed = JSON.parse(rawStored);
          if (parsed && parsed.code) {
            apiClient
              .resolveReferralAttribution(parsed.code)
              .then((verifiedLink) => {
                if (verifiedLink) {
                  setValidatedReferral(verifiedLink);
                }
              })
              .catch(() => {});
          }
        }
      } catch {
        // Ignore session storage errors
      }
    }
  }, [initialRefCode]);

  useEffect(() => {
    const paramPkg =
      initialPackage ||
      (typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('package')
        : null);
    if (paramPkg === 'free_web' || paramPkg === 'social_1000' || paramPkg === 'featured_2400') {
      setSelectedPackage(paramPkg);
    }
  }, [initialPackage]);

  const activePkg = getEmployerPackage(selectedPackage);
  const reduceMotion = useReducedMotion();

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target;
    if (type === 'checkbox') {
      const checked = (e.target as HTMLInputElement).checked;
      setFormData((prev) => ({ ...prev, [name]: checked }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const validateStep2 = () => {
    if (!formData.employer_name.trim()) return 'Employer/Company Name is required.';
    if (!formData.contact_person.trim()) return 'Contact Person Full Name is required.';
    if (!formData.email.trim() || !formData.email.includes('@'))
      return 'A valid Contact Email is required.';
    if (!formData.phone.trim()) return 'Contact Phone / WhatsApp number is required.';
    if (!formData.job_title.trim()) return 'Job Title is required.';
    if (formData.workplace_type !== 'Remote' && !formData.location.trim()) {
      return 'Primary District is required (or choose Remote / Online Work).';
    }
    if (!formData.job_description.trim()) return 'Job description is required.';
    if (hasPoster && !posterFile && selectedPackage !== 'free_web') {
      return 'Please upload your advertisement poster file, or select Option B for Free Poster Design.';
    }
    return null;
  };

  const handleStep2Submit = (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateStep2();
    if (err) {
      setSubmitError(err);
      return;
    }
    setSubmitError(null);
    setStep(3);
  };

  const handleSubmitFinal = async () => {
    if (!formData.terms_accepted) {
      setSubmitError('Please agree to the Terms & Conditions and Privacy Policy.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const data = new FormData();
      data.append('package_type', selectedPackage);
      data.append('has_poster', hasPoster ? '1' : '0');
      data.append('employer_name', formData.employer_name);
      data.append('contact_person', formData.contact_person);
      data.append('email', formData.email);
      data.append('phone', formData.phone);
      data.append('job_title', formData.job_title);
      data.append('category_id', formData.category_id);
      data.append('workplace_type', formData.workplace_type);
      data.append(
        'location',
        formData.location || (formData.workplace_type === 'Remote' ? 'Online / All Districts' : 'Colombo')
      );
      data.append('city', formData.city);
      data.append('additional_districts', JSON.stringify(formData.additional_districts));
      data.append('is_all_island', formData.is_all_island ? '1' : '0');
      data.append('employment_type', formData.employment_type);
      data.append('salary_info', formData.salary_info);
      data.append('job_description', formData.job_description);
      data.append('responsibilities', formData.responsibilities);
      data.append('requirements', formData.requirements);
      data.append('experience_required', formData.experience_required);
      data.append('application_deadline', formData.application_deadline);
      data.append('preferred_publish_date', formData.preferred_publish_date);
      data.append('application_url', formData.application_url);
      data.append('poster_whatsapp', formData.poster_whatsapp || formData.phone);
      data.append('poster_email', formData.poster_email || formData.email);
      data.append('brand_colors', formData.brand_colors);
      data.append('design_instructions', formData.design_instructions);
      data.append('additional_instructions', formData.additional_instructions);
      data.append('terms_accepted', '1');

      // Attach preserved referral link attribution so Firebase saves and attributes the submission
      if (validatedReferral) {
        data.append('referral_code', validatedReferral.code);
        data.append('referral_link_id', validatedReferral.id);
      }

      if (posterFile) {
        data.append('poster_file', posterFile);
      }
      if (logoFile) {
        data.append('logo_file', logoFile);
      }
      for (const sf of supportingFiles) {
        data.append('supporting_files', sf);
      }

      const resData = await apiClient.submitAdRequest(data);
      if (!resData.success || !resData.reference_no) {
        throw new Error(resData.error || 'Failed to save job submission in Firebase.');
      }

      setReferenceNo(resData.reference_no);
      if (resData.request) {
        setSubmittedRequest(resData.request);
      }
      setStep(4);
      if (selectedPackage === 'free_web') {
        setShowFreeBoostPopup(true);
      }
    } catch (err: any) {
      setSubmitError(err.message || 'Error saving job submission to Firebase. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpgradeFromFree = async (targetPkg: 'social_1000' | 'featured_2400') => {
    if (!referenceNo) return;
    setUpgradingPkg(true);
    setSubmitError(null);
    try {
      const res = await apiClient.upgradeAdRequestPackage(referenceNo, targetPkg, !hasPoster);
      if (!res.success || !res.request) {
        throw new Error(res.error || 'Failed to upgrade package.');
      }
      setSelectedPackage(targetPkg);
      setSubmittedRequest(res.request);
      setShowFreeBoostPopup(false);
    } catch (err: any) {
      setSubmitError(err.message || 'Could not upgrade package.');
    } finally {
      setUpgradingPkg(false);
    }
  };

  const whatsappBankUrl = getWhatsAppBankRequestUrl({
    reference_no: referenceNo,
    job_title: submittedRequest?.job_title || formData.job_title,
    employer_name: submittedRequest?.employer_name || formData.employer_name,
    package_type: selectedPackage,
    package_name: activePkg.name,
    package_price_lkr: activePkg.priceLkr,
  });

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      {/* Verified Partner Referral Banner (when opened via ?ref=UNIQUE_CODE) */}
      {validatedReferral && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-emerald-900">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              <strong>Partner Referral Active:</strong> Referred by{' '}
              <span className="font-semibold">{validatedReferral.referrer_name}</span> · Campaign:{' '}
              <span className="font-semibold">{validatedReferral.campaign_name}</span>
            </span>
          </div>
          <span className="font-mono text-[11px] font-bold bg-white border border-emerald-200 text-emerald-800 px-2.5 py-0.5 rounded-lg self-start sm:self-auto">
            Ref Code: {validatedReferral.code}
          </span>
        </div>
      )}

      {referralError && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 px-4 flex items-center gap-2 text-xs text-amber-800">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            Note: The referral code in your link could not be verified ({referralError}). You can still submit your job vacancy normally below.
          </span>
        </div>
      )}

      {/* Header */}
      <div data-kit="" className="relative overflow-x-clip">
        <BreathingGlow className="-top-48 -right-56" />
        <div className="relative text-center space-y-3">
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
          >
            <Eyebrow>Post a vacancy</Eyebrow>
          </motion.div>
          <h1 className="text-[clamp(30px,5vw,56px)] font-extrabold text-ink leading-[1.05]">
            <MaskLines lines={['Publish your', 'job vacancy.']} lineClassName={['', 'text-coconut']} />
          </h1>
          <motion.p
            className="text-sm sm:text-base text-slate-600 max-w-xl mx-auto leading-relaxed"
            initial={reduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE, delay: 0.3 }}
          >
            Choose between our Free Website Listing, Rs. 1,000 Social Media Share to 23,000+ Job Seekers, or Rs. 2,400 Featured Target Reach.
          </motion.p>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activePkg.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="inline-flex items-center gap-2 text-xs font-bold text-white bg-ink px-3.5 py-1.5 rounded-full"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-coconut" />
              Selected: {activePkg.shortLabel} ({activePkg.priceDisplay})
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Interactive 3-Package Switcher (Shown during Steps 1 - 3) */}
      {step < 4 && (
        <div className="bg-white rounded-[22px] border-[1.5px] border-slate-200 p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
              Your publishing package
            </span>
            <button
              type="button"
              onClick={() => onNavigate('/track')}
              className="text-xs font-bold text-ink border-b-2 border-coconut inline-flex items-center gap-1 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Track already submitted jobs</span>
            </button>
          </div>

          <LayoutGroup id="apply-pkg">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {EMPLOYER_PACKAGES.map((pkg) => {
                const isSelected = selectedPackage === pkg.id;
                const isFree = pkg.id === 'free_web';
                const isSocial = pkg.id === 'social_1000';
                const isFeatured = pkg.id === 'featured_2400';

                return (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => {
                      setSelectedPackage(pkg.id);
                      if (pkg.id === 'free_web' && hasPoster === null) {
                        setHasPoster(true);
                      }
                    }}
                    className={`relative text-left p-4 rounded-2xl border-[1.5px] transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                      isSelected ? 'border-ink text-white' : 'border-slate-200 bg-white hover:border-ink text-ink'
                    }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="apply-pkg-bg"
                        className="absolute inset-0 rounded-[15px] bg-ink"
                        transition={{ type: 'spring', stiffness: 380, damping: 34 }}
                      />
                    )}
                    <div className="relative flex items-center justify-between gap-2">
                      <span className="text-xs font-bold flex items-center gap-1.5">
                        {isFree && <Globe className={`w-4 h-4 shrink-0 ${isSelected ? 'text-emerald-300' : 'text-leaf'}`} />}
                        {isSocial && <Megaphone className="w-4 h-4 text-coconut shrink-0" />}
                        {isFeatured && <Crown className="w-4 h-4 text-coconut shrink-0" />}
                        <span>{pkg.shortLabel}</span>
                      </span>
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-all ${
                          isSelected ? 'bg-coconut text-white scale-100' : 'border-[1.5px] border-slate-300 scale-90'
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3" />}
                      </span>
                    </div>

                    <div className="relative flex items-baseline justify-between gap-2 pt-1">
                      <span className="text-lg font-display font-extrabold">{pkg.priceDisplay}</span>
                      <span className={`text-[11px] text-right ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>
                        {isFree
                          ? 'Website Only'
                          : isSocial
                          ? '23,000+ Social + Free Poster'
                          : 'Featured + Target Reach'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </LayoutGroup>
        </div>
      )}

      {/* Progress Indicator — animated line fills as you move through the steps */}
      <StepIndicator
        current={Math.min(step, 4)}
        labels={['Poster option', 'Vacancy details', 'Review & submit', 'Done']}
      />

      {submitError && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{submitError}</span>
        </div>
      )}

      <motion.div key={`step-${step}`} className="space-y-8" initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.35 }}>
      {/* STEP 1: SELECT POSTER OPTION */}
      {step === 1 && (
        <div className="space-y-6">
          <div className="text-center">
            <h2 className="text-lg font-bold text-slate-900">
              {selectedPackage === 'free_web'
                ? 'How would you like to submit your vacancy?'
                : 'Do you already have an advertisement poster?'}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {selectedPackage === 'free_web'
                ? 'Select Option A for a standard website listing, or Option B if you want our team to design a custom poster and share to 23,000+ job seekers.'
                : 'Both Rs. 1,000 and Rs. 2,400 packages include 1 Free Custom Poster Design (Worth Rs. 500) if you do not have a poster.'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* OPTION A */}
            <div
              onClick={() => {
                setHasPoster(true);
                setSubmitError(null);
              }}
              className={`p-6 rounded-2xl border-2 transition-all cursor-pointer space-y-4 ${
                hasPoster === true
                  ? 'border-blue-600 bg-blue-50/40 shadow-md ring-1 ring-blue-600'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
                  <FileImage className="w-6 h-6" />
                </div>
                {hasPoster === true && (
                  <div className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center">
                    <Check className="w-4 h-4" />
                  </div>
                )}
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {selectedPackage === 'free_web'
                    ? 'Option A: Standard Website Vacancy (or Have My Own Poster)'
                    : 'Option A: Yes, I Already Have a Job Poster'}
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {selectedPackage === 'free_web'
                    ? 'Submit your job title, requirements, and contact details for free publication on the Jobsmart.lk website.'
                    : 'Your company already has an artwork or flyer ready. Upload the file and provide your vacancy details.'}
                </p>
              </div>
              <div className="text-[11px] font-semibold text-blue-700">
                Fast verification & publication
              </div>
            </div>

            {/* OPTION B */}
            <div
              onClick={() => {
                setHasPoster(false);
                if (selectedPackage === 'free_web') {
                  setSelectedPackage('social_1000');
                }
                setSubmitError(null);
              }}
              className={`p-6 rounded-2xl border-2 transition-all cursor-pointer space-y-4 ${
                hasPoster === false
                  ? 'border-blue-600 bg-blue-50/40 shadow-md ring-1 ring-blue-600'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <Palette className="w-6 h-6" />
                </div>
                {hasPoster === false && (
                  <div className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center">
                    <Check className="w-4 h-4" />
                  </div>
                )}
              </div>
              <div>
                <div className="inline-block text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded mb-1">
                  1 Free Poster Design / Edit Included (Worth Rs. 500)
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  Option B: Please Design / Edit My Poster & Share to 23,000+
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Don't have a ready poster or need us to edit/design one? Jobsmart.lk designs or edits a professional recruitment poster for you at no extra charge with our Rs. 1,000 Social Share or Rs. 2,400 Featured package.
                </p>
              </div>
              <div className="text-[11px] font-semibold text-emerald-700">
                Included with Rs. 1,000 Social Media Share & Rs. 2,400 Featured Packages
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-4">
            <button
              disabled={hasPoster === null}
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-2 bg-blue-700 hover:bg-blue-800 text-white font-semibold text-xs sm:text-sm px-6 py-3 rounded-xl disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
            >
              <span>Continue to Step 2</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: VACANCY & FORM FIELDS */}
      {step === 2 && (
        <form onSubmit={handleStep2Submit} className="space-y-8">
          {/* Banner message for Option B */}
          {!hasPoster && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold block">Free Custom Poster Design Activated</span>
                <span>
                  Our creative team will design your recruitment poster at zero extra cost as part of your{' '}
                  <strong>{activePkg.shortLabel}</strong> package. Fill in your vacancy details below.
                </span>
              </div>
            </div>
          )}

          {/* Section 1: Employer & Contact Communication Info */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            <div className="border-b border-slate-100 pb-2">
              <h3 className="text-sm font-bold text-slate-900">
                1. Employer Contact Information (Used to Track Your Jobs)
              </h3>
              <p className="text-[11px] text-slate-500">
                You can use your Phone Number, Email Address, or Reference Number to track all your submitted jobs anytime.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Company / Employer Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="employer_name"
                  placeholder="e.g. Ceylon Solutions (Pvt) Ltd"
                  value={formData.employer_name}
                  onChange={handleInputChange}
                  required
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Contact Person Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="contact_person"
                  placeholder="e.g. Kasun Jayawardena"
                  value={formData.contact_person}
                  onChange={handleInputChange}
                  required
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Email Address <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  name="email"
                  placeholder="e.g. hr@company.lk"
                  value={formData.email}
                  onChange={handleInputChange}
                  required
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  WhatsApp / Phone Number <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  name="phone"
                  placeholder="e.g. 077 123 4567"
                  value={formData.phone}
                  onChange={handleInputChange}
                  required
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Vacancy Details */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            <div className="border-b border-slate-100 pb-2">
              <h3 className="text-sm font-bold text-slate-900">2. Vacancy Details</h3>
              <p className="text-[11px] text-slate-500">
                This information will appear in the structured job listing and on your social media post.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Job Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="job_title"
                  placeholder="e.g. Senior Accounts Executive"
                  value={formData.job_title}
                  onChange={handleInputChange}
                  required
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Industry / Job Category
                </label>
                <select
                  name="category_id"
                  value={formData.category_id}
                  onChange={handleInputChange}
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 cursor-pointer"
                >
                  <option value="">Select Category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Workplace / Online Mode
                </label>
                <select
                  name="workplace_type"
                  value={formData.workplace_type}
                  onChange={(e) => {
                    const nextWp = e.target.value as 'On-site' | 'Remote' | 'Hybrid';
                    setFormData((prev) => ({
                      ...prev,
                      workplace_type: nextWp,
                      location:
                        nextWp === 'Remote'
                          ? 'Online / All Districts'
                          : prev.location === 'Online / All Districts'
                          ? 'Colombo'
                          : prev.location,
                    }));
                  }}
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 cursor-pointer"
                >
                  <option value="On-site">On-site</option>
                  <option value="Hybrid">Hybrid</option>
                  <option value="Remote">Remote / Online Work (Visible in All Districts)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Primary District{' '}
                  {formData.workplace_type === 'Remote' ? (
                    <span className="text-emerald-700 font-normal">(Optional for Online)</span>
                  ) : (
                    <span className="text-red-500">*</span>
                  )}
                </label>
                <select
                  name="location"
                  value={formData.location}
                  onChange={handleInputChange}
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 cursor-pointer"
                >
                  {formData.workplace_type === 'Remote' && (
                    <option value="Online / All Districts">
                      Online / All Districts (No Specific District Required)
                    </option>
                  )}
                  {locations.map((l) => (
                    <option key={l.id} value={l.name}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  City / Town / Branch (Optional)
                </label>
                <input
                  type="text"
                  name="city"
                  placeholder="e.g. Dehiwala, Bambalapitiya, Kandy City"
                  value={formData.city}
                  onChange={handleInputChange}
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Employment Type
                </label>
                <select
                  name="employment_type"
                  value={formData.employment_type}
                  onChange={handleInputChange}
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                >
                  <option value="Full-Time">Full-Time</option>
                  <option value="Part-Time">Part-Time</option>
                  <option value="Contract">Contract</option>
                  <option value="Internship">Internship</option>
                  <option value="Temporary">Temporary</option>
                </select>
              </div>

              {/* Multi-District Branches & Island-Wide Coverage Selector */}
              <div className="sm:col-span-2 bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-800">
                      Multi-District Branches & Island-Wide Coverage (Optional)
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {formData.workplace_type === 'Remote'
                        ? 'Online / Remote works automatically appear in all district filtered searches.'
                        : 'Select additional districts if your company has branches across multiple districts.'}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.is_all_island}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            is_all_island: e.target.checked,
                            additional_districts: e.target.checked
                              ? locations
                                  .filter((l) => l.name !== prev.location)
                                  .map((l) => l.id)
                              : [],
                          }))
                        }
                        className="rounded text-blue-600 h-3.5 w-3.5"
                      />
                      <span>All 25 Districts (Island-Wide)</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowMultiDistricts((v) => !v)}
                      className="text-xs font-bold text-slate-700 hover:text-slate-900 bg-white border border-slate-200 px-2.5 py-1 rounded-lg cursor-pointer"
                    >
                      {showMultiDistricts
                        ? 'Hide Districts'
                        : `+ Select Branch Districts (${formData.additional_districts.length})`}
                    </button>
                  </div>
                </div>

                {showMultiDistricts && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2 pt-2 border-t border-slate-200">
                    {locations
                      .filter((l) => l.name !== formData.location)
                      .map((loc) => {
                        const checked =
                          formData.is_all_island ||
                          formData.additional_districts.includes(loc.id);
                        return (
                          <label
                            key={loc.id}
                            className={`flex items-center gap-1.5 text-[11px] px-2.5 py-1.5 rounded-lg border cursor-pointer transition-colors ${
                              checked
                                ? 'bg-blue-50 border-blue-300 text-blue-900 font-semibold'
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const isChecked = e.target.checked;
                                setFormData((prev) => {
                                  const nextList = isChecked
                                    ? Array.from(
                                        new Set([...prev.additional_districts, loc.id])
                                      )
                                    : prev.additional_districts.filter(
                                        (id) => id !== loc.id
                                      );
                                  return {
                                    ...prev,
                                    is_all_island: false,
                                    additional_districts: nextList,
                                  };
                                });
                              }}
                              className="rounded text-blue-600 h-3.5 w-3.5"
                            />
                            <span className="truncate">{loc.name}</span>
                          </label>
                        );
                      })}
                  </div>
                )}
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Salary / Range (Optional)
                </label>
                <input
                  type="text"
                  name="salary_info"
                  placeholder="e.g. LKR 80,000 - 120,000 / Negotiable"
                  value={formData.salary_info}
                  onChange={handleInputChange}
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Application Deadline (Optional)
                </label>
                <input
                  type="date"
                  name="application_deadline"
                  value={formData.application_deadline}
                  onChange={handleInputChange}
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Full Job Description <span className="text-red-500">*</span>
              </label>
              <textarea
                name="job_description"
                rows={4}
                placeholder="Describe the company, the job role, and key expectations..."
                value={formData.job_description}
                onChange={handleInputChange}
                required
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Key Responsibilities (Optional)
                </label>
                <textarea
                  name="responsibilities"
                  rows={3}
                  placeholder="• Reconcile monthly bank statements&#10;• Prepare payroll filings"
                  value={formData.responsibilities}
                  onChange={handleInputChange}
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Qualifications & Requirements (Optional)
                </label>
                <textarea
                  name="requirements"
                  rows={3}
                  placeholder="• AAT / CA Sri Lanka part-qualification&#10;• 2+ years experience"
                  value={formData.requirements}
                  onChange={handleInputChange}
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Candidate Apply WhatsApp
                </label>
                <input
                  type="text"
                  name="poster_whatsapp"
                  placeholder="e.g. 077 123 4567"
                  value={formData.poster_whatsapp}
                  onChange={handleInputChange}
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Candidate Apply Email
                </label>
                <input
                  type="text"
                  name="poster_email"
                  placeholder="e.g. careers@company.lk"
                  value={formData.poster_email}
                  onChange={handleInputChange}
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Career Portal / Apply URL
                </label>
                <input
                  type="url"
                  name="application_url"
                  placeholder="https://company.lk/careers"
                  value={formData.application_url}
                  onChange={handleInputChange}
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Section 3: File Uploads */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            <div className="border-b border-slate-100 pb-2">
              <h3 className="text-sm font-bold text-slate-900">3. File Uploads & Notes</h3>
              <p className="text-[11px] text-slate-500">
                Accepts JPG, PNG, WebP, and PDF files up to 10MB each.
              </p>
            </div>

            {hasPoster ? (
              <div className="space-y-4">
                <NaturalImageUploader
                  label={`Optional Job Poster / Banner ${selectedPackage === 'free_web' ? '(Optional)' : '*'}`}
                  helperText="Upload any landscape, square, or portrait poster/banner (JPG, PNG, WebP). Your original aspect ratio is preserved cleanly without forced cropping."
                  value={posterPreviewDataUrl}
                  onChange={(dataUrl) => setPosterPreviewDataUrl(dataUrl)}
                  onFileChange={(file) => setPosterFile(file)}
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Upload Company Logo or Reference Image (Optional)
                  </label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => setLogoFile(e.target.files?.[0] || null)}
                    className="w-full text-xs file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 cursor-pointer"
                  />
                  {logoFile && (
                    <div className="flex items-center gap-3 pt-1">
                      {logoFile.type.startsWith('image/') && (
                        <img
                          src={URL.createObjectURL(logoFile)}
                          alt={logoFile.name}
                          className="w-12 h-12 object-contain rounded-lg border border-slate-300 bg-white shrink-0"
                        />
                      )}
                      <p className="text-[11px] text-emerald-600 font-medium">
                        ✓ Selected: {logoFile.name} ({(logoFile.size / 1024 / 1024).toFixed(2)} MB)
                      </p>
                    </div>
                  )}
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Brand Colors / Poster Design Preferences
                  </label>
                  <input
                    type="text"
                    name="brand_colors"
                    placeholder="e.g. Royal Blue & White, modern corporate style"
                    value={formData.brand_colors}
                    onChange={handleInputChange}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Additional Instructions or Notes (Optional)
              </label>
              <textarea
                name="additional_instructions"
                rows={2}
                placeholder="Any special requests or instructions for our team..."
                value={formData.additional_instructions}
                onChange={handleInputChange}
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {/* Navigation Buttons */}
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Step 1</span>
            </button>

            <button
              type="submit"
              className="inline-flex items-center gap-2 bg-blue-700 hover:bg-blue-800 text-white font-semibold text-xs sm:text-sm px-6 py-3 rounded-xl transition-all cursor-pointer"
            >
              <span>Review Request</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      )}

      {/* STEP 3: REVIEW & CONFIRM */}
      {step === 3 && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                Review Your Job Vacancy Submission
              </h2>
              <p className="text-xs text-slate-500">
                Please verify your details and selected package before submitting to our Admin team.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-slate-50 space-y-1">
                <span className="text-slate-400 block">Employer</span>
                <span className="font-bold text-slate-900">{formData.employer_name}</span>
                <div className="text-slate-600">
                  {formData.contact_person} · {formData.phone}
                </div>
                <div className="text-slate-600">{formData.email}</div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 space-y-1">
                <span className="text-slate-400 block">Vacancy</span>
                <span className="font-bold text-slate-900">{formData.job_title}</span>
                <div className="text-slate-600">
                  {formData.location} · {formData.employment_type}
                </div>
                <div className="text-slate-600 font-semibold">
                  {formData.salary_info || 'Salary negotiable'}
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2 text-xs">
              <div className="font-bold text-blue-900 flex items-center justify-between">
                <span>Selected Package: {activePkg.name}</span>
                <span className="text-sm font-extrabold text-blue-800">{activePkg.priceDisplay}</span>
              </div>
              <div className="text-blue-800 space-y-1">
                <div>
                  • Poster Status:{' '}
                  <strong>
                    {selectedPackage === 'free_web'
                      ? posterFile
                        ? `Standard Website Listing + Uploaded Poster (${posterFile.name})`
                        : 'Standard Website Listing (Poster Optional)'
                      : hasPoster
                      ? `Employer Uploaded Poster (${posterFile ? posterFile.name : 'Attached'})`
                      : 'Jobsmart.lk Poster Design / Edit Service Included (Worth Rs. 500)'}
                  </strong>
                </div>
                <div>
                  • Reach:{' '}
                  {selectedPackage === 'free_web'
                    ? 'Jobsmart.lk Website Directory (Can boost to 23,000+ social media anytime)'
                    : selectedPackage === 'social_1000'
                    ? 'Website + Shared to 23,000+ Active Job Seekers on WhatsApp Community, Channel & Facebook'
                    : 'Website + Homepage Featured Badge + Targeted Audience Reach + 23,000+ Social Media Share'}
                </div>
                {activePkg.priceLkr > 0 && (
                  <div>
                    • Payment Method: <strong>Bank Transfer</strong> (Request bank details via WhatsApp{' '}
                    <strong>{OFFICIAL_WHATSAPP_DISPLAY}</strong> in the next step)
                  </div>
                )}
              </div>

              {(posterFile || logoFile) && (
                <div className="pt-3 mt-2 border-t border-blue-200/70 flex flex-wrap items-center gap-4">
                  {posterFile && (
                    <div className="flex items-center gap-3 bg-white p-2.5 rounded-xl border border-blue-200">
                      {posterFile.type.startsWith('image/') ? (
                        <img
                          src={URL.createObjectURL(posterFile)}
                          alt={posterFile.name}
                          className="w-14 h-14 object-contain rounded-lg border border-slate-200 bg-slate-50 shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                          <FileImage className="w-5 h-5" />
                        </div>
                      )}
                      <div>
                        <div className="text-[11px] font-bold text-slate-900">
                          Uploaded Job Poster (Will be saved to Firebase for Admin)
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono truncate max-w-xs">
                          {posterFile.name}
                        </div>
                      </div>
                    </div>
                  )}

                  {logoFile && (
                    <div className="flex items-center gap-3 bg-white p-2.5 rounded-xl border border-blue-200">
                      {logoFile.type.startsWith('image/') && (
                        <img
                          src={URL.createObjectURL(logoFile)}
                          alt={logoFile.name}
                          className="w-12 h-12 object-contain rounded-lg border border-slate-200 bg-slate-50 shrink-0"
                        />
                      )}
                      <div>
                        <div className="text-[11px] font-bold text-slate-900">
                          Uploaded Logo / Reference Image
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono truncate max-w-xs">
                          {logoFile.name}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Terms Agreement Checkbox */}
            <div className="pt-2">
              <label className="flex items-start gap-3 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  name="terms_accepted"
                  checked={formData.terms_accepted}
                  onChange={handleInputChange}
                  className="mt-0.5 rounded text-blue-600 focus:ring-blue-500 h-4 w-4 shrink-0"
                />
                <span>
                  I agree to the{' '}
                  <button
                    type="button"
                    onClick={() => onNavigate('/terms')}
                    className="text-blue-700 underline"
                  >
                    Terms and Conditions
                  </button>{' '}
                  and{' '}
                  <button
                    type="button"
                    onClick={() => onNavigate('/privacy-policy')}
                    className="text-blue-700 underline"
                  >
                    Privacy Policy
                  </button>
                  . I understand that all vacancies are verified by the administration team before publication.
                </span>
              </label>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Edit Details</span>
              </button>

              <button
                disabled={submitting || !formData.terms_accepted}
                onClick={handleSubmitFinal}
                className="inline-flex items-center gap-2 bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs sm:text-sm px-8 py-3.5 rounded-xl disabled:opacity-40 disabled:cursor-not-allowed shadow-md transition-all cursor-pointer"
              >
                <span>{submitting ? 'Submitting Vacancy...' : 'Confirm & Submit Vacancy'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 4: SUCCESS CONFIRMATION + BANK TRANSFER WHATSAPP REQUEST OR FREE BOOST POPUP */}
      {step === 4 && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-10 text-center space-y-6 shadow-xl">
            <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <div className="space-y-2">
              <span className="inline-block text-xs font-bold text-blue-700 bg-blue-50 border border-blue-200 px-3 py-1 rounded-md">
                {activePkg.shortLabel} — {activePkg.priceDisplay}
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {selectedPackage === 'free_web'
                  ? 'Free Website Vacancy Submitted for Admin Approval!'
                  : 'Vacancy Submitted — Complete Bank Transfer Payment'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
                {selectedPackage === 'free_web'
                  ? 'Your job vacancy has been sent to our Admin team for website publication. Want to share your vacancy to 23,000+ active job seekers on WhatsApp & Facebook?'
                  : 'Your job vacancy is saved in our system. Please request our bank transfer details on WhatsApp below to complete your package payment.'}
              </p>
            </div>

            {/* Reference Card */}
            <div className="max-w-sm mx-auto p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                Your Job Reference Number
              </span>
              <span className="text-xl sm:text-2xl font-extrabold font-mono text-blue-700 tracking-wider block">
                {referenceNo}
              </span>
              <span className="text-[11px] text-slate-500 block">
                {formData.job_title} · {formData.employer_name}
              </span>
            </div>

            {/* IF PAID PACKAGE (Rs. 1,000 or Rs. 2,400): SHOW BANK ACCOUNTS + REFERENCE COPY + RECEIPT UPLOAD + CDM WHATSAPP BELOW */}
            {selectedPackage !== 'free_web' ? (
              <div className="max-w-2xl mx-auto space-y-5 text-left">
                {/* 1. Reference Number Note & Copy */}
                <div className="bg-blue-50/80 border border-blue-200 rounded-2xl p-4 sm:p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-bold uppercase text-blue-700 block">
                        Bank Transfer Reference Number
                      </span>
                      <span className="text-lg font-extrabold font-mono text-slate-900">
                        {referenceNo}
                      </span>
                    </div>
                    {referenceNo && (
                      <button
                        type="button"
                        onClick={() => handleCopyText('ref', referenceNo)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold cursor-pointer"
                      >
                        {copiedKey === 'ref' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey === 'ref' ? 'Copied Reference' : 'Copy Reference'}</span>
                      </button>
                    )}
                  </div>
                  <p className="text-xs font-bold text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                    Note: Please Add Reference Number in Your Reference / Remarks When Making The Payment.
                  </p>
                </div>

                {/* 2. Platform Bank Accounts */}
                {bankAccounts.length > 0 && (
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                        <Landmark className="w-4 h-4 text-blue-700" />
                        <span>Official Jobsmart.lk Bank Accounts ({activePkg.priceDisplay})</span>
                      </div>
                      <span className="text-[11px] text-slate-500">Select bank used for payment</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {bankAccounts.map((b) => {
                        const isSelected = selectedBankId === b.id;
                        return (
                          <div
                            key={b.id}
                            onClick={() => setSelectedBankId(b.id)}
                            className={`rounded-xl border-2 p-3.5 space-y-2.5 cursor-pointer transition ${
                              isSelected
                                ? 'border-blue-600 bg-blue-50/40'
                                : 'border-slate-200 bg-slate-50/50 hover:border-slate-300'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-20 h-10 rounded-lg bg-white border border-slate-200 p-1 flex items-center justify-center shrink-0">
                                <img src={b.logo_url} alt={b.bank_name} className="max-w-full max-h-full object-contain" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-900 truncate">{b.bank_name}</div>
                                <div className="text-[11px] text-slate-500 truncate">{b.branch_name}</div>
                              </div>
                            </div>
                            <div className="text-[11px] space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-600 truncate">{b.account_holder_name}</span>
                                <button
                                  type="button"
                                  onClick={(ev) => {
                                    ev.stopPropagation();
                                    handleCopyText(`holder_${b.id}`, b.account_holder_name);
                                  }}
                                  className="text-blue-700 font-bold hover:underline shrink-0 cursor-pointer"
                                >
                                  {copiedKey === `holder_${b.id}` ? 'Copied' : 'Copy'}
                                </button>
                              </div>
                              <div className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5">
                                <strong className="font-mono text-xs text-slate-900">{b.account_number}</strong>
                                <button
                                  type="button"
                                  onClick={(ev) => {
                                    ev.stopPropagation();
                                    handleCopyText(`acc_${b.id}`, b.account_number);
                                  }}
                                  className="inline-flex items-center gap-1 text-blue-700 font-bold hover:underline cursor-pointer"
                                >
                                  {copiedKey === `acc_${b.id}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                  <span>{copiedKey === `acc_${b.id}` ? 'Copied' : 'Copy No'}</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 3. Upload Payment Receipt */}
                <div className="bg-white border-2 border-blue-200 rounded-2xl p-5 space-y-3">
                  {submittedPayment ? (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-2">
                      <div className="flex items-center gap-2 text-emerald-900 font-extrabold text-sm">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                        <span>Thank You! Your Payment Receipt Has Been Submitted Successfully.</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-emerald-800">
                        <span className="px-2.5 py-1 rounded-md bg-amber-100 text-amber-900 font-bold uppercase text-[11px]">
                          Payment Status: Pending
                        </span>
                        <span className="font-mono text-[11px]">File: {submittedPayment.receipt_file_name}</span>
                      </div>
                      <p className="text-xs text-emerald-800">
                        Our finance team will verify your transfer shortly. You can monitor verification progress anytime on the Track page.
                      </p>
                    </div>
                  ) : (
                    <form onSubmit={handleUploadReceipt} className="space-y-3">
                      <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        <Upload className="w-4 h-4 text-blue-700" />
                        <span>Upload Bank Transfer Receipt (PDF, JPG, JPEG, PNG, WebP · Max 5MB)</span>
                      </div>
                      {receiptError && (
                        <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                          {receiptError}
                        </div>
                      )}
                      <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
                        <input
                          type="file"
                          accept=".pdf,image/jpeg,image/jpg,image/png,image/webp"
                          onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                          className="flex-1 text-xs file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
                        />
                        <button
                          type="submit"
                          disabled={submittingReceipt || !receiptFile}
                          className="inline-flex items-center justify-center gap-1.5 bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white font-bold text-xs px-5 py-2.5 rounded-xl cursor-pointer shrink-0"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>{submittingReceipt ? 'Uploading Receipt...' : 'Submit Payment Receipt'}</span>
                        </button>
                      </div>
                    </form>
                  )}
                </div>

                {/* 4. Separate WhatsApp CDM Card Below */}
                <div className="bg-emerald-50/70 border border-emerald-400/80 rounded-2xl p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                        <Building2 className="w-4 h-4 text-emerald-600" />
                        <span>Cash Deposit Machine (CDM) or Need Assistance?</span>
                      </div>
                      <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                        Send CDM Slip or Request Bank Details via WhatsApp ({OFFICIAL_WHATSAPP_DISPLAY})
                      </h3>
                    </div>
                  </div>

                  <p className="text-xs text-slate-700 leading-relaxed">
                    If you paid at a CDM machine or need immediate support, message our team on WhatsApp with your{' '}
                    <strong>Job Reference ({referenceNo})</strong> and <strong>{activePkg.shortLabel}</strong> package details.
                  </p>

                  <a
                    href={whatsappBankUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#1ebe5d] text-white font-extrabold text-xs sm:text-sm px-6 py-3.5 rounded-xl shadow-sm transition-all"
                  >
                    <MessageCircle className="w-5 h-5 shrink-0" />
                    <span>Message Jobsmart.lk on WhatsApp ({OFFICIAL_WHATSAPP_DISPLAY})</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </a>
                </div>
              </div>
            ) : (
              /* IF FREE WEBSITE PACKAGE: INLINE UPGRADE OPTION TO SHARE TO 23,000+ JOB SEEKERS */
              <div className="max-w-2xl mx-auto text-left bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950 text-white rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-yellow-300 bg-yellow-400/10 border border-yellow-400/30 px-3 py-1 rounded-md">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Need to Share Your Vacancy to 23,000+ Job Seekers?</span>
                  </span>
                </div>
                <h3 className="text-lg sm:text-xl font-extrabold text-white">
                  Boost Your Vacancy to Our Social Media Channels + Get a Free Poster Design!
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Upgrade your submitted vacancy (<strong>{referenceNo}</strong>) right now to share across our WhatsApp Community (2,000+), WhatsApp Channel (3,500+), and Facebook Page (17,300) with a Free Custom Poster Design.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    disabled={upgradingPkg}
                    onClick={() => handleUpgradeFromFree('social_1000')}
                    className="p-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-left space-y-1 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between font-bold text-xs text-blue-100">
                      <span>Social Media Share (23,000+)</span>
                      <span className="text-yellow-300 font-extrabold text-sm">Rs. 1,000/=</span>
                    </div>
                    <div className="text-xs font-bold text-white flex items-center gap-1">
                      <span>Upgrade & Request Bank Details</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={upgradingPkg}
                    onClick={() => handleUpgradeFromFree('featured_2400')}
                    className="p-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-left space-y-1 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between font-bold text-xs text-slate-900">
                      <span>Featured + Target Reach</span>
                      <span className="font-extrabold text-sm">Rs. 2,400/=</span>
                    </div>
                    <div className="text-xs font-extrabold text-slate-950 flex items-center gap-1">
                      <span>Upgrade to Featured Reach</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </button>
                </div>
              </div>
            )}

            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={() => onNavigate('/track')}
                className="inline-flex items-center gap-2 bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs sm:text-sm px-6 py-3 rounded-xl shadow-sm cursor-pointer"
              >
                <Search className="w-4 h-4" />
                <span>Track My Submitted Jobs & Status</span>
              </button>
              <button
                onClick={() => onNavigate('/')}
                className="inline-flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs sm:text-sm px-5 py-3 rounded-xl cursor-pointer"
              >
                <span>Back to Homepage</span>
              </button>
            </div>
          </div>

          {/* POPUP MODAL SHOWN IMMEDIATELY AFTER FREE WEBSITE PUBLISH */}
          {showFreeBoostPopup && selectedPackage === 'free_web' && (
            <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
              <div className="relative bg-slate-900 border border-slate-700 rounded-3xl max-w-2xl w-full p-6 sm:p-8 text-white shadow-2xl space-y-5">
                <button
                  type="button"
                  onClick={() => setShowFreeBoostPopup(false)}
                  className="absolute top-4 right-4 p-2 rounded-full bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                  aria-label="Close boost popup"
                >
                  <X className="w-4 h-4" />
                </button>

                <div className="inline-flex items-center gap-2 text-xs font-bold text-emerald-400 bg-emerald-950/90 border border-emerald-700/60 px-3 py-1 rounded-md">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Free Website Listing Submitted ({referenceNo})</span>
                </div>

                <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                  Want to Share Your Vacancy to{' '}
                  <span className="text-yellow-400">23,000+ Active Job Seekers</span> on Social Media?
                </h3>

                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Your free website vacancy is queued for admin approval. Boost your hiring speed right now by sharing your vacancy to our WhatsApp Community, WhatsApp Channel, and Facebook Page—including a <strong className="text-white">Free Custom Job Poster Design (Worth Rs. 500)</strong>!
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div className="p-5 rounded-2xl bg-blue-950/80 border-2 border-blue-500 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <span className="text-[10px] font-bold bg-blue-600 text-white px-2.5 py-0.5 rounded">
                        Most Popular Boost
                      </span>
                      <div className="text-base font-bold text-white">
                        Social Media Share Package
                      </div>
                      <div className="text-2xl font-extrabold text-yellow-400 font-sans">
                        Rs. 1,000/=
                      </div>
                      <ul className="space-y-1.5 text-xs text-slate-300 pt-1">
                        <li>• Share to 23,000+ Job Seekers (WhatsApp & FB)</li>
                        <li>• +1 Free Custom Poster Design (Worth Rs. 500)</li>
                        <li>• Priority Admin Verification</li>
                      </ul>
                    </div>
                    <button
                      type="button"
                      disabled={upgradingPkg}
                      onClick={() => handleUpgradeFromFree('social_1000')}
                      className="w-full bg-yellow-400 hover:bg-yellow-500 text-slate-950 font-extrabold text-xs py-3 px-4 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>{upgradingPkg ? 'Upgrading...' : 'Boost for Rs. 1,000/='}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="p-5 rounded-2xl bg-slate-800/90 border-2 border-amber-500/80 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <span className="text-[10px] font-bold bg-amber-400/20 text-amber-300 border border-amber-400/40 px-2.5 py-0.5 rounded">
                        Maximum Target Reach
                      </span>
                      <div className="text-base font-bold text-white">
                        Featured + Targeted Reach
                      </div>
                      <div className="text-2xl font-extrabold text-amber-300 font-sans">
                        Rs. 2,400/=
                      </div>
                      <ul className="space-y-1.5 text-xs text-slate-300 pt-1">
                        <li>• Homepage Featured Badge & Top Search</li>
                        <li>• Targeted Audience Reach Campaign</li>
                        <li>• 23,000+ Social Share + Free Poster Design</li>
                      </ul>
                    </div>
                    <button
                      type="button"
                      disabled={upgradingPkg}
                      onClick={() => handleUpgradeFromFree('featured_2400')}
                      className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs py-3 px-4 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>{upgradingPkg ? 'Upgrading...' : 'Boost Featured Rs. 2,400/='}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => setShowFreeBoostPopup(false)}
                    className="text-xs text-slate-400 hover:text-white underline cursor-pointer"
                  >
                    No thanks, continue with Free Website Listing only
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
      </motion.div>
    </div>
  );
};