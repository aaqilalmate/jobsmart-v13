import React, { useState, useEffect, useRef } from 'react';
import { Reveal, Stagger, StaggerItem, MaskLines } from '../components/motion';
import { PageHero, Eyebrow, BreathingGlow, PillTabs, ReadingProgress, SweepButton } from '../components/PageKit';
import {
  BookOpen,
  Calendar,
  Clock,
  Search,
  ArrowLeft,
  ArrowRight,
  User,
  Briefcase,
  Sparkles,
  Share2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { BlogPost } from '../types';
import { apiClient } from '../lib/api';
import {
  isLikelyHtmlContent,
  safeJsonLdStringify,
  sanitizeBlogHtml,
} from '../lib/sanitizeHtml';

interface BlogPageProps {
  slug?: string | null;
  onNavigate: (path: string) => void;
}

export const BlogPage: React.FC<BlogPageProps> = ({ slug, onNavigate }) => {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [activePost, setActivePost] = useState<BlogPost | null>(null);
  const [relatedPosts, setRelatedPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [copiedLink, setCopiedLink] = useState(false);
  const articleRef = useRef<HTMLDivElement>(null);

  const loadBlogData = async () => {
    setLoading(true);
    setError(null);

    const upsertMeta = (attrName: 'name' | 'property', attrValue: string, content: string) => {
      let el = document.querySelector(`meta[${attrName}="${attrValue}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attrName, attrValue);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    const setCanonical = (href: string) => {
      let canonicalLink = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
      if (!canonicalLink) {
        canonicalLink = document.createElement('link');
        canonicalLink.setAttribute('rel', 'canonical');
        document.head.appendChild(canonicalLink);
      }
      canonicalLink.setAttribute('href', href);
    };

    try {
      if (slug) {
        const res = await apiClient.getBlogPostBySlug(slug);
        if (res) {
          setActivePost(res.post);
          setRelatedPosts(res.relatedPosts);
          const url = `https://jobsmart.lk/blog/${res.post.slug}`;
          document.title = `${res.post.title} | JobSmart.lk Career Blog`;
          upsertMeta('name', 'description', res.post.excerpt || res.post.title);
          upsertMeta('name', 'robots', 'index, follow');
          upsertMeta('property', 'og:title', `${res.post.title} | JobSmart.lk Career Blog`);
          upsertMeta('property', 'og:description', res.post.excerpt || res.post.title);
          upsertMeta('property', 'og:url', url);
          setCanonical(url);
        } else {
          setActivePost(null);
          setRelatedPosts([]);
          document.title = 'Article Not Found | JobSmart.lk Career Blog';
          upsertMeta('name', 'robots', 'noindex, nofollow');
          setCanonical(`https://jobsmart.lk/blog/${encodeURIComponent(slug)}`);
        }
      } else {
        setActivePost(null);
        const list = await apiClient.getPublishedBlogPosts();
        setPosts(list);
      }
    } catch {
      setError('Failed to load blog articles. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBlogData();
  }, [slug]);

  const categories = [
    'all',
    ...Array.from(new Set(posts.map((p) => p.category).filter(Boolean))),
  ];

  const filteredPosts = posts.filter((post) => {
    const matchesCat =
      selectedCategory === 'all' ||
      post.category.toLowerCase() === selectedCategory.toLowerCase();
    const term = searchQuery.trim().toLowerCase();
    const matchesQ =
      !term ||
      post.title.toLowerCase().includes(term) ||
      post.excerpt.toLowerCase().includes(term) ||
      post.category.toLowerCase().includes(term);
    return matchesCat && matchesQ;
  });

  const formatDate = (iso?: string | null) => {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return iso.slice(0, 10);
    }
  };

  // DETAIL VIEW: Individual Published Blog Post (/blog/:slug)
  if (slug) {
    if (loading) {
      return (
        <div className="min-h-[60vh] flex items-center justify-center bg-slate-50">
          <div className="text-center space-y-2">
            <div className="w-9 h-9 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm font-semibold text-slate-600">Loading article...</p>
          </div>
        </div>
      );
    }

    if (error) {
      return (
        <div className="min-h-[60vh] flex items-center justify-center bg-slate-50 px-4">
          <div className="bg-white rounded-2xl border border-rose-200 p-8 max-w-md w-full text-center space-y-4 shadow-xs">
            <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
            <h1 className="text-xl font-extrabold text-slate-900">Unable to Load Article</h1>
            <p className="text-sm text-slate-600">{error}</p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={loadBlogData}
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" /> Retry
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/blog')}
                className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" /> All Articles
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (!activePost) {
      return (
        <div className="min-h-[60vh] flex items-center justify-center bg-slate-50 px-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-8 max-w-md w-full text-center space-y-4 shadow-xs">
            <BookOpen className="w-10 h-10 text-slate-400 mx-auto" />
            <h1 className="text-xl font-extrabold text-slate-900">Article Not Found</h1>
            <p className="text-sm text-slate-600">
              This blog post may have been moved or is not currently published.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/blog')}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Blog
            </button>
          </div>
        </div>
      );
    }

    const blogSchema = {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: activePost.title,
      description: activePost.excerpt,
      author: {
        '@type': 'Person',
        name: activePost.author_name,
      },
      publisher: {
        '@type': 'Organization',
        name: 'Jobsmart.lk',
        url: 'https://jobsmart.lk',
      },
      datePublished: activePost.published_at || activePost.created_at,
      dateModified: activePost.updated_at,
      mainEntityOfPage: `https://jobsmart.lk/blog/${activePost.slug}`,
      ...(activePost.cover_image_url ? { image: activePost.cover_image_url } : {}),
    };

    const hasHtmlBody = isLikelyHtmlContent(activePost.content);
    const sanitizedBody = hasHtmlBody ? sanitizeBlogHtml(activePost.content) : '';

    return (
      <article className="min-h-screen pb-20">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLdStringify(blogSchema) }}
        />
        <ReadingProgress target={articleRef} />

        {/* Post hero */}
        <header data-kit="" data-kit-noscroll="" className="relative overflow-hidden">
          <BreathingGlow />
          <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-8">
            <button
              type="button"
              onClick={() => onNavigate('/blog')}
              className="group inline-flex items-center gap-2 text-xs font-bold text-ink bg-white border-[1.5px] border-slate-200 hover:border-ink rounded-full pl-2.5 pr-3.5 py-1.5 mb-6 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" /> All articles
            </button>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-bold text-slate-500 mb-4">
              <Eyebrow>{activePost.category}</Eyebrow>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-coconut" />
                {formatDate(activePost.published_at || activePost.created_at)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-coconut" />
                {activePost.read_time_minutes} min read
              </span>
            </div>

            <h1 className="text-[clamp(28px,4.6vw,52px)] font-extrabold text-ink leading-[1.08] break-words">
              <MaskLines lines={[activePost.title]} />
            </h1>

            {activePost.excerpt && (
              <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-[62ch]">{activePost.excerpt}</p>
            )}

            <div className="mt-6 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-full bg-ink text-white flex items-center justify-center shrink-0">
                  <User className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-ink truncate">{activePost.author_name}</p>
                  {activePost.author_role && <p className="text-xs text-slate-500 truncate">{activePost.author_role}</p>}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(window.location.href);
                  setCopiedLink(true);
                  setTimeout(() => setCopiedLink(false), 2000);
                }}
                className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full border-[1.5px] border-ink bg-white hover:bg-ink hover:text-white text-xs font-bold text-ink transition-colors cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                {copiedLink ? 'Link copied!' : 'Share'}
              </button>
            </div>
          </div>
        </header>

        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          {activePost.cover_image_url && (
            <Reveal className="mb-10">
              <div className="rounded-[22px] border-[1.5px] border-slate-200 bg-white p-2 sm:p-3 flex justify-center">
                <img
                  src={activePost.cover_image_url}
                  alt={activePost.title}
                  className="w-full h-auto max-h-[600px] object-contain rounded-2xl"
                />
              </div>
            </Reveal>
          )}

          {/* Article body — readable measure, generous line height */}
          <div ref={articleRef}>
            {hasHtmlBody ? (
              <div
                className="prose-read mx-auto overflow-x-auto [&_h1]:text-3xl [&_h1]:font-extrabold [&_h1]:text-ink [&_h1]:mt-8 [&_h1]:mb-3 [&_img]:max-w-full [&_img]:h-auto [&_table]:w-full [&_table]:border-collapse [&_table]:my-6 [&_table]:text-sm [&_th]:bg-slate-100 [&_th]:border [&_th]:border-slate-300 [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:font-bold [&_td]:border [&_td]:border-slate-200 [&_td]:px-3 [&_td]:py-2 [&_hr]:my-8 [&_hr]:border-slate-200 [&_pre]:bg-ink [&_pre]:text-slate-100 [&_pre]:p-4 [&_pre]:rounded-2xl [&_pre]:overflow-x-auto"
                dangerouslySetInnerHTML={{ __html: sanitizedBody }}
              />
            ) : (
              <div className="prose-read mx-auto whitespace-pre-line">{activePost.content}</div>
            )}
          </div>

          {/* Internal SEO Links Footer */}
          <Reveal className="mt-12 mx-auto max-w-[70ch]">
            <div className="rounded-[22px] bg-ink text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-coconut">Next step</div>
                <div className="mt-1 font-display text-xl font-bold">Put it into practice.</div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <SweepButton tone="coconut" onClick={() => onNavigate('/jobs')} icon={<Briefcase className="w-4 h-4" />}>
                  Browse jobs
                </SweepButton>
                <button
                  type="button"
                  onClick={() => onNavigate('/interview-prep')}
                  className="px-5 py-3 rounded-full border-[1.5px] border-white/30 hover:border-white text-sm font-bold transition-colors cursor-pointer"
                >
                  Interview prep
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/ceo')}
              className="mt-4 text-xs font-bold text-ink border-b-2 border-coconut cursor-pointer"
            >
              About Founder & CEO M.N.N. Gareeb →
            </button>
          </Reveal>

          {/* Related Articles */}
          {relatedPosts.length > 0 && (
            <div className="mt-16">
              <Reveal>
                <Eyebrow>Keep reading</Eyebrow>
                <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-ink mb-6">
                  More career <span className="text-coconut">articles.</span>
                </h2>
              </Reveal>
              <Stagger className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {relatedPosts.map((rp) => (
                  <StaggerItem key={rp.id} className="h-full">
                    <PostCard post={rp} onOpen={() => onNavigate(`/blog/${rp.slug}`)} compact />
                  </StaggerItem>
                ))}
              </Stagger>
            </div>
          )}
        </div>
      </article>
    );
  }

  // LISTING VIEW: Public Blog Index (/blog)
  return (
    <div className="min-h-screen pb-20">
      <PageHero
        eyebrow="Career insights"
        title="Career blog &"
        accent="hiring insights."
        intro="Practical articles on job hunting in Sri Lanka, CV writing, salary trends and career growth."
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Filter & Search Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <PillTabs
            id="blog-cats"
            options={categories.map((cat) => ({ value: cat, label: cat === 'all' ? 'All articles' : cat }))}
            value={selectedCategory}
            onChange={setSelectedCategory}
            className="pb-1 min-w-0"
          />

          <div className="relative w-full md:w-72 shrink-0">
            <Search className="w-4 h-4 text-coconut absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search articles…"
              className="w-full pl-10 pr-4 py-2.5 bg-white border-[1.5px] border-slate-200 rounded-full text-sm text-ink focus:outline-none"
            />
          </div>
        </div>

        {error ? (
          <div className="bg-white rounded-[22px] border-[1.5px] border-rose-200 p-10 text-center space-y-3">
            <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
            <p className="text-sm font-bold text-ink">{error}</p>
            <button
              type="button"
              onClick={loadBlogData}
              className="px-5 py-2.5 rounded-full bg-ink text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Retry loading
            </button>
          </div>
        ) : loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="relative overflow-hidden rounded-[22px] border-[1.5px] border-slate-200 bg-white h-80">
                <div className="aspect-video bg-slate-100" />
                <div className="p-6 space-y-3">
                  <div className="h-4 w-2/3 rounded-full bg-slate-100" />
                  <div className="h-3 w-1/2 rounded-full bg-slate-100" />
                </div>
                <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.4s_infinite] bg-gradient-to-r from-transparent via-white/70 to-transparent" />
              </div>
            ))}
          </div>
        ) : filteredPosts.length === 0 ? (
          <Reveal className="bg-white rounded-[22px] border-[1.5px] border-dashed border-slate-300 p-10 sm:p-14 text-center max-w-2xl mx-auto my-6">
            <div className="w-14 h-14 rounded-2xl bg-coconut-soft text-coconut flex items-center justify-center mx-auto mb-4 animate-bob">
              <BookOpen className="w-7 h-7" />
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-ink">No published blog posts yet</h2>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              New career guides and Sri Lankan job market insights will appear here as soon as they are published by our editorial team. Meanwhile, explore our interactive Interview Preparation Guide or browse live job vacancies.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
              <SweepButton onClick={() => onNavigate('/interview-prep')}>Interview preparation guide</SweepButton>
              <button
                type="button"
                onClick={() => onNavigate('/jobs')}
                className="px-5 py-3 rounded-full border-[1.5px] border-ink text-ink text-sm font-bold cursor-pointer hover:bg-ink hover:text-white transition-colors"
              >
                Browse available jobs
              </button>
            </div>
          </Reveal>
        ) : (
          <Stagger key={`${selectedCategory}-${searchQuery}`} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPosts.map((post) => (
              <StaggerItem key={post.id} className="h-full">
                <PostCard post={post} onOpen={() => onNavigate(`/blog/${post.slug}`)} dateLabel={formatDate(post.published_at || post.created_at)} />
              </StaggerItem>
            ))}
          </Stagger>
        )}
      </div>
    </div>
  );
};

