import React, { useState, useEffect, lazy, Suspense } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ScrollProgress } from './components/motion';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { MobileBottomNav } from './components/MobileBottomNav';
import { HomePage } from './pages/HomePage';
import { JobsPage } from './pages/JobsPage';
import { JobDetailPage } from './pages/JobDetailPage';
import { AdvertisePage } from './pages/AdvertisePage';
import { AdvertiseApplyPage } from './pages/AdvertiseApplyPage';
import { TrackPage } from './pages/TrackPage';
import {
  AboutPage,
  ContactPage,
  PrivacyPolicyPage,
  TermsPage,
  NotFoundPage,
} from './pages/StaticPages';
import { CeoProfilePage } from './pages/CeoProfilePage';
import { MdProfilePage } from './pages/MdProfilePage';
import { InterviewPrepPage } from './pages/InterviewPrepPage';
import { BlogPage } from './pages/BlogPage';
import { SeoController } from './components/SeoController';

import { AdminUser, AdminPermissionKey } from './types';
import { EmployerAdModal } from './components/EmployerAdModal';
import { ReferralProgramModal } from './components/ReferralProgramModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { apiClient, getEffectivePermissions, hasJobPermission } from './lib/api';

// Staff, referrer and admin tools load only when someone opens them, so public visitors download less.
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout').then((m) => ({ default: m.AdminLayout })));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard })));
const AdminAnalytics = lazy(() => import('./pages/admin/AdminAnalytics').then((m) => ({ default: m.AdminAnalytics })));
const AdminJobs = lazy(() => import('./pages/admin/AdminJobs').then((m) => ({ default: m.AdminJobs })));
const AdminJobModal = lazy(() => import('./pages/admin/AdminJobModal').then((m) => ({ default: m.AdminJobModal })));
const AdminBlog = lazy(() => import('./pages/admin/AdminBlog').then((m) => ({ default: m.AdminBlog })));
const AdminRequests = lazy(() => import('./pages/admin/AdminRequests').then((m) => ({ default: m.AdminRequests })));
const AdminRequestModal = lazy(() => import('./pages/admin/AdminRequestModal').then((m) => ({ default: m.AdminRequestModal })));
const AdminUsers = lazy(() => import('./pages/admin/AdminUsers').then((m) => ({ default: m.AdminUsers })));
const AdminCategories = lazy(() => import('./pages/admin/AdminCategories').then((m) => ({ default: m.AdminCategories })));
const AdminReferrers = lazy(() => import('./pages/admin/AdminReferrers').then((m) => ({ default: m.AdminReferrers })));
const AdminActivityLogs = lazy(() => import('./pages/admin/AdminActivityLogs').then((m) => ({ default: m.AdminActivityLogs })));
const AdminContactMessages = lazy(() => import('./pages/admin/AdminContactMessages').then((m) => ({ default: m.AdminContactMessages })));
const AdminCommunitySettings = lazy(() => import('./pages/admin/AdminCommunitySettings').then((m) => ({ default: m.AdminCommunitySettings })));
const AdminSecurityTerminal = lazy(() => import('./pages/admin/AdminSecurityTerminal').then((m) => ({ default: m.AdminSecurityTerminal })));
const AdminLegalDocuments = lazy(() => import('./pages/admin/AdminLegalDocuments').then((m) => ({ default: m.AdminLegalDocuments })));
const AdminLoginModal = lazy(() => import('./pages/admin/AdminLoginModal').then((m) => ({ default: m.AdminLoginModal })));
const AdminChangePasswordModal = lazy(() => import('./pages/admin/AdminChangePasswordModal').then((m) => ({ default: m.AdminChangePasswordModal })));
const AdminCallCentre = lazy(() => import('./pages/admin/AdminCallCentre').then((m) => ({ default: m.AdminCallCentre })));
const AdminFinanceWithdrawals = lazy(() => import('./pages/admin/AdminFinanceWithdrawals').then((m) => ({ default: m.AdminFinanceWithdrawals })));
const ReferrerPortal = lazy(() => import('./pages/referrer/ReferrerPortal').then((m) => ({ default: m.ReferrerPortal })));
const StaffPortal = lazy(() => import('./pages/staff/StaffPortal').then((m) => ({ default: m.StaffPortal })));

