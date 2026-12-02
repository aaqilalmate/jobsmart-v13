import React, { useState, useEffect, useRef } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Eye,
  CheckCircle2,
  FileText,
  Clock,
  X,
  Save,
  Send,
  Image as ImageIcon,
  RefreshCw,
  Database,
  Code2,
  Type,
  Bold,
  Italic,
  List,
  ListOrdered,
  Quote,
  Link2,
  Table as TableIcon,
  HelpCircle,
  AlertCircle,
} from 'lucide-react';
import { BlogPost } from '../../types';
import { apiClient } from '../../lib/api';
import { NaturalImageUploader } from '../../components/Image16x9Uploader';
import {
  isLikelyHtmlContent,
  plainTextToHtml,
  sanitizeBlogHtml,
} from '../../lib/sanitizeHtml';

interface AdminBlogProps {
  onNavigatePublic?: (path: string) => void;
}

type EditorMode = 'visual' | 'html' | 'preview';

export const AdminBlog: React.FC<AdminBlogProps> = ({ onNavigatePublic }) => {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [allPostsSnapshot, setAllPostsSnapshot] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [syncingDrafts, setSyncingDrafts] = useState(false);
  const [syncBannerMsg, setSyncBannerMsg] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<BlogPost | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const [editorMode, setEditorMode] = useState<EditorMode>('visual');
  const [showHtmlGuide, setShowHtmlGuide] = useState(false);
  const [inlinePromptType, setInlinePromptType] = useState<'link' | 'image' | null>(null);
  const [inlinePromptUrl, setInlinePromptUrl] = useState('');
  const [inlinePromptAlt, setInlinePromptAlt] = useState('');

  const visualEditorRef = useRef<HTMLDivElement | null>(null);

  const [formData, setFormData] = useState({
    title: '',
    slug: '',
    category: 'Career Advice',
    excerpt: '',
    content: '',
    cover_image_url: null as string | null,
    author_name: 'JobSmart.lk Editorial Team',
    author_role: 'Career & Recruitment Insights',
    read_time_minutes: 4,
    status: 'published' as 'draft' | 'published',
  });

  const fetchPosts = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [filteredList, fullList] = await Promise.all([
        apiClient.getAdminBlogPosts({
          q: searchQuery,
          status: statusFilter,
        }),
        apiClient.getAdminBlogPosts({ status: 'all' }),
      ]);
      setPosts(filteredList);
      setAllPostsSnapshot(fullList);
    } catch (err: any) {
      setLoadError(err?.message || 'Failed to load blog posts from Firestore.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPosts();
  }, [searchQuery, statusFilter]);

  // Synchronize contentEditable DOM whenever opening modal or switching into visual mode
  useEffect(() => {
    if (!isModalOpen || editorMode !== 'visual' || !visualEditorRef.current) return;
    const htmlReady = formData.content
      ? isLikelyHtmlContent(formData.content)
        ? sanitizeBlogHtml(formData.content)
        : plainTextToHtml(formData.content)
      : '<p></p>';
    if (visualEditorRef.current.innerHTML !== htmlReady) {
      visualEditorRef.current.innerHTML = htmlReady;
    }
  }, [isModalOpen, editorMode, editingPost]);

  const handleSyncDraftsFromFirebase = async () => {
    setSyncingDrafts(true);
    setSyncBannerMsg(null);
    try {
      const res = await apiClient.syncDraftBlogsFromFirebaseJobs(true);
      await fetchPosts();
      setStatusFilter('draft');
      setSyncBannerMsg(
        `Top 10 Interview & FAQ Blog Drafts synced with ${res.totalLiveJobsUsed} live Firebase job(s) (${res.seededCount} newly created, ${res.updatedCount} draft(s) refreshed). Review and edit any draft below before clicking Publish.`
      );
    } catch (err: any) {
      setSyncBannerMsg(err?.message || 'Could not sync draft blogs from Firebase.');
    } finally {
      setSyncingDrafts(false);
    }
  };

  const publishedCount = allPostsSnapshot.filter((p) => p.status === 'published').length;
  const draftCount = allPostsSnapshot.filter((p) => p.status === 'draft').length;

  const openCreateModal = () => {
    setEditingPost(null);
    setErrorMsg(null);
    setEditorMode('visual');
    setShowHtmlGuide(false);
    setInlinePromptType(null);
    setFormData({
      title: '',
      slug: '',
      category: 'Career Advice',
      excerpt: '',
      content: '',
      cover_image_url: null,
      author_name: 'JobSmart.lk Editorial Team',
      author_role: 'Career & Recruitment Insights',
      read_time_minutes: 4,
      status: 'published',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (post: BlogPost) => {
    setEditingPost(post);
    setErrorMsg(null);
    setEditorMode(isLikelyHtmlContent(post.content) ? 'visual' : 'visual');
    setShowHtmlGuide(false);
    setInlinePromptType(null);
    setFormData({
      title: post.title,
      slug: post.slug,
      category: post.category || 'Career Advice',
      excerpt: post.excerpt || '',
      content: post.content || '',
      cover_image_url: post.cover_image_url || null,
      author_name: post.author_name || 'JobSmart.lk Editorial Team',
      author_role: post.author_role || 'Career & Recruitment Insights',
      read_time_minutes: post.read_time_minutes || 4,
      status: post.status,
    });
    setIsModalOpen(true);
  };

  const switchEditorMode = (nextMode: EditorMode) => {
    if (editorMode === 'visual' && visualEditorRef.current) {
      const currentHtml = sanitizeBlogHtml(visualEditorRef.current.innerHTML);
      setFormData((prev) => ({ ...prev, content: currentHtml }));
    }
    setEditorMode(nextMode);
  };

  const execVisualCommand = (command: string, value?: string) => {
    if (!visualEditorRef.current) return;
    visualEditorRef.current.focus();
    document.execCommand(command, false, value);
    const updated = sanitizeBlogHtml(visualEditorRef.current.innerHTML);
    setFormData((prev) => ({ ...prev, content: updated }));
  };

  const insertTableHtml = () => {
    const sampleTable =
      '<table><thead><tr><th>Topic</th><th>Sri Lanka Standard</th><th>Notes</th></tr></thead><tbody><tr><td>CV Length</td><td>1-2 Pages</td><td>Highlight key achievements</td></tr><tr><td>Follow-up</td><td>3-5 Days</td><td>Polite email or call</td></tr></tbody></table><p></p>';
    if (editorMode === 'visual' && visualEditorRef.current) {
      execVisualCommand('insertHTML', sampleTable);
    } else {
      setFormData((prev) => ({
        ...prev,
        content: `${prev.content}\n${sampleTable}`,
      }));
    }
  };

  const applyInlinePrompt = () => {
    const url = inlinePromptUrl.trim();
    if (!url || !/^https?:\/\//i.test(url)) {
      setErrorMsg('Please enter a valid http:// or https:// URL.');
      return;
    }
    setErrorMsg(null);
    if (inlinePromptType === 'link') {
      const label = inlinePromptAlt.trim() || url;
      const anchor = `<a href="${url.replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer">${label.replace(/</g, '&lt;')}</a>`;
      if (editorMode === 'visual' && visualEditorRef.current) {
        execVisualCommand('insertHTML', anchor);
      } else {
        setFormData((prev) => ({ ...prev, content: `${prev.content}\n${anchor}` }));
      }
    } else if (inlinePromptType === 'image') {
      const alt = (inlinePromptAlt.trim() || 'Article image').replace(/"/g, '&quot;');
      const imgTag = `<p><img src="${url.replace(/"/g, '&quot;')}" alt="${alt}" /></p>`;
      if (editorMode === 'visual' && visualEditorRef.current) {
        execVisualCommand('insertHTML', imgTag);
      } else {
        setFormData((prev) => ({ ...prev, content: `${prev.content}\n${imgTag}` }));
      }
    }
    setInlinePromptType(null);
    setInlinePromptUrl('');
    setInlinePromptAlt('');
  };

  const handleSave = async (targetStatus: 'draft' | 'published') => {
    setErrorMsg(null);
    setSaving(true);
    try {
      const latestContent =
        editorMode === 'visual' && visualEditorRef.current
          ? sanitizeBlogHtml(visualEditorRef.current.innerHTML)
          : formData.content;

      const res = await apiClient.saveAdminBlogPost(editingPost?.id || null, {
        ...formData,
        content: latestContent,
        status: targetStatus,
      });
      if (!res.success) {
        setErrorMsg(res.error || 'Failed to save blog post.');
      } else {
        setIsModalOpen(false);
        fetchPosts();
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error saving blog post.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickToggleStatus = async (post: BlogPost) => {
    const nextStatus = post.status === 'published' ? 'draft' : 'published';
    await apiClient.saveAdminBlogPost(post.id, {
      ...post,
      status: nextStatus,
    });
    fetchPosts();
  };

  const handleDelete = async (id: string) => {
    await apiClient.deleteAdminBlogPost(id);
    setDeleteConfirmId(null);
    fetchPosts();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            Blog &amp; Career Articles Manager
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Dual Visual + HTML editor with automatic sanitization. Supports headings, lists, links, images, and structured comparison tables.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={syncingDrafts}
            onClick={handleSyncDraftsFromFirebase}
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold shadow-xs inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            title="Sync & refresh the Top 10 Interview and FAQ draft blog posts using live jobs from Firebase"
          >
            <RefreshCw className={`w-4 h-4 ${syncingDrafts ? 'animate-spin' : ''}`} />
            <span>
              {syncingDrafts
                ? 'Syncing from Firebase Jobs...'
                : 'Sync 10 Drafts from Firebase Jobs'}
            </span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-xs inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" /> New Blog Post
          </button>
        </div>
      </div>

      {syncBannerMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{syncBannerMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setSyncBannerMsg(null)}
            className="text-emerald-700 hover:text-emerald-950 font-bold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search posts by title, category, or author..."
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div className="flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap ${
              statusFilter === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All Posts ({allPostsSnapshot.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('published')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap ${
              statusFilter === 'published'
                ? 'bg-emerald-700 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Published ({publishedCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('draft')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap ${
              statusFilter === 'draft'
                ? 'bg-amber-600 text-white'
                : 'bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100'
            }`}
          >
            Drafts Ready to Edit ({draftCount})
          </button>
        </div>
      </div>

      {/* Posts Table / List */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        {loadError ? (
          <div className="p-10 text-center space-y-3">
            <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
            <p className="text-sm font-bold text-slate-800">{loadError}</p>
            <button
              type="button"
              onClick={fetchPosts}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Retry
            </button>
          </div>
        ) : loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading blog posts...</div>
        ) : posts.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <FileText className="w-10 h-10 text-slate-400 mx-auto" />
            <p className="text-base font-bold text-slate-800">No blog posts found</p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Click “New Blog Post” above to write and publish your first career article on /blog.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4">Cover Image</th>
                  <th className="py-3.5 px-4">Article Title &amp; Slug</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Views</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {posts.map((post) => (
                  <tr key={post.id} className="hover:bg-slate-50/80">
                    <td className="py-3.5 px-4 w-28">
                      {post.cover_image_url ? (
                        <div className="w-24 h-14 rounded-lg overflow-hidden bg-slate-50 border border-slate-200 flex items-center justify-center">
                          <img
                            src={post.cover_image_url}
                            alt={post.title}
                            className="max-w-full max-h-full object-contain"
                          />
                        </div>
                      ) : (
                        <div className="w-24 h-14 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400">
                          <ImageIcon className="w-4 h-4" />
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-slate-900 line-clamp-1">{post.title}</p>
                      <p className="text-xs text-slate-500 font-mono">/blog/{post.slug}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 text-xs font-bold">
                        {post.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => handleQuickToggleStatus(post)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold cursor-pointer ${
                          post.status === 'published'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                        title="Click to toggle Published / Draft"
                      >
                        {post.status === 'published' ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Published
                          </>
                        ) : (
                          <>
                            <Clock className="w-3.5 h-3.5 text-amber-600" /> Draft
                          </>
                        )}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-bold text-slate-600">
                      {post.views_count || 0}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {post.status === 'published' && (
                          <a
                            href={`/blog/${post.slug}`}
                            onClick={(e) => {
                              if (onNavigatePublic) {
                                e.preventDefault();
                                onNavigatePublic(`/blog/${post.slug}`);
                              }
                            }}
                            className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                            title="View Public Post"
                          >
                            <Eye className="w-4 h-4" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditModal(post)}
                          className="p-2 rounded-lg text-slate-600 hover:text-blue-600 hover:bg-blue-50 cursor-pointer"
                          title="Edit Post"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        {deleteConfirmId === post.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDelete(post.id)}
                              className="px-2.5 py-1 rounded bg-rose-600 text-white text-xs font-bold cursor-pointer"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmId(null)}
                              className="px-2 py-1 rounded bg-slate-100 text-slate-600 text-xs font-bold cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(post.id)}
                            className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Delete Post"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Blog Post Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900">
                {editingPost ? 'Edit Blog Post' : 'Create New Blog Post'}
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 flex-1">
              {errorMsg && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Blog Post Title *
                  </label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="e.g., Top 10 Interview Tips for Sri Lankan Banking & IT Jobs"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Category
                  </label>
                  <input
                    type="text"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    placeholder="Career Advice"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Custom URL Slug (Optional)
                  </label>
                  <input
                    type="text"
                    value={formData.slug}
                    onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                    placeholder="auto-generated-from-title"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Author Name
                  </label>
                  <input
                    type="text"
                    value={formData.author_name}
                    onChange={(e) => setFormData({ ...formData, author_name: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Read Time (Minutes)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={formData.read_time_minutes}
                    onChange={(e) =>
                      setFormData({ ...formData, read_time_minutes: Number(e.target.value) || 3 })
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* Cover Image Uploader (Natural Aspect Ratio, No Cropping) */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <NaturalImageUploader
                  label="Optional Blog Cover Image"
                  helperText="Upload any landscape, square, or portrait cover image (PNG, JPG, WebP). Preserves natural aspect ratio without cropping."
                  value={formData.cover_image_url}
                  onChange={(dataUrl) => setFormData({ ...formData, cover_image_url: dataUrl })}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Short Summary / SEO Meta Description (Optional)
                </label>
                <textarea
                  rows={2}
                  value={formData.excerpt}
                  onChange={(e) => setFormData({ ...formData, excerpt: e.target.value })}
                  placeholder="Brief 1–2 sentence plain-text summary shown on blog cards and search engine snippets..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Dual Mode Content Editor */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-bold text-slate-700">
                    Article Body Content * (Visual Rich Editor + Sanitized HTML)
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => switchEditorMode('visual')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                        editorMode === 'visual'
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      <Type className="w-3.5 h-3.5" /> Visual Editor
                    </button>
                    <button
                      type="button"
                      onClick={() => switchEditorMode('html')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                        editorMode === 'html'
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      <Code2 className="w-3.5 h-3.5" /> HTML Source
                    </button>
                    <button
                      type="button"
                      onClick={() => switchEditorMode('preview')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                        editorMode === 'preview'
                          ? 'bg-emerald-700 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" /> Live Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowHtmlGuide((prev) => !prev)}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-blue-50 text-blue-700 hover:bg-blue-100 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <HelpCircle className="w-3.5 h-3.5" /> Guide
                    </button>
                  </div>
                </div>

                {showHtmlGuide && (
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1.5">
                    <p className="font-bold text-slate-900">Allowed Safe HTML Elements:</p>
                    <p>
                      <code>&lt;h2&gt;</code>, <code>&lt;h3&gt;</code>, <code>&lt;p&gt;</code>,{' '}
                      <code>&lt;strong&gt;</code>, <code>&lt;em&gt;</code>, <code>&lt;ul&gt;/&lt;ol&gt;/&lt;li&gt;</code>,{' '}
                      <code>&lt;blockquote&gt;</code>, <code>&lt;a href=&quot;https://...&quot;&gt;</code>,{' '}
                      <code>&lt;img src=&quot;https://...&quot; alt=&quot;...&quot; /&gt;</code>, and{' '}
                      <code>&lt;table&gt;/&lt;thead&gt;/&lt;tbody&gt;/&lt;tr&gt;/&lt;th&gt;/&lt;td&gt;</code>.
                    </p>
                    <p className="text-slate-500">
                      Unsafe tags such as <code>&lt;script&gt;</code>, <code>&lt;iframe&gt;</code>, inline event handlers, and <code>javascript:</code> URLs are automatically stripped by DOMPurify on save and render.
                    </p>
                  </div>
                )}

                {/* Formatting Toolbar */}
                {editorMode !== 'preview' && (
                  <div className="flex flex-wrap items-center gap-1 p-2 rounded-xl bg-slate-50 border border-slate-200">
                    <button
                      type="button"
                      onClick={() => execVisualCommand('bold')}
                      className="p-1.5 rounded-lg hover:bg-white text-slate-700 border border-transparent hover:border-slate-200 cursor-pointer"
                      title="Bold"
                    >
                      <Bold className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => execVisualCommand('italic')}
                      className="p-1.5 rounded-lg hover:bg-white text-slate-700 border border-transparent hover:border-slate-200 cursor-pointer"
                      title="Italic"
                    >
                      <Italic className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => execVisualCommand('formatBlock', 'H2')}
                      className="px-2 py-1 rounded-lg hover:bg-white text-xs font-extrabold text-slate-700 border border-transparent hover:border-slate-200 cursor-pointer"
                    >
                      H2
                    </button>
                    <button
                      type="button"
                      onClick={() => execVisualCommand('formatBlock', 'H3')}
                      className="px-2 py-1 rounded-lg hover:bg-white text-xs font-extrabold text-slate-700 border border-transparent hover:border-slate-200 cursor-pointer"
                    >
                      H3
                    </button>
                    <button
                      type="button"
                      onClick={() => execVisualCommand('insertUnorderedList')}
                      className="p-1.5 rounded-lg hover:bg-white text-slate-700 border border-transparent hover:border-slate-200 cursor-pointer"
                      title="Bulleted List"
                    >
                      <List className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => execVisualCommand('insertOrderedList')}
                      className="p-1.5 rounded-lg hover:bg-white text-slate-700 border border-transparent hover:border-slate-200 cursor-pointer"
                      title="Numbered List"
                    >
                      <ListOrdered className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => execVisualCommand('formatBlock', 'BLOCKQUOTE')}
                      className="p-1.5 rounded-lg hover:bg-white text-slate-700 border border-transparent hover:border-slate-200 cursor-pointer"
                      title="Quote"
                    >
                      <Quote className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setInlinePromptType('link');
                        setInlinePromptUrl('https://');
                        setInlinePromptAlt('');
                      }}
                      className="px-2 py-1 rounded-lg hover:bg-white text-xs font-bold text-slate-700 border border-transparent hover:border-slate-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Link2 className="w-3.5 h-3.5" /> Link
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setInlinePromptType('image');
                        setInlinePromptUrl('https://');
                        setInlinePromptAlt('');
                      }}
                      className="px-2 py-1 rounded-lg hover:bg-white text-xs font-bold text-slate-700 border border-transparent hover:border-slate-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ImageIcon className="w-3.5 h-3.5" /> Image
                    </button>
                    <button
                      type="button"
                      onClick={insertTableHtml}
                      className="px-2 py-1 rounded-lg hover:bg-white text-xs font-bold text-slate-700 border border-transparent hover:border-slate-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <TableIcon className="w-3.5 h-3.5" /> Insert Table
                    </button>
                  </div>
                )}

                {inlinePromptType && (
                  <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                    <input
                      type="url"
                      value={inlinePromptUrl}
                      onChange={(e) => setInlinePromptUrl(e.target.value)}
                      placeholder="https://example.com/..."
                      className="flex-1 px-3 py-1.5 rounded-lg border border-blue-200 bg-white text-xs"
                    />
                    <input
                      type="text"
                      value={inlinePromptAlt}
                      onChange={(e) => setInlinePromptAlt(e.target.value)}
                      placeholder={inlinePromptType === 'link' ? 'Link text' : 'Image alt text'}
                      className="flex-1 px-3 py-1.5 rounded-lg border border-blue-200 bg-white text-xs"
                    />
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={applyInlinePrompt}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold cursor-pointer"
                      >
                        Insert
                      </button>
                      <button
                        type="button"
                        onClick={() => setInlinePromptType(null)}
                        className="px-2.5 py-1.5 rounded-lg bg-white text-slate-600 border border-slate-200 text-xs font-bold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {editorMode === 'visual' ? (
                  <div
                    ref={visualEditorRef}
                    contentEditable
                    suppressContentEditableWarning
                    onInput={(e) => {
                      const html = (e.currentTarget as HTMLDivElement).innerHTML;
                      setFormData((prev) => ({ ...prev, content: html }));
                    }}
                    className="min-h-[280px] max-h-[420px] overflow-y-auto px-4 py-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500 [&_h2]:text-xl [&_h2]:font-extrabold [&_h2]:mt-4 [&_h2]:mb-2 [&_h3]:text-base [&_h3]:font-bold [&_h3]:mt-3 [&_h3]:mb-1.5 [&_p]:mb-2.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_blockquote]:border-l-4 [&_blockquote]:border-blue-500 [&_blockquote]:pl-3 [&_blockquote]:italic [&_a]:text-blue-600 [&_a]:underline [&_table]:w-full [&_table]:border-collapse [&_table]:my-3 [&_th]:bg-slate-100 [&_th]:border [&_th]:border-slate-300 [&_th]:p-2 [&_td]:border [&_td]:border-slate-200 [&_td]:p-2"
                  />
                ) : editorMode === 'html' ? (
                  <textarea
                    rows={12}
                    value={formData.content}
                    onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                    placeholder="<h2>Section Heading</h2><p>Write clean HTML or paste structured articles here...</p>"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-950 text-emerald-300 font-mono text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                ) : (
                  <div
                    className="min-h-[280px] max-h-[420px] overflow-y-auto px-5 py-4 rounded-xl border border-slate-200 bg-slate-50/70 text-sm text-slate-800 leading-relaxed [&_h2]:text-xl [&_h2]:font-extrabold [&_h2]:mt-4 [&_h2]:mb-2 [&_h3]:text-base [&_h3]:font-bold [&_h3]:mt-3 [&_h3]:mb-1.5 [&_p]:mb-2.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_blockquote]:border-l-4 [&_blockquote]:border-blue-500 [&_blockquote]:pl-3 [&_blockquote]:italic [&_a]:text-blue-600 [&_a]:underline [&_table]:w-full [&_table]:border-collapse [&_table]:my-3 [&_th]:bg-slate-100 [&_th]:border [&_th]:border-slate-300 [&_th]:p-2 [&_td]:border [&_td]:border-slate-200 [&_td]:p-2 [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-xl"
                    dangerouslySetInnerHTML={{
                      __html: sanitizeBlogHtml(
                        isLikelyHtmlContent(formData.content)
                          ? formData.content
                          : plainTextToHtml(formData.content)
                      ),
                    }}
                  />
                )}
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSave('draft')}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" /> Save as Draft
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSave('published')}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" /> Publish Now
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