/** Blog card: cover zooms gently and the card lifts with a hard shadow on hover. */
const PostCard: React.FC<{ post: BlogPost; onOpen: () => void; dateLabel?: string; compact?: boolean }> = ({
  post,
  onOpen,
  dateLabel,
  compact,
}) => (
  <article
    onClick={onOpen}
    className="group h-full bg-white rounded-[22px] border-[1.5px] border-slate-200 overflow-hidden hover:border-ink hover:shadow-hard hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col"
  >
    {post.cover_image_url ? (
      <div className="w-full aspect-video bg-ink overflow-hidden">
        <img
          src={post.cover_image_url}
          alt={post.title}
          className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05]"
        />
      </div>
    ) : (
      <div className="relative w-full aspect-video bg-ink flex items-center justify-center p-6 overflow-hidden">
        <div className="absolute -right-10 -bottom-10 w-40 h-40 rounded-full bg-coconut/30 blur-2xl transition-transform duration-700 group-hover:scale-125" />
        <span className="relative font-display text-sm font-bold uppercase tracking-widest text-white/80 text-center">
          Jobsmart.lk · <span className="text-coconut">{post.category}</span>
        </span>
      </div>
    )}

    <div className={`${compact ? 'p-5' : 'p-6'} flex-1 flex flex-col justify-between gap-4`}>
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
          <span className="px-2.5 py-0.5 rounded-full bg-coconut-soft text-blue-800 font-bold">{post.category}</span>
          {post.read_time_minutes ? (
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> {post.read_time_minutes} min
            </span>
          ) : null}
        </div>
        <h2 className={`${compact ? 'text-base' : 'text-lg'} font-bold text-ink line-clamp-2`}>{post.title}</h2>
        {!compact && post.excerpt && <p className="text-sm text-slate-600 line-clamp-3 leading-relaxed">{post.excerpt}</p>}
      </div>

      <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
        <span className="font-semibold text-slate-500">{dateLabel || ''}</span>
        <span className="font-bold text-ink inline-flex items-center gap-1">
          Read
          <span className="w-7 h-7 rounded-full border-[1.5px] border-ink flex items-center justify-center transition-colors group-hover:bg-ink group-hover:text-white">
            <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </span>
      </div>
    </div>
  </article>
);
