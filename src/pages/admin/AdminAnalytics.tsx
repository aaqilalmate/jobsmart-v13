import React, { useState, useEffect, useMemo } from 'react';
import QRCode from 'qrcode';
import {
  BarChart3,
  Users,
  Eye,
  MousePointerClick,
  QrCode,
  Link2,
  Search,
  Globe,
  RefreshCw,
  Download,
  Copy,
  Check,
  Trash2,
  Share2,
  Lock,
  Sparkles,
  ExternalLink,
  TrendingUp,
  Briefcase,
  AlertCircle,
  CheckCircle2,
  Plus,
} from 'lucide-react';
import { QrCampaign } from '../../types';
import { apiClient } from '../../lib/api';

interface AdminAnalyticsProps {
  onNavigatePublic?: (path: string) => void;
}

type AnalyticsPeriod = 'today' | '7d' | '30d' | 'all';
type ActiveSubTab = 'overview' | 'jobs' | 'qrcodes';

export const AdminAnalytics: React.FC<AdminAnalyticsProps> = ({ onNavigatePublic }) => {
  const [period, setPeriod] = useState<AnalyticsPeriod>('30d');
  const [activeSubTab, setActiveSubTab] = useState<ActiveSubTab>('overview');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [bannerMessage, setBannerMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [dashboard, setDashboard] = useState<
    Awaited<ReturnType<typeof apiClient.getWebAnalyticsDashboard>> | null
  >(null);

  // Per-Job table search & filter
  const [jobSearch, setJobSearch] = useState('');
  const [jobStatusFilter, setJobStatusFilter] = useState<'all' | 'published' | 'shared'>('all');
  const [togglingKey, setTogglingKey] = useState<string | null>(null);

  // QR Generator Form State
  const [qrTitle, setQrTitle] = useState('');
  const [qrTargetType, setQrTargetType] = useState<'homepage' | 'job' | 'custom'>('homepage');
  const [qrSelectedJobId, setQrSelectedJobId] = useState('');
  const [qrCustomPath, setQrCustomPath] = useState('/jobs');
  const [qrCustomCode, setQrCustomCode] = useState('');
  const [creatingQr, setCreatingQr] = useState(false);

  // Selected QR campaign for preview & download
  const [selectedQr, setSelectedQr] = useState<QrCampaign | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrSvgString, setQrSvgString] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadAnalytics = async (silent = false) => {
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    try {
      const data = await apiClient.getWebAnalyticsDashboard(period);
      setDashboard(data);
      if (data.qrCampaigns.length > 0 && !selectedQr) {
        setSelectedQr(data.qrCampaigns[0]);
      } else if (selectedQr) {
        const updatedSelected = data.qrCampaigns.find((q) => q.id === selectedQr.id);
        if (updatedSelected) setSelectedQr(updatedSelected);
      }
    } catch (err: any) {
      setBannerMessage({
        type: 'error',
        text: err?.message || 'Failed to load web analytics data.',
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, [period]);

  const getFullTrackableUrl = (targetPath: string) => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://jobsmart.lk';
    const cleanPath = targetPath.startsWith('/') ? targetPath : `/${targetPath}`;
    return `${origin}${cleanPath}`;
  };

  // Generate high-res QR Code PNG DataURL & SVG whenever selectedQr changes
  useEffect(() => {
    let active = true;
    async function renderQr() {
      if (!selectedQr) {
        setQrDataUrl('');
        setQrSvgString('');
        return;
      }
      const fullUrl = getFullTrackableUrl(selectedQr.target_path);
      try {
        const [pngUrl, svgStr] = await Promise.all([
          QRCode.toDataURL(fullUrl, {
            width: 1024,
            margin: 2,
            color: {
              dark: '#0f172a',
              light: '#ffffff',
            },
            errorCorrectionLevel: 'H',
          }),
          QRCode.toString(fullUrl, {
            type: 'svg',
            margin: 2,
            color: {
              dark: '#0f172a',
              light: '#ffffff',
            },
            errorCorrectionLevel: 'H',
          }),
        ]);
        if (active) {
          setQrDataUrl(pngUrl);
          setQrSvgString(svgStr);
        }
      } catch (err) {
        console.error('QR generation failed:', err);
      }
    }
    renderQr();
    return () => {
      active = false;
    };
  }, [selectedQr]);

  const handleToggleShare = async (
    jobId: string,
    target: 'submitter' | 'referrer',
    nextState: boolean
  ) => {
    const key = `${jobId}_${target}`;
    setTogglingKey(key);
    setBannerMessage(null);
    try {
      const res = await apiClient.toggleJobAnalyticsSharing(jobId, target, nextState);
      if (!res.success) {
        throw new Error(res.error || 'Could not update analytics sharing.');
      }
      setDashboard((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          jobPerformance: prev.jobPerformance.map((j) =>
            j.id === jobId
              ? {
                  ...j,
                  share_analytics_with_submitter:
                    target === 'submitter' ? nextState : j.share_analytics_with_submitter,
                  share_analytics_with_referrer:
                    target === 'referrer' ? nextState : j.share_analytics_with_referrer,
                }
              : j
          ),
        };
      });
      setBannerMessage({
        type: 'success',
        text: `Live job analytics ${nextState ? 'shared with' : 'hidden from'} ${
          target === 'submitter' ? 'Job Submitter (/track)' : 'Preferred Referrer (/referrer)'
        }.`,
      });
    } catch (err: any) {
      setBannerMessage({
        type: 'error',
        text: err?.message || 'Failed to update sharing settings.',
      });
    } finally {
      setTogglingKey(null);
    }
  };

  const handleCreateQrCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerMessage(null);
    if (!qrTitle.trim()) {
      setBannerMessage({
        type: 'error',
        text: 'Please enter a descriptive title for the QR code campaign.',
      });
      return;
    }
    if (qrTargetType === 'job' && !qrSelectedJobId) {
      setBannerMessage({
        type: 'error',
        text: 'Please select a published job vacancy for this QR code.',
      });
      return;
    }

    setCreatingQr(true);
    try {
      const res = await apiClient.createQrCampaign({
        title: qrTitle.trim(),
        target_type: qrTargetType,
        job_id: qrTargetType === 'job' ? qrSelectedJobId : undefined,
        custom_path: qrTargetType === 'custom' ? qrCustomPath : undefined,
        custom_code: qrCustomCode.trim() || undefined,
      });
      if (!res.success || !res.campaign) {
        throw new Error(res.error || 'Failed to create QR campaign.');
      }
      setQrTitle('');
      setQrCustomCode('');
      setSelectedQr(res.campaign);
      setBannerMessage({
        type: 'success',
        text: `Trackable QR code "${res.campaign.title}" (${res.campaign.code}) created! Download PNG or SVG on the right.`,
      });
      await loadAnalytics(true);
    } catch (err: any) {
      setBannerMessage({
        type: 'error',
        text: err?.message || 'Could not generate QR code.',
      });
    } finally {
      setCreatingQr(false);
    }
  };

  const handleDeleteQr = async (qr: QrCampaign) => {
    try {
      await apiClient.deleteQrCampaign(qr.id);
      if (selectedQr?.id === qr.id) {
        setSelectedQr(null);
      }
      setBannerMessage({
        type: 'success',
        text: `QR code campaign "${qr.title}" deleted.`,
      });
      await loadAnalytics(true);
    } catch (err: any) {
      setBannerMessage({
        type: 'error',
        text: err?.message || 'Could not delete QR campaign.',
      });
    }
  };

  const handleDownloadPng = () => {
    if (!qrDataUrl || !selectedQr) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `jobsmart-qr-${selectedQr.code.toLowerCase()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadSvg = () => {
    if (!qrSvgString || !selectedQr) return;
    const blob = new Blob([qrSvgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `jobsmart-qr-${selectedQr.code.toLowerCase()}.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopyUrl = async (id: string, path: string) => {
    const fullUrl = getFullTrackableUrl(path);
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 2200);
    } catch {
      // Fallback
    }
  };

  const filteredJobs = useMemo(() => {
    const list = dashboard?.jobPerformance || [];
    return list.filter((j) => {
      if (jobStatusFilter === 'published' && j.status !== 'published') return false;
      if (
        jobStatusFilter === 'shared' &&
        !j.share_analytics_with_submitter &&
        !j.share_analytics_with_referrer
      ) {
        return false;
      }
      if (!jobSearch.trim()) return true;
      const q = jobSearch.trim().toLowerCase();
      return (
        j.title.toLowerCase().includes(q) ||
        j.company_name.toLowerCase().includes(q) ||
        j.category_name.toLowerCase().includes(q) ||
        j.location_name.toLowerCase().includes(q) ||
        (j.referrer_name || '').toLowerCase().includes(q)
      );
    });
  }, [dashboard, jobSearch, jobStatusFilter]);

  const publishedJobsList = useMemo(() => {
    return (dashboard?.jobPerformance || []).filter((j) => j.status === 'published');
  }, [dashboard]);

  if (loading && !dashboard) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-72 bg-slate-200 animate-pulse rounded-xl" />
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-28 bg-slate-200 animate-pulse rounded-2xl" />
          ))}
        </div>
        <div className="h-96 bg-slate-200 animate-pulse rounded-2xl" />
      </div>
    );
  }

  const kpis = dashboard?.kpis || {
    todayUniqueVisitors: 0,
    todayTotalVisits: 0,
    weeklyUniqueVisitors: 0,
    monthlyUniqueVisitors: 0,
    allTimeUniqueVisitors: 0,
    periodUniqueVisitors: 0,
    periodTotalVisits: 0,
    periodUniqueJobViews: 0,
    periodUniqueApplyClicks: 0,
    overallCtrPercent: 0,
    totalQrScans: 0,
    uniqueQrScans: 0,
    totalReferralClicks: 0,
    uniqueReferralClicks: 0,
  };

  const maxDailyVisits = Math.max(
    1,
    ...(dashboard?.dailySeries || []).map((d) => Math.max(d.totalVisits, d.jobViews, 1))
  );

  return (
    <div className="space-y-6">
      {/* Top Header & Period Selector */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-md">
            <BarChart3 className="w-3.5 h-3.5" />
            <span>100% Real-Time First-Party Web Analytics & QR Attribution</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Web Traffic, Search Terms, Job CTR & QR Code Studio
          </h1>
          <p className="text-xs text-slate-500">
            Strictly deduplicated per visitor (<code className="font-mono">visitor_hash</code>) — repeated visits or refreshes by the same user never inflate unique counts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'today', label: 'Today (Daily)' },
              { id: '7d', label: 'Last 7 Days (Weekly)' },
              { id: '30d', label: 'Last 30 Days (Monthly)' },
              { id: 'all', label: 'All Time' },
            ] as Array<{ id: AnalyticsPeriod; label: string }>
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPeriod(opt.id)}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                period === opt.id
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {opt.label}
            </button>
          ))}

          <button
            type="button"
            onClick={() => loadAnalytics(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Syncing...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {bannerMessage && (
        <div
          className={`p-4 rounded-xl border text-xs flex items-center justify-between gap-2 ${
            bannerMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <div className="flex items-center gap-2">
            {bannerMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <span>{bannerMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBannerMessage(null)}
            className="text-[11px] font-bold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Top 6 KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {/* Card 1: Daily / Weekly / Monthly Unique Visitors */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1.5 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
            <span>Unique Visitors</span>
            <Users className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
            {kpis.periodUniqueVisitors.toLocaleString()}
          </div>
          <div className="text-[10px] text-slate-500 font-mono">
            Today: <strong>{kpis.todayUniqueVisitors}</strong> · 7d:{' '}
            <strong>{kpis.weeklyUniqueVisitors}</strong> · 30d:{' '}
            <strong>{kpis.monthlyUniqueVisitors}</strong>
          </div>
        </div>

        {/* Card 2: Total Website Visits */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1.5 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
            <span>Website Sessions</span>
            <Globe className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-extrabold text-indigo-700 font-mono tabular-nums">
            {kpis.periodTotalVisits.toLocaleString()}
          </div>
          <div className="text-[10px] text-slate-500">
            Today sessions: <strong>{kpis.todayTotalVisits}</strong> · All-time unique:{' '}
            <strong>{kpis.allTimeUniqueVisitors}</strong>
          </div>
        </div>

        {/* Card 3: Unique Job Views */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1.5 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
            <span>Unique Job Views</span>
            <Eye className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 font-mono tabular-nums">
            {kpis.periodUniqueJobViews.toLocaleString()}
          </div>
          <div className="text-[10px] text-slate-500">
            Deduplicated 1 view per user/job
          </div>
        </div>

        {/* Card 4: Unique Apply Clicks & CTR % */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1.5 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
            <span>Job Apply CTR %</span>
            <MousePointerClick className="w-4 h-4 text-amber-600" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-amber-700 font-mono tabular-nums">
              {kpis.overallCtrPercent}%
            </span>
            <span className="text-xs font-bold text-slate-600 font-mono">
              ({kpis.periodUniqueApplyClicks} applies)
            </span>
          </div>
          <div className="text-[10px] text-slate-500">
            WhatsApp, Email & Portal clicks
          </div>
        </div>

        {/* Card 5: QR Code Scans */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1.5 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
            <span>QR Code Scans</span>
            <QrCode className="w-4 h-4 text-purple-600" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-purple-700 font-mono tabular-nums">
              {kpis.uniqueQrScans.toLocaleString()}
            </span>
            <span className="text-xs text-slate-500 font-mono">
              / {kpis.totalQrScans} total
            </span>
          </div>
          <div className="text-[10px] text-slate-500">
            Across {dashboard?.qrCampaigns.length || 0} active QR codes
          </div>
        </div>

        {/* Card 6: Referral Link Visits */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1.5 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
            <span>Referral Link Visits</span>
            <Link2 className="w-4 h-4 text-teal-600" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-teal-700 font-mono tabular-nums">
              {kpis.uniqueReferralClicks.toLocaleString()}
            </span>
            <span className="text-xs text-slate-500 font-mono">
              / {kpis.totalReferralClicks} total
            </span>
          </div>
          <div className="text-[10px] text-slate-500">
            Partner <code className="font-mono">?ref=CODE</code> traffic
          </div>
        </div>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-2xs">
        <button
          type="button"
          onClick={() => setActiveSubTab('overview')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
            activeSubTab === 'overview'
              ? 'bg-blue-600 text-white shadow-2xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          <span>Traffic Sources, Daily Visits & Search Terms</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('jobs')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
            activeSubTab === 'jobs'
              ? 'bg-blue-600 text-white shadow-2xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Briefcase className="w-4 h-4" />
          <span>
            Per-Job Views, CTR & Sharing Controls ({dashboard?.jobPerformance.length || 0})
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('qrcodes')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
            activeSubTab === 'qrcodes'
              ? 'bg-blue-600 text-white shadow-2xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <QrCode className="w-4 h-4" />
          <span>Trackable QR Code Studio ({dashboard?.qrCampaigns.length || 0})</span>
        </button>
      </div>

      {/* =================================================================
          SUB-TAB 1: TRAFFIC SOURCES, DAILY VISITS & SEARCH TERMS
         ================================================================= */}
      {activeSubTab === 'overview' && (
        <div className="space-y-6">
          {/* 14-Day Daily Traffic & Job Engagement Trend */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Last 14 Days — Daily Unique Visitors & Job Engagement
                </h2>
                <p className="text-xs text-slate-500">
                  Real daily unique visitors vs. unique job views recorded in Firestore
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs font-semibold">
                <span className="flex items-center gap-1.5 text-slate-700">
                  <span className="w-3 h-3 rounded-xs bg-blue-600 inline-block" />
                  Unique Visitors
                </span>
                <span className="flex items-center gap-1.5 text-slate-700">
                  <span className="w-3 h-3 rounded-xs bg-emerald-500 inline-block" />
                  Unique Job Views
                </span>
                <span className="flex items-center gap-1.5 text-slate-700">
                  <span className="w-3 h-3 rounded-xs bg-amber-500 inline-block" />
                  Apply Clicks
                </span>
              </div>
            </div>

            <div className="grid grid-cols-14 gap-1.5 sm:gap-2 items-end h-44 pt-4 px-1">
              {(dashboard?.dailySeries || []).map((day) => {
                const visitorHeight = Math.max(
                  6,
                  Math.round((day.uniqueVisitors / maxDailyVisits) * 120)
                );
                const jobViewHeight = Math.max(
                  6,
                  Math.round((day.jobViews / maxDailyVisits) * 120)
                );
                const applyHeight = Math.max(
                  4,
                  Math.round((day.applyClicks / maxDailyVisits) * 120)
                );

                return (
                  <div
                    key={day.dateKey}
                    className="flex flex-col items-center gap-1.5 group"
                    title={`${day.label}: ${day.uniqueVisitors} Unique Visitors (${day.totalVisits} sessions), ${day.jobViews} Job Views, ${day.applyClicks} Apply Clicks`}
                  >
                    <div className="text-[9px] font-mono text-slate-500 tabular-nums">
                      {day.uniqueVisitors > 0 || day.jobViews > 0
                        ? `${day.uniqueVisitors}/${day.jobViews}`
                        : '0'}
                    </div>
                    <div className="w-full flex items-end justify-center gap-0.5 h-32 bg-slate-50 rounded-lg p-1 border border-slate-100">
                      <div
                        className="w-2 sm:w-2.5 bg-blue-600 rounded-t transition-all"
                        style={{ height: `${visitorHeight}px` }}
                      />
                      <div
                        className="w-2 sm:w-2.5 bg-emerald-500 rounded-t transition-all"
                        style={{ height: `${jobViewHeight}px` }}
                      />
                      {day.applyClicks > 0 && (
                        <div
                          className="w-1.5 sm:w-2 bg-amber-500 rounded-t transition-all"
                          style={{ height: `${applyHeight}px` }}
                        />
                      )}
                    </div>
                    <span className="text-[9px] sm:text-[10px] font-mono text-slate-500 truncate">
                      {day.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* LEFT: How Clients Come to Our Web (Traffic Source Attribution) */}
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-base font-extrabold text-slate-900">
                  How Clients & Job Seekers Come to Our Website
                </h2>
                <p className="text-xs text-slate-500">
                  Automatic attribution from Google Search, WhatsApp, Social Media, Partner Referral Links (<code className="font-mono">?ref=</code>), and QR Code Scans (<code className="font-mono">?qr=</code>).
                </p>
              </div>

              <div className="space-y-3">
                {(dashboard?.trafficSources || []).map((src) => (
                  <div
                    key={src.channel}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-900">{src.label}</span>
                      <div className="flex items-center gap-3 font-mono">
                        <span className="text-blue-700 font-extrabold">
                          {src.uniqueVisitors} unique
                        </span>
                        <span className="text-slate-500">({src.totalVisits} visits)</span>
                        <span className="text-[11px] font-bold bg-white border border-slate-200 px-2 py-0.5 rounded text-slate-700">
                          {src.percentage}%
                        </span>
                      </div>
                    </div>
                    <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-600 rounded-full transition-all"
                        style={{ width: `${Math.max(src.totalVisits > 0 ? 4 : 0, src.percentage)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* RIGHT: Search Terms Analytics (Unique Searchers vs Total Searches) */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs flex flex-col justify-between">
              <div className="space-y-4">
                <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900">
                      Top Search Terms & Keywords
                    </h2>
                    <p className="text-xs text-slate-500">
                      Keywords searched on Homepage & Jobs page (deduplicated per user/day)
                    </p>
                  </div>
                  <Search className="w-5 h-5 text-blue-600 shrink-0" />
                </div>

                {dashboard?.searchTerms && dashboard.searchTerms.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-500 border-b border-slate-200">
                        <tr>
                          <th className="py-2.5 px-3">Search Keyword / Filter</th>
                          <th className="py-2.5 px-3 text-right">Unique Users</th>
                          <th className="py-2.5 px-3 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {dashboard.searchTerms.map((item) => (
                          <tr key={item.term} className="hover:bg-slate-50">
                            <td className="py-2.5 px-3 font-semibold text-slate-900">
                              <span className="font-mono bg-slate-100 px-2 py-0.5 rounded text-slate-800">
                                {item.term}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-blue-700">
                              {item.uniqueSearchers}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-slate-500">
                              {item.totalSearches}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="py-12 text-center space-y-2 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                    <Search className="w-7 h-7 text-slate-400 mx-auto" />
                    <div className="text-xs font-bold text-slate-700">
                      No Search Terms Recorded in This Period Yet
                    </div>
                    <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                      Whenever job seekers search for keywords, districts, or categories on Jobsmart.lk, their deduplicated terms appear here automatically.
                    </p>
                  </div>
                )}
              </div>

              <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200/80 text-[11px] text-blue-900 flex items-start gap-2">
                <Sparkles className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                <span>
                  <strong>Deduplication Rule:</strong> If the same user searches the same keyword multiple times on the same day, it counts as <strong>1 Unique Searcher</strong>.
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================
          SUB-TAB 2: PER-JOB UNIQUE VIEWS, CTR % & SHARING CONTROLS
         ================================================================= */}
      {activeSubTab === 'jobs' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs space-y-4">
          <div className="p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded">
                <Lock className="w-3 h-3" />
                <span>Admin-Only Job Views & Granular Sharing Controls</span>
              </div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                Per-Job Unique Views, Apply Clicks, CTR % & Visibility Switches
              </h2>
              <p className="text-xs text-slate-500">
                Job view counts are <strong>never shown to the general public</strong>. Use the switches on each row to optionally reveal a job's live analytics to its <strong>Job Submitter (/track)</strong> or <strong>Preferred Referrer (/referrer)</strong>.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={jobSearch}
                  onChange={(e) => setJobSearch(e.target.value)}
                  placeholder="Search job title, employer, referrer..."
                  className="w-full text-xs pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600"
                />
              </div>

              <select
                value={jobStatusFilter}
                onChange={(e) => setJobStatusFilter(e.target.value as any)}
                className="text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus:outline-none"
              >
                <option value="all">All Vacancies ({dashboard?.jobPerformance.length || 0})</option>
                <option value="published">Published Only</option>
                <option value="shared">Currently Shared with Submitter/Referrer</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Vacancy & Employer</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Unique Views</th>
                  <th className="py-3 px-3 text-right">Apply Clicks</th>
                  <th className="py-3 px-3 text-right">CTR %</th>
                  <th className="py-3 px-3 text-right">QR / Ref</th>
                  <th className="py-3 px-4 text-center">
                    Share with Submitter (/track)
                  </th>
                  <th className="py-3 px-4 text-center">
                    Share with Referrer (/referrer)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredJobs.length > 0 ? (
                  filteredJobs.map((job) => {
                    const busySubmitter = togglingKey === `${job.id}_submitter`;
                    const busyReferrer = togglingKey === `${job.id}_referrer`;

                    return (
                      <tr key={job.id} className="hover:bg-slate-50/80">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900 flex items-center gap-1.5">
                            <span>{job.title}</span>
                            {onNavigatePublic && job.status === 'published' && (
                              <button
                                type="button"
                                onClick={() => onNavigatePublic(`/jobs/${job.slug}`)}
                                className="text-blue-600 hover:text-blue-800 cursor-pointer"
                                title="Open public vacancy"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {job.company_name} · {job.location_name}
                            {job.referrer_name && (
                              <span className="ml-1.5 text-emerald-700 font-semibold">
                                • Ref: {job.referrer_name}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-3">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                              job.status === 'published'
                                ? 'bg-emerald-100 text-emerald-800'
                                : job.status === 'expired' || job.status === 'archived'
                                ? 'bg-slate-200 text-slate-700'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {job.status.replace(/_/g, ' ')}
                          </span>
                        </td>

                        <td className="py-3.5 px-3 text-right font-mono">
                          <div className="font-extrabold text-slate-900 text-sm">
                            {job.unique_views.toLocaleString()}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {job.total_views} total
                          </div>
                        </td>

                        <td className="py-3.5 px-3 text-right font-mono">
                          <div className="font-extrabold text-blue-700 text-sm">
                            {job.unique_apply_clicks.toLocaleString()}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {job.total_apply_clicks} total
                          </div>
                        </td>

                        <td className="py-3.5 px-3 text-right font-mono">
                          <span
                            className={`inline-block font-extrabold px-2 py-0.5 rounded text-xs ${
                              job.ctr_percent >= 10
                                ? 'bg-emerald-100 text-emerald-800'
                                : job.ctr_percent > 0
                                ? 'bg-blue-50 text-blue-700'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {job.ctr_percent}%
                          </span>
                        </td>

                        <td className="py-3.5 px-3 text-right font-mono text-[11px] text-slate-600">
                          <div>QR: {job.qr_scans}</div>
                          <div>Ref: {job.referral_visits}</div>
                        </td>

                        {/* Toggle 1: Share with Job Submitter (/track) */}
                        <td className="py-3.5 px-4 text-center">
                          <button
                            type="button"
                            disabled={busySubmitter}
                            onClick={() =>
                              handleToggleShare(
                                job.id,
                                'submitter',
                                !job.share_analytics_with_submitter
                              )
                            }
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                              job.share_analytics_with_submitter
                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                                : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                            }`}
                          >
                            <Share2 className="w-3 h-3" />
                            <span>
                              {busySubmitter
                                ? 'Saving...'
                                : job.share_analytics_with_submitter
                                ? 'ON (Visible)'
                                : 'OFF (Admin Only)'}
                            </span>
                          </button>
                        </td>

                        {/* Toggle 2: Share with Preferred Referrer (/referrer) */}
                        <td className="py-3.5 px-4 text-center">
                          <button
                            type="button"
                            disabled={busyReferrer}
                            onClick={() =>
                              handleToggleShare(
                                job.id,
                                'referrer',
                                !job.share_analytics_with_referrer
                              )
                            }
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                              job.share_analytics_with_referrer
                                ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                                : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                            }`}
                          >
                            <Share2 className="w-3 h-3" />
                            <span>
                              {busyReferrer
                                ? 'Saving...'
                                : job.share_analytics_with_referrer
                                ? 'ON (Visible)'
                                : 'OFF (Admin Only)'}
                            </span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400">
                      No matching job vacancies found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =================================================================
          SUB-TAB 3: ADMIN-ONLY TRACKABLE QR CODE GENERATOR & SCAN TRACKER
         ================================================================= */}
      {activeSubTab === 'qrcodes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left 7 Columns: Create QR Form + Active QR Campaigns Table */}
          <div className="lg:col-span-7 space-y-6">
            <form
              onSubmit={handleCreateQrCampaign}
              className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs"
            >
              <div className="border-b border-slate-100 pb-3">
                <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-purple-800 bg-purple-100 px-2.5 py-0.5 rounded mb-1">
                  <QrCode className="w-3 h-3" />
                  <span>Admin-Only QR Code Generator</span>
                </div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Generate a Trackable QR Code for Posters, Flyers & Social Media
                </h2>
                <p className="text-xs text-slate-500">
                  Every scan is automatically tracked in Firebase with strict unique visitor deduplication.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    QR Campaign Label / Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={qrTitle}
                    onChange={(e) => setQrTitle(e.target.value)}
                    placeholder="e.g. Newspaper Print Ad QR, Job Poster QR - Senior Accountant"
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    QR Destination Type *
                  </label>
                  <select
                    value={qrTargetType}
                    onChange={(e) => setQrTargetType(e.target.value as any)}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600"
                  >
                    <option value="homepage">Jobsmart.lk Homepage (/?qr=CODE)</option>
                    <option value="job">Specific Job Vacancy (/jobs/:slug?qr=CODE)</option>
                    <option value="custom">Custom Page / Path (e.g. /advertise)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Custom QR Code ID (Optional)
                  </label>
                  <input
                    type="text"
                    value={qrCustomCode}
                    onChange={(e) => setQrCustomCode(e.target.value)}
                    placeholder="Auto-generated if left blank"
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono focus:outline-none focus:border-blue-600"
                  />
                </div>

                {qrTargetType === 'job' && (
                  <div className="sm:col-span-2">
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      Select Published Job Vacancy *
                    </label>
                    <select
                      required
                      value={qrSelectedJobId}
                      onChange={(e) => setQrSelectedJobId(e.target.value)}
                      className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600"
                    >
                      <option value="">-- Choose a job vacancy --</option>
                      {publishedJobsList.map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.title} — {j.company_name} ({j.location_name})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {qrTargetType === 'custom' && (
                  <div className="sm:col-span-2">
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      Custom Destination Path *
                    </label>
                    <input
                      type="text"
                      required
                      value={qrCustomPath}
                      onChange={(e) => setQrCustomPath(e.target.value)}
                      placeholder="/jobs?location=colombo or /advertise"
                      className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono focus:outline-none focus:border-blue-600"
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={creatingQr}
                  className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-xs transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{creatingQr ? 'Generating QR...' : 'Generate Trackable QR Code'}</span>
                </button>
              </div>
            </form>

            {/* Existing QR Campaigns Table */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900">
                  Generated QR Code Campaigns ({dashboard?.qrCampaigns.length || 0})
                </h3>
                <span className="text-[11px] text-slate-500">
                  Click any row to preview & download QR
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Campaign & Target</th>
                      <th className="py-3 px-3">QR Code</th>
                      <th className="py-3 px-3 text-right">Unique Scans</th>
                      <th className="py-3 px-3 text-right">Total Scans</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dashboard?.qrCampaigns && dashboard.qrCampaigns.length > 0 ? (
                      dashboard.qrCampaigns.map((qr) => {
                        const isSelected = selectedQr?.id === qr.id;
                        return (
                          <tr
                            key={qr.id}
                            onClick={() => setSelectedQr(qr)}
                            className={`cursor-pointer transition-colors ${
                              isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="py-3 px-4">
                              <div className="font-bold text-slate-900">{qr.title}</div>
                              <div className="text-[11px] font-mono text-slate-500 truncate max-w-xs">
                                {qr.target_path}
                              </div>
                            </td>
                            <td className="py-3 px-3 font-mono font-bold text-purple-700">
                              ?qr={qr.code}
                            </td>
                            <td className="py-3 px-3 text-right font-mono font-extrabold text-emerald-700 text-sm">
                              {qr.unique_scans || 0}
                            </td>
                            <td className="py-3 px-3 text-right font-mono text-slate-600">
                              {qr.total_scans || 0}
                            </td>
                            <td
                              className="py-3 px-4 text-right"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleCopyUrl(qr.id, qr.target_path)}
                                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                                  title="Copy Trackable URL"
                                >
                                  {copiedId === qr.id ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteQr(qr)}
                                  className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer"
                                  title="Delete QR Campaign"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-slate-400">
                          No QR campaigns generated yet. Create your first trackable QR code above.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Right 5 Columns: High-Res QR Code Preview & Download Card */}
          <div className="lg:col-span-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-xs sticky top-6">
              {selectedQr ? (
                <>
                  <div className="text-center space-y-1">
                    <span className="inline-block text-[10px] font-bold font-mono uppercase bg-purple-100 text-purple-800 px-2.5 py-0.5 rounded">
                      QR CODE: {selectedQr.code}
                    </span>
                    <h3 className="text-base font-extrabold text-slate-900">
                      {selectedQr.title}
                    </h3>
                    <p className="text-[11px] font-mono text-slate-500 break-all">
                      {getFullTrackableUrl(selectedQr.target_path)}
                    </p>
                  </div>

                  <div className="flex justify-center">
                    {qrDataUrl ? (
                      <div className="p-4 bg-white rounded-2xl border-2 border-slate-900 shadow-md">
                        <img
                          src={qrDataUrl}
                          alt={selectedQr.title}
                          className="w-56 h-56 object-contain"
                        />
                        <div className="text-center mt-2 pt-2 border-t border-slate-100">
                          <div className="text-[11px] font-extrabold text-slate-900 tracking-tight">
                            SCAN FOR JOB DETAILS • JOBSMART.LK
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="w-56 h-56 bg-slate-100 animate-pulse rounded-2xl" />
                    )}
                  </div>

                  {/* Live Scan Counters */}
                  <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 text-center">
                    <div>
                      <div className="text-[10px] font-bold uppercase text-slate-500">
                        Unique Visitor Scans
                      </div>
                      <div className="text-xl font-extrabold text-emerald-700 font-mono">
                        {selectedQr.unique_scans || 0}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase text-slate-500">
                        Total QR Scans
                      </div>
                      <div className="text-xl font-extrabold text-slate-900 font-mono">
                        {selectedQr.total_scans || 0}
                      </div>
                    </div>
                  </div>

                  {/* Download & Copy Buttons */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={handleDownloadPng}
                      className="inline-flex items-center justify-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs py-2.5 px-3 rounded-xl cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download HD PNG</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadSvg}
                      className="inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs py-2.5 px-3 rounded-xl cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Vector SVG</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyUrl(selectedQr.id, selectedQr.target_path)}
                      className="col-span-2 inline-flex items-center justify-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs py-2.5 px-3 rounded-xl cursor-pointer"
                    >
                      {copiedId === selectedQr.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Trackable QR Link Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Trackable QR Destination URL</span>
                        </>
                      )}
                    </button>
                  </div>
                </>
              ) : (
                <div className="py-16 text-center space-y-3">
                  <QrCode className="w-12 h-12 text-slate-300 mx-auto" />
                  <div className="text-sm font-bold text-slate-700">
                    Select or Generate a QR Code
                  </div>
                  <p className="text-xs text-slate-500 max-w-xs mx-auto">
                    Generate a QR code on the left for the Homepage, any published job vacancy, or a custom campaign path to preview and download high-resolution PNG/SVG files.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
