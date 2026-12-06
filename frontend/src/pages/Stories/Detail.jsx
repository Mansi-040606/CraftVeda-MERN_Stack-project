import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { errMsg } from '../../components/Toast';
import { craftStoryService } from '../../services/craftStoryService';
import ProductImage from '../../components/product/ProductImage';
import StoryImageCredit from '../../components/stories/StoryImageCredit';
import {
  formatStoryCategory,
  getStoryCoverCredit,
  getStoryCoverImage,
} from '../../utils/story';

const formatDate = (value) =>
  new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

// WHERE USED: /stories/:slug — public StoryDetail route in App.jsx.
// HOW USED: loads one craft story by slug via craftStoryService.getBySlug and
// renders breadcrumb, hero cover (with image credit), body paragraphs, tags,
// an "At a glance" sidebar and links back to /stories and /products.
function StoryDetail() {
  const { slug } = useParams();
  const [story, setStory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // HOW USED: refetches whenever the slug changes; errors surface with a
  // Try again button plus a link back to the journal.
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // QUERY: main — single published story document by its slug.
      const res = await craftStoryService.getBySlug(slug);
      setStory(res.data.story);
    } catch (err) {
      setError(errMsg(err, 'Failed to load this story'));
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="min-h-screen bg-cream px-4 py-10 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <div className="h-5 w-28 animate-pulse rounded bg-linen" />
          <div className="mt-6 h-[360px] animate-pulse rounded-2xl bg-linen sm:h-[480px]" />
          <div className="mx-auto mt-8 max-w-3xl space-y-4">
            <div className="h-8 w-3/4 animate-pulse rounded bg-linen" />
            <div className="h-4 w-full animate-pulse rounded bg-linen" />
            <div className="h-4 w-5/6 animate-pulse rounded bg-linen" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !story) {
    return (
      <div className="min-h-screen bg-cream px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-xl rounded-2xl border border-ink/8 bg-white p-8 text-center shadow-sm sm:p-12">
          <span className="text-4xl text-terracotta-dark" aria-hidden="true">◇</span>
          <h1 className="mt-4 font-display text-2xl font-semibold text-ink">
            {error?.toLowerCase().includes('not found') ? 'Story not found' : 'This story is unavailable'}
          </h1>
          <p className="mt-2 text-sm leading-6 text-ink-soft">
            {error || 'The story may have moved. Browse the journal to find another one.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {error && (
              <button
                type="button"
                onClick={load}
                className="rounded-sm bg-terracotta px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-terracotta-dark"
              >
                Try again
              </button>
            )}
            <Link
              to="/stories"
              className="rounded-sm border border-ink/10 bg-cream px-5 py-2.5 text-sm font-semibold text-ink-soft transition hover:bg-parchment"
            >
              Back to all stories
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const paragraphs = (story.content || '').split(/\n\s*\n/).filter(Boolean);
  const published = story.publishedAt || story.createdAt;
  const coverCredit = getStoryCoverCredit(story);

  return (
    <article className="min-h-screen bg-cream pb-16">
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8">
        <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-2 text-sm">
          <Link to="/stories" className="font-medium text-terracotta-dark transition hover:text-ink">
            The journal
          </Link>
          <span className="text-ink-faint" aria-hidden="true">/</span>
          <span className="truncate text-ink-faint">{formatStoryCategory(story.category)}</span>
        </nav>

        <header className="relative isolate min-h-[360px] overflow-hidden rounded-2xl bg-ink shadow-xl shadow-ink/10 sm:min-h-[470px] lg:min-h-[520px]">
          <div className="absolute inset-0">
            <ProductImage
              src={getStoryCoverImage(story)}
              alt={story.title}
              frame="h-full w-full"
              w={1440}
              h={900}
              priority
              imgClassName="object-[center_45%]"
            />
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-ink/95 via-ink/45 to-ink/5" />
          <div className="absolute inset-0 bg-gradient-to-r from-ink/55 via-transparent to-transparent" />
          <div className="relative flex min-h-[360px] flex-col justify-end px-6 py-7 sm:min-h-[470px] sm:px-10 sm:py-10 lg:min-h-[520px] lg:px-14 lg:py-14">
            <div className="max-w-4xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-saffron px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-ink">
                  {formatStoryCategory(story.category)}
                </span>
                {story.featured && (
                  <span className="rounded-full border border-white/30 bg-white/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-white backdrop-blur">
                    Featured
                  </span>
                )}
              </div>
              <h1 className="mt-5 max-w-4xl font-display text-3xl font-semibold leading-tight text-white sm:text-4xl lg:text-6xl">
                {story.title}
              </h1>
              {story.excerpt && (
                <p className="mt-4 max-w-3xl text-sm leading-6 text-white/85 sm:text-lg sm:leading-8">
                  {story.excerpt}
                </p>
              )}
              <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-white/75 sm:text-sm">
                {story.craftType && <span>{story.craftType}</span>}
                {story.region && <span>{story.region}</span>}
                {published && <time dateTime={published}>{formatDate(published)}</time>}
                {story.readTime && <span>{story.readTime} min read</span>}
              </div>
            </div>
          </div>
        </header>

        {coverCredit && (
          <div className="mt-2 flex justify-end">
            <StoryImageCredit credit={coverCredit} className="text-[10px] leading-4 text-ink-faint" />
          </div>
        )}

        <div className="mx-auto mt-8 grid max-w-6xl gap-8 lg:grid-cols-[minmax(0,1fr)_290px] lg:gap-12">
          <article className="min-w-0">
            {story.excerpt && (
              <blockquote className="mb-8 rounded-r-xl border-l-4 border-terracotta bg-white px-5 py-5 text-lg font-medium leading-8 text-ink shadow-sm sm:px-7 sm:py-6 sm:text-xl">
                <span className="mr-2 font-display text-3xl text-terracotta" aria-hidden="true">“</span>
                {story.excerpt}
              </blockquote>
            )}

            <div className="space-y-6 text-base leading-8 text-ink-soft sm:text-lg sm:leading-9">
              {paragraphs.map((paragraph, index) => (
                <p
                  key={`${story._id}-${index}`}
                  className={index === 0 ? 'first-letter:float-left first-letter:mr-2 first-letter:font-display first-letter:text-5xl first-letter:font-semibold first-letter:leading-none first-letter:text-terracotta' : ''}
                >
                  {paragraph}
                </p>
              ))}
            </div>

            {story.tags?.length > 0 && (
              <div className="mt-10 border-t border-ink/10 pt-6">
                <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-ink-faint">Explore the themes</p>
                <div className="flex flex-wrap gap-2">
                  {story.tags.map((tag) => (
                    <span key={tag} className="rounded-full border border-ink/10 bg-white px-3 py-1.5 text-xs font-medium text-ink-soft">
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </article>

          <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
            <section className="rounded-xl border border-ink/8 bg-white p-5 shadow-sm sm:p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-terracotta-dark">At a glance</p>
              <dl className="mt-4 divide-y divide-ink/8">
                {story.craftType && (
                  <div className="py-3 first:pt-0">
                    <dt className="text-xs text-ink-faint">Craft</dt>
                    <dd className="mt-1 font-semibold text-ink">{story.craftType}</dd>
                  </div>
                )}
                {story.region && (
                  <div className="py-3">
                    <dt className="text-xs text-ink-faint">Region</dt>
                    <dd className="mt-1 font-semibold text-ink">{story.region}</dd>
                  </div>
                )}
                {story.readTime && (
                  <div className="py-3 last:pb-0">
                    <dt className="text-xs text-ink-faint">Reading time</dt>
                    <dd className="mt-1 font-semibold text-ink">{story.readTime} minutes</dd>
                  </div>
                )}
              </dl>
            </section>

            <section className="rounded-xl bg-gradient-to-br from-indigo to-indigo-dark p-5 text-white shadow-lg shadow-indigo/10 sm:p-6">
              <span className="text-2xl text-saffron" aria-hidden="true">✦</span>
              <h2 className="mt-3 font-display text-xl font-semibold text-white">Keep the craft close.</h2>
              <p className="mt-2 text-sm leading-6 text-white/75">
                Discover handmade pieces and workshops inspired by traditions like this one.
              </p>
              <Link
                to="/products"
                className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-saffron transition hover:text-white"
              >
                Explore handmade work <span aria-hidden="true">→</span>
              </Link>
            </section>
          </aside>
        </div>

        <div className="mx-auto mt-12 flex max-w-6xl flex-col items-center justify-between gap-4 border-t border-ink/10 pt-7 sm:flex-row">
          <p className="font-display text-lg font-medium text-ink">There are more stories waiting to be told.</p>
          <Link
            to="/stories"
            className="inline-flex items-center gap-2 rounded-sm bg-terracotta px-5 py-3 text-sm font-semibold text-white transition hover:bg-terracotta-dark"
          >
            Back to the journal <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </article>
  );
}

export default StoryDetail;