const PortalLoading = () => (
  <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white text-xs font-mono">Loading…</div>
);

export default function App() {
  const [currentPath, setCurrentPath] = useState<string>(
    () => window.location.pathname + window.location.search
  );
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [adminChecking, setAdminChecking] = useState(true);
  const [adminTab, setAdminTab] = useState('dashboard');

  const [adminJobModalOpen, setAdminJobModalOpen] = useState(false);
  const [adminSelectedRequestId, setAdminSelectedRequestId] = useState<string | null>(null);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [employerPopupOpen, setEmployerPopupOpen] = useState(false);
  const [referralPopupOpen, setReferralPopupOpen] = useState(false);

  // Sync with browser URL
  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname + window.location.search);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Helper to verify whether a pathname is a recognized route on Jobsmart.lk
  const isKnownRoute = (p: string): boolean => {
    if (
      p === '/' ||
      p === '/editme' ||
      p.startsWith('/editme/') ||
      p === '/referrer' ||
      p.startsWith('/referrer/') ||
      p === '/refferer' ||
      p.startsWith('/refferer/') ||
      p === '/jobs' ||
      p.startsWith('/jobs/') ||
      p === '/search' ||
      p === '/categories' ||
      p.startsWith('/categories/') ||
      p === '/locations' ||
      p.startsWith('/locations/') ||
      p === '/government-jobs' ||
      p === '/work-from-home-jobs' ||
      p === '/part-time-student-jobs' ||
      p === '/school-leaver-internships' ||
      p === '/walk-in-interviews' ||
      p === '/advertise' ||
      p === '/advertise/apply' ||
      p === '/post-job' ||
      p === '/track' ||
      p === '/about' ||
      p === '/contact' ||
      p === '/privacy-policy' ||
      p === '/terms' ||
      p === '/interview-prep' ||
      p === '/blog' ||
      p.startsWith('/blog/') ||
      p === '/ceo' ||
      p === '/founder' ||
      p === '/md' ||
      p === '/staff001' ||
      p.startsWith('/staff001/')
    ) {
      return true;
    }
    return false;
  };

  // Automatically redirect /admin or any unknown /anyword route to the homepage (/)
  useEffect(() => {
    const [pathOnly, rawQuery] = currentPath.split('?');
    if (!isKnownRoute(pathOnly)) {
      const preservedSearch = rawQuery ? `?${rawQuery}` : '';
      const targetHome = `/${preservedSearch}`;
      window.history.replaceState({}, '', targetHome);
      setCurrentPath(targetHome);
      window.scrollTo(0, 0);
      return;
    }

    if (
      !pathOnly.startsWith('/editme') &&
      !pathOnly.startsWith('/referrer') &&
      !pathOnly.startsWith('/refferer') &&
      !pathOnly.startsWith('/staff001')
    ) {
      apiClient.recordWebsiteVisit(currentPath);
      const qParams = new URLSearchParams(rawQuery || '');
      const refCode = qParams.get('ref');
      if (refCode) {
        apiClient.validateAndRecordReferralClick(refCode);
      }
    }
  }, [currentPath]);

  const navigate = async (path: string) => {
    // Intercept Post a Vacancy click: check if employer popup is enabled
    if (path === '/advertise') {
      const settings = await apiClient.getSettings();
      if (settings.employer_popup_enabled) {
        setEmployerPopupOpen(true);
        return;
      } else {
        path = '/advertise/apply';
      }
    }

    if (path !== currentPath) {
      window.history.pushState({}, '', path);
      setCurrentPath(path);
      window.scrollTo(0, 0);
    }
  };

  // Check admin session on mount safely
  useEffect(() => {
    async function checkAuth() {
      try {
        const user = await apiClient.getAdminMe();
        if (user) {
          setAdminUser(user);
        }
      } catch (err) {
        console.error('Session check failed:', err);
      } finally {
        setAdminChecking(false);
      }
    }
    checkAuth();
  }, []);

  const handleAdminLogout = async () => {
    await apiClient.adminLogout();
    setAdminUser(null);
    navigate('/');
  };

  // Parse path & params
  const [pathname, searchString] = currentPath.split('?');
  const searchParams = new URLSearchParams(searchString || '');

  // ==========================================
  // CALL CENTRE AGENT PORTAL ROUTING (/staff001)
  // ==========================================
  if (pathname === '/staff001' || pathname.startsWith('/staff001/')) {
    return (
      <Suspense fallback={<PortalLoading />}>
        <StaffPortal onNavigate={navigate} />
      </Suspense>
    );
  }

  // ==========================================
  // REFERRER CRM PORTAL ROUTING (/referrer or /refferer)
  // ==========================================
  if (pathname.startsWith('/referrer') || pathname.startsWith('/refferer')) {
    return (
      <Suspense fallback={<PortalLoading />}>
        <ReferrerPortal onNavigate={navigate} />
      </Suspense>
    );
  }

  // ==========================================
  // HIDDEN ADMIN VIEW ROUTING (/editme ONLY)
  // ==========================================
  if (pathname === '/editme' || pathname.startsWith('/editme/')) {
    if (adminChecking) {
      return (
        <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white text-xs font-mono">
          Verifying security credentials...
        </div>
      );
    }

    if (!adminUser) {
      return (
        <Suspense fallback={<PortalLoading />}>
        <AdminLoginModal
          onSuccess={(user) => {
            setAdminUser(user);
          }}
          onCancel={() => navigate('/')}
        />
        </Suspense>
      );
    }

    const effectivePerms = getEffectivePermissions(adminUser);
    const hasPerm = (key: AdminPermissionKey) =>
      adminUser.role === 'super_admin' || effectivePerms.includes(key);

    return (
      <Suspense fallback={<PortalLoading />}>
      <AdminLayout
        user={adminUser}
        currentTab={adminTab}
        onSelectTab={setAdminTab}
        onLogout={handleAdminLogout}
        onChangePasswordClick={() => setChangePasswordOpen(true)}
        onNavigatePublic={navigate}
      >
        {adminTab === 'dashboard' && (
          <AdminDashboard
            onSelectTab={setAdminTab}
            onOpenJobForm={() => setAdminJobModalOpen(true)}
            onSelectRequest={(id) => setAdminSelectedRequestId(id)}
          />
        )}
        {adminTab === 'analytics' && hasPerm('analytics') && (
          <AdminAnalytics onNavigatePublic={navigate} />
        )}
        {adminTab === 'jobs' && hasJobPermission(adminUser, 'any') && (
          <AdminJobs onNavigatePublic={navigate} />
        )}
        {adminTab === 'archive' && hasJobPermission(adminUser, 'any') && (
          <AdminJobs initialVaultMode={true} onNavigatePublic={navigate} />
        )}
        {adminTab === 'blog' && hasPerm('blog') && <AdminBlog onNavigatePublic={navigate} />}
        {adminTab === 'call_centre' && hasPerm('call_centre') && <AdminCallCentre />}
        {adminTab === 'finance_withdrawals' && hasPerm('finance_withdrawals') && (
          <AdminFinanceWithdrawals currentUser={adminUser} />
        )}
        {adminTab === 'referrers' && hasPerm('referrers') && (
          <AdminReferrers
            currentUser={adminUser}
            onSelectRequest={(id) => setAdminSelectedRequestId(id)}
          />
        )}
        {adminTab === 'categories' && hasPerm('categories') && <AdminCategories />}
        {adminTab === 'requests' && hasPerm('requests') && <AdminRequests />}
        {adminTab === 'messages' && hasPerm('messages') && <AdminContactMessages />}
        {adminTab === 'community' && hasPerm('community') && <AdminCommunitySettings />}
        {adminTab === 'users' && hasPerm('users') && <AdminUsers />}
        {adminTab === 'legal_documents' && adminUser.role === 'super_admin' && (
          <AdminLegalDocuments currentUser={adminUser} />
        )}
        {adminTab === 'security_terminal' && adminUser.role === 'super_admin' && (
          <AdminSecurityTerminal
            currentUser={adminUser}
            onUserUpdated={(updatedUser) => setAdminUser(updatedUser)}
          />
        )}
        {adminTab === 'activity' && hasPerm('activity') && <AdminActivityLogs />}

        {/* Global Admin Modals */}
        {adminJobModalOpen && hasJobPermission(adminUser, 'create') && (
          <AdminJobModal
            jobId={null}
            onClose={() => setAdminJobModalOpen(false)}
            onSaved={() => {
              setAdminJobModalOpen(false);
              setAdminTab('jobs');
            }}
          />
        )}
        {adminSelectedRequestId && (
          <AdminRequestModal
            requestId={adminSelectedRequestId}
            onClose={() => setAdminSelectedRequestId(null)}
            onUpdated={() => {}}
          />
        )}
        {changePasswordOpen && (
          <AdminChangePasswordModal
            mustChange={false}
            onClose={() => setChangePasswordOpen(false)}
            onSuccess={() => {
              setChangePasswordOpen(false);
            }}
          />
        )}
      </AdminLayout>
      </Suspense>
    );
  }

  // ==========================================
  // PUBLIC WEBSITE ROUTING
  // ==========================================
  const renderPublicContent = () => {
    // 1. Home
    if (pathname === '/') {
      return (
        <HomePage
          onNavigate={navigate}
          onSelectJob={(slug) => navigate(`/jobs/${slug}`)}
        />
      );
    }

    // 2. Job Details: /jobs/:slug
    if (pathname.startsWith('/jobs/')) {
      const slug = pathname.replace('/jobs/', '');
      return (
        <JobDetailPage
          slug={slug}
          onBack={() => navigate('/jobs')}
          onSelectJob={(s) => navigate(`/jobs/${s}`)}
          onNavigate={navigate}
        />
      );
    }

    // 3. All Jobs, Categories, Locations & Dedicated Search-Intent SEO Routes
    if (
      pathname === '/jobs' ||
      pathname === '/search' ||
      pathname === '/categories' ||
      pathname.startsWith('/categories/') ||
      pathname === '/locations' ||
      pathname.startsWith('/locations/') ||
      pathname === '/government-jobs' ||
      pathname === '/work-from-home-jobs' ||
      pathname === '/part-time-student-jobs' ||
      pathname === '/school-leaver-internships' ||
      pathname === '/walk-in-interviews'
    ) {
      let initialCat = searchParams.get('category') || 'all';
      let initialLoc = searchParams.get('location') || 'all';
      let initialWorkplace = searchParams.get('workplace_type') || 'all';
      let initialEmployment = searchParams.get('employment_type') || 'all';
      let initialSearch = searchParams.get('q') || '';

      if (pathname.startsWith('/categories/')) {
        initialCat = pathname.replace('/categories/', '');
      } else if (pathname.startsWith('/locations/')) {
        const locSlug = pathname.replace('/locations/', '');
        initialLoc = locSlug === 'negombo' ? 'gampaha' : locSlug;
      } else if (pathname === '/government-jobs') {
        initialCat = 'government-public-sector';
      } else if (pathname === '/work-from-home-jobs') {
        initialWorkplace = 'Remote';
      } else if (pathname === '/part-time-student-jobs') {
        initialEmployment = 'Part-Time';
      } else if (pathname === '/school-leaver-internships') {
        initialEmployment = 'Internship';
      } else if (pathname === '/walk-in-interviews') {
        initialSearch = initialSearch || 'Walk-in';
      }

      return (
        <JobsPage
          initialSearch={initialSearch}
          initialCategory={initialCat}
          initialLocation={initialLoc}
          initialWorkplace={initialWorkplace}
          initialEmployment={initialEmployment}
          initialFeatured={searchParams.get('featured') || ''}
          onSelectJob={(slug) => navigate(`/jobs/${slug}`)}
          onNavigate={navigate}
        />
      );
    }

    // 4. Employers / Advertise Package
    if (pathname === '/advertise') {
      return <AdvertisePage onNavigate={navigate} />;
    }

    // 5. Submit Advertisement Request Form (Supports both /advertise/apply and /post-job?ref=UNIQUE_CODE)
    if (pathname === '/advertise/apply' || pathname === '/post-job') {
      return (
        <AdvertiseApplyPage
          onNavigate={navigate}
          initialPackage={searchParams.get('package') || undefined}
          initialRefCode={searchParams.get('ref') || undefined}
        />
      );
    }

    // 6. Track Request
    if (pathname === '/track') {
      return <TrackPage onNavigate={navigate} />;
    }

    // 7. Static Pages
    if (pathname === '/about') {
      return <AboutPage onNavigate={navigate} />;
    }
    if (pathname === '/contact') {
      return <ContactPage onNavigate={navigate} />;
    }
    if (pathname === '/privacy-policy') {
      return <PrivacyPolicyPage />;
    }
    if (pathname === '/terms') {
      return <TermsPage />;
    }

    // 8. Interview Preparation Page (/interview-prep)
    if (pathname === '/interview-prep') {
      return <InterviewPrepPage onNavigate={navigate} />;
    }

    // 9. Public Blog Listing & Individual Post Page (/blog and /blog/:slug)
    if (pathname === '/blog' || pathname.startsWith('/blog/')) {
      const blogSlug = pathname.startsWith('/blog/')
        ? pathname.replace('/blog/', '').trim()
        : undefined;
      return <BlogPage slug={blogSlug || undefined} onNavigate={navigate} />;
    }

    // 10. Official Leadership, Founder, CEO & Managing Director Profiles (/ceo, /founder, /md)
    if (pathname === '/ceo' || pathname === '/founder') {
      return (
        <CeoProfilePage
          onNavigate={navigate}
          variant={pathname === '/founder' ? 'founder' : 'ceo'}
        />
      );
    }

    if (pathname === '/md') {
      return <MdProfilePage onNavigate={navigate} />;
    }

    // 11. Any unknown route (/admin, /anyword, etc.) redirects immediately to HomePage
    return (
      <HomePage
        onNavigate={navigate}
        onSelectJob={(slug) => navigate(`/jobs/${slug}`)}
      />
    );
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-ground text-ink pb-16 md:pb-0">
        <ScrollProgress />
        <SeoController currentPath={currentPath} />
        <Header currentPath={currentPath} onNavigate={navigate} />
        <AnimatePresence mode="wait" initial={false}>
          <motion.main
            key={pathname}
            data-autoreveal={
              pathname === '/' || pathname.startsWith('/jobs') || pathname === '/search' || pathname.startsWith('/categories') || pathname.startsWith('/locations') || pathname.endsWith('-jobs') || pathname === '/part-time-student-jobs' || pathname === '/school-leaver-internships' || pathname === '/walk-in-interviews'
                ? undefined
                : ''
            }
            className="flex-1"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          >
            {renderPublicContent()}
          </motion.main>
        </AnimatePresence>
        <Footer
          onNavigate={navigate}
          onOpenReferralPopup={() => setReferralPopupOpen(true)}
        />
        <MobileBottomNav
          currentPath={currentPath}
          onNavigate={navigate}
          onOpenReferralPopup={() => setReferralPopupOpen(true)}
        />

        {/* Employer Vacancy Promotion Modal (can be toggled in Admin Panel) */}
        <EmployerAdModal
          isOpen={employerPopupOpen}
          onClose={() => setEmployerPopupOpen(false)}
          onNavigate={navigate}
        />

        {/* Referral Program Popup Modal (opened from Footer 'Referral Program' link) */}
        <ReferralProgramModal
          isOpen={referralPopupOpen}
          onClose={() => setReferralPopupOpen(false)}
          onContinueToPortal={(mode) => {
            setReferralPopupOpen(false);
            navigate(mode === 'register' ? '/referrer?mode=register' : '/referrer');
          }}
        />
      </div>
    </ErrorBoundary>
  );
}
