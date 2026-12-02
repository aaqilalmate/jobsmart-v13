import React, { useState, useEffect } from 'react';
import {
  Save,
  Eye,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Globe,
  Sparkles,
  Link as LinkIcon,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import { CommunitySettings, CommunityCardConfig } from '../../types';
import { apiClient, DEFAULT_COMMUNITY_SETTINGS } from '../../lib/api';
import { CommunityReachSection } from '../../components/CommunityReachSection';

export const AdminCommunitySettings: React.FC = () => {
  const [formData, setFormData] = useState<CommunitySettings>(DEFAULT_COMMUNITY_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showPreview, setShowPreview] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadSettings = async () => {
    setLoading(true);
    try {
      const data = await apiClient.getCommunitySettings();
      if (data) {
        setFormData(data);
      }
    } catch (err) {
      console.error('Failed to load community settings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleCardChange = (
    index: number,
    field: keyof CommunityCardConfig,
    value: string | boolean
  ) => {
    const updatedCards = [...(formData.cards || [])];
    updatedCards[index] = {
      ...updatedCards[index],
      [field]: value,
    };
    setFormData({
      ...formData,
      cards: updatedCards,
    });
  };

  const handleResetDefaults = () => {
    setFormData({
      ...DEFAULT_COMMUNITY_SETTINGS,
      updated_at: new Date().toISOString(),
    });
    setError(null);
    setSuccessMsg('Loaded default 23,000+ community configuration into the editor. Click Save Changes to publish.');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await apiClient.saveCommunitySettings(formData);
      if (!res.success) {
        throw new Error(res.error || 'Failed to save community settings.');
      }
      if (res.settings) {
        setFormData(res.settings);
      }
      setSuccessMsg(
        'Community & Social Media settings have been saved to Firebase Firestore and published to the live website.'
      );
    } catch (err: any) {
      setError(err.message || 'Could not save settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400">
        Loading Community & Social Media Settings from Firestore...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Community & Social Media Settings
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Control the 23,000+ Active Job Seekers section, animated counter, social media channel cards, URLs, and employer CTA.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPreview(!showPreview)}
            className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-semibold text-xs px-3.5 py-2.5 rounded-xl transition-colors cursor-pointer"
          >
            <Eye className="w-4 h-4 text-blue-600" />
            <span>{showPreview ? 'Hide Live Preview' : 'Show Live Preview'}</span>
          </button>

          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 font-semibold text-xs px-3.5 py-2.5 rounded-xl transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restore Default Values</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Live Preview Panel */}
      {showPreview && (
        <div className="bg-slate-200/70 rounded-2xl p-4 sm:p-6 border border-slate-300/80 space-y-3">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-slate-700">
              <Eye className="w-4 h-4 text-blue-600" />
              <span>Interactive Live Preview (Before & After Publishing)</span>
            </div>
            <span
              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-md ${
                formData.enabled
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {formData.enabled ? 'Section Enabled on Public Website' : 'Section Currently Hidden on Public Website'}
            </span>
          </div>

          <div className="bg-slate-50 rounded-xl py-6 border border-slate-200">
            <CommunityReachSection previewSettings={formData} />
          </div>
        </div>
      )}

      {/* Main Editor Form */}
      <form onSubmit={handleSave} className="space-y-6">
        {/* 1. Visibility & Animation Toggles */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">
            1. Section Visibility & Animation Controls
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-4">
              <div>
                <div className="text-xs font-bold text-slate-900">
                  Display Community Reach Section on Public Site
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Toggle the entire Community & Social Media section on or off across the website.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormData({ ...formData, enabled: !formData.enabled })}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                  formData.enabled
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                {formData.enabled ? (
                  <>
                    <ToggleRight className="w-4 h-4" />
                    <span>Enabled</span>
                  </>
                ) : (
                  <>
                    <ToggleLeft className="w-4 h-4" />
                    <span>Disabled</span>
                  </>
                )}
              </button>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-4">
              <div>
                <div className="text-xs font-bold text-slate-900">
                  Animated Number Counter & Card Entrance
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Smoothly count from 0 to {formData.total_count.toLocaleString()}{formData.total_suffix} when visitors scroll to the section.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setFormData({ ...formData, animate_enabled: !formData.animate_enabled })
                }
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                  formData.animate_enabled
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                {formData.animate_enabled ? (
                  <>
                    <ToggleRight className="w-4 h-4" />
                    <span>Animations On</span>
                  </>
                ) : (
                  <>
                    <ToggleLeft className="w-4 h-4" />
                    <span>Static Mode</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* 2. Headline, Description, Marketing Highlight & Animated Total Counter */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">
            2. Main Headline, Supporting Description & Total Audience Counter
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-8">
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Main Section Headline *
              </label>
              <input
                type="text"
                required
                value={formData.headline}
                onChange={(e) => setFormData({ ...formData, headline: e.target.value })}
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-semibold text-slate-900"
                placeholder="Reach 23,000+ Active Job Seekers Across Sri Lanka!"
              />
            </div>

            <div className="md:col-span-2">
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Total Target Number *
              </label>
              <input
                type="number"
                required
                min={0}
                value={formData.total_count}
                onChange={(e) =>
                  setFormData({ ...formData, total_count: parseInt(e.target.value, 10) || 0 })
                }
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-mono font-bold text-slate-900"
              />
            </div>

            <div className="md:col-span-2">
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Number Suffix
              </label>
              <input
                type="text"
                value={formData.total_suffix}
                onChange={(e) => setFormData({ ...formData, total_suffix: e.target.value })}
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-mono font-bold text-slate-900"
                placeholder="+"
              />
            </div>

            <div className="md:col-span-8">
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Supporting Description *
              </label>
              <textarea
                rows={2}
                required
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
              />
            </div>

            <div className="md:col-span-4">
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Counter Subtitle Label *
              </label>
              <input
                type="text"
                required
                value={formData.total_label}
                onChange={(e) => setFormData({ ...formData, total_label: e.target.value })}
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-semibold text-slate-900"
                placeholder="Active Job Seekers"
              />
              <p className="text-[10px] text-slate-400 mt-1">
                Displayed as: {formData.total_count.toLocaleString()}
                {formData.total_suffix} {formData.total_label}
              </p>
            </div>

            <div className="md:col-span-12">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5 mb-1">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>Employer Marketing Package Highlight Line (Optional)</span>
              </label>
              <input
                type="text"
                value={formData.marketing_highlight}
                onChange={(e) =>
                  setFormData({ ...formData, marketing_highlight: e.target.value })
                }
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
                placeholder="Rs. 1,000/= All-Inclusive Package · Free Custom Job Poster Design (Worth Rs. 500) · Instant Multi-Channel Broadcast"
              />
            </div>

            <div className="md:col-span-6">
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Call-to-Action (CTA) Button Text *
              </label>
              <input
                type="text"
                required
                value={formData.cta_text}
                onChange={(e) => setFormData({ ...formData, cta_text: e.target.value })}
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-semibold text-slate-900"
                placeholder="Publish Your First Job Vacancy"
              />
            </div>

            <div className="md:col-span-6">
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                CTA Destination URL or Route *
              </label>
              <input
                type="text"
                required
                value={formData.cta_url}
                onChange={(e) => setFormData({ ...formData, cta_url: e.target.value })}
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-900"
                placeholder="/advertise or /advertise/apply"
              />
            </div>
          </div>
        </div>

        {/* 3. Individual Social Media Cards Configuration */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                3. Social Media Community Cards (WhatsApp & Facebook)
              </h2>
              <p className="text-[11px] text-slate-500">
                Configure each platform card's title, displayed audience count, button text, external URL, and visibility.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {(formData.cards || []).map((card, idx) => (
              <div
                key={card.id || idx}
                className={`rounded-xl border p-4 space-y-3 transition-colors ${
                  card.enabled
                    ? 'bg-slate-50/70 border-slate-200'
                    : 'bg-slate-100/60 border-slate-200 opacity-75'
                }`}
              >
                <div className="flex items-center justify-between pb-2 border-b border-slate-200/80">
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-blue-600" />
                    <span className="text-xs font-bold text-slate-900">
                      Card {idx + 1}: {card.title}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCardChange(idx, 'enabled', !card.enabled)}
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-md cursor-pointer ${
                      card.enabled
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {card.enabled ? 'Enabled' : 'Disabled'}
                  </button>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                    Card Title / Platform Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={card.title}
                    onChange={(e) => handleCardChange(idx, 'title', e.target.value)}
                    className="w-full text-xs p-2 bg-white border border-slate-200 rounded-lg font-semibold"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                    Displayed Audience / Member Count *
                  </label>
                  <input
                    type="text"
                    required
                    value={card.audience_count}
                    onChange={(e) => handleCardChange(idx, 'audience_count', e.target.value)}
                    className="w-full text-xs p-2 bg-white border border-slate-200 rounded-lg font-mono font-bold"
                    placeholder="e.g. 2,000+ Job Seekers"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                    Action Button Label *
                  </label>
                  <input
                    type="text"
                    required
                    value={card.button_text}
                    onChange={(e) => handleCardChange(idx, 'button_text', e.target.value)}
                    className="w-full text-xs p-2 bg-white border border-slate-200 rounded-lg font-semibold"
                    placeholder="e.g. Join Community"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-700 flex items-center gap-1 mb-1">
                    <LinkIcon className="w-3 h-3 text-slate-400" />
                    <span>Destination URL (https://) *</span>
                  </label>
                  <input
                    type="url"
                    required
                    value={card.url}
                    onChange={(e) => handleCardChange(idx, 'url', e.target.value)}
                    className="w-full text-xs p-2 bg-white border border-slate-200 rounded-lg font-mono text-blue-700"
                    placeholder="https://..."
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Save Bar */}
        <div className="flex items-center justify-end gap-3">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-xs sm:text-sm px-6 py-3 rounded-xl shadow-sm transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving to Firestore...' : 'Save & Publish Community Settings'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
