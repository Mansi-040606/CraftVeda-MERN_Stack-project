import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { craftStoryService } from '../../services/craftStoryService';
import { toast, errMsg } from '../../components/Toast';
import ProductImage from '../../components/product/ProductImage';
import StoryImageCredit from '../../components/stories/StoryImageCredit';
import {
  formatStoryCategory,
  getStoryCoverCredit,
  getStoryCoverImage,
  storyHeroImage,
} from '../../utils/story';

// WHERE USED: /stories — public craft-stories listing route in App.jsx.
// HOW USED: category pill filters plus pagination drive
// craftStoryService.getAll GET /api/craft-stories; renders a hero, a featured
// story card and a grid of StoryCards, each linking to /stories/:slug.

const categories = [
  { value: '', label: 'All stories' },
  { value: 'history', label: 'History' },
  { value: 'technique', label: 'Techniques' },
  { value: 'artisan-story', label: 'Artisan stories' },
  { value: 'heritage', label: 'Heritage' },
  { value: 'preservation', label: 'Preservation' },
  { value: 'other', label: 'Other' },
];

const formatDate = (value) =>
  new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

// WHERE USED: footer line of StoryCard and FeaturedStory.
// HOW USED: prints craft type, region and published date as a small meta row.
function StoryMeta({ story }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-faint">
      {story.craftType && <span>{story.craftType}</span>}
      {story.region && (
        <>
          {story.craftType && <span aria-hidden="true">·</span>}
          <span>{story.region}</span>
        </>
      )}
      {(story.publishedAt || story.createdAt) && (
        <>
          {(story.craftType || story.region) && <span aria-hidden="true">·</span>}
          <time dateTime={story.publishedAt || story.createdAt}>
            {formatDate(story.publishedAt || story.createdAt)}
          </time>
        </>
      )}
    </div>
  );
}

// WHERE USED: Stories page grid (remaining stories) and featured slot.
// HOW USED: single story card — cover image, category badge, read time,
// excerpt and a link to /stories/:slug.
function StoryCard({ story }) {
  const to = `/stories/${story.slug}`;

  return (
    <article className="group overflow-hidden rounded-xl border border-ink/8 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl">
      <div className="relative h-56 overflow-hidden bg-parchment">
        <Link to={to} className="absolute inset-0 z-0 block">
          <ProductImage
            src={getStoryCoverImage(story)}
            alt={story.title}
            frame="h-full w-full"
            w={720}
            h={480}
            imgClassName="transition duration-700 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-ink/55 via-transparent to-transparent opacity-70" />
          <span className="absolute left-4 top-4 rounded-full border border-white/30 bg-ink/55 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white backdrop-blur">
            {formatStoryCategory(story.category)}
          </span>
          {story.readTime && (
            <span className="absolute bottom-4 right-4 rounded-full bg-white/90 px-3 py-1.5 text-xs font-medium text-ink">
              {story.readTime} min read
            </span>
          )}
        </Link>
        <StoryImageCredit
          credit={getStoryCoverCredit(story)}
          className="absolute bottom-3 left-3 z-10 max-w-[calc(100%-5rem)] rounded bg-ink/70 px-2 py-1 text-[9px] leading-4 text-white backdrop-blur"
        />
      </div>
      <Link to={to} className="flex min-h-[220px] flex-col p-5 sm:p-6">
        <h2 className="font-display text-xl font-semibold leading-snug text-ink transition group-hover:text-terracotta-dark">
          {story.title}
        </h2>
        <p className="mt-3 line-clamp-3 flex-1 text-sm leading-6 text-ink-soft">
          {story.excerpt || story.content}
        </p>
        <div className="mt-5 flex items-center justify-between gap-3 border-t border-ink/8 pt-4">
          <StoryMeta story={story} />
          <span className="shrink-0 text-sm font-semibold text-terracotta-dark transition group-hover:translate-x-1">
            Read <span aria-hidden="true">→</span>
          </span>
        </div>
      </Link>
    </article>
  );
}

// WHERE USED: top slot of the Stories listing (featured or first story).
// HOW USED: large split-layout card linking to /stories/:slug with category,
// read time, excerpt and StoryMeta.
function FeaturedStory({ story }) {
  const to = `/stories/${story.slug}`;

  return (
    <article className="group mb-6 overflow-hidden rounded-2xl border border-ink/8 bg-white shadow-sm transition hover:shadow-lg">
      <div className="grid min-h-[300px] md:grid-cols-[1.05fr_0.95fr]">
        <div className="relative min-h-[240px] overflow-hidden bg-parchment md:min-h-[340px]">
          <Link to={to} className="absolute inset-0 z-0 block">
            <ProductImage
              src={getStoryCoverImage(story)}
              alt={story.title}
              frame="h-full w-full"
              w={960}
              h={720}
              imgClassName="transition duration-700 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/45 to-transparent md:bg-gradient-to-r md:from-transparent md:to-transparent" />
            <span className="absolute left-5 top-5 inline-flex items-center gap-2 rounded-full bg-saffron px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.15em] text-ink">
              <span aria-hidden="true">✦</span> {story.featured ? 'Featured story' : 'From the journal'}
            </span>
          </Link>
          <StoryImageCredit
            credit={getStoryCoverCredit(story)}
            className="absolute bottom-3 left-4 z-10 max-w-[calc(100%-2rem)] rounded bg-ink/70 px-2 py-1 text-[9px] leading-4 text-white backdrop-blur"
          />
        </div>
        <div className="flex flex-col justify-center p-6 sm:p-8 lg:p-10">
          <Link to={to}>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-semibold uppercase tracking-[0.15em] text-terracotta-dark">
                {formatStoryCategory(story.category)}
              </span>
              {story.readTime && <span className="text-xs text-ink-faint">{story.readTime} min read</span>}
            </div>
            <h2 className="mt-3 font-display text-2xl font-semibold leading-tight text-ink transition group-hover:text-terracotta-dark sm:text-3xl">
              {story.title}
            </h2>
            <p className="mt-4 line-clamp-3 text-sm leading-7 text-ink-soft sm:text-base">
              {story.excerpt || story.content}
            </p>
            <div className="mt-6 flex items-center justify-between gap-4">
              <StoryMeta story={story} />
              <span className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-terracotta-dark">
                Read story <span className="transition group-hover:translate-x-1" aria-hidden="true">→</span>
              </span>
            </div>
          </Link>
        </div>
      </div>
    </article>
  );
}

// WHERE USED: /stories — public craft-stories listing route in App.jsx.
// HOW USED: keeps page/category filter state, fetches stories, picks the
// featured highlight, and renders hero + library with pagination.
function Stories() {
  const [stories, setStories] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // HOW USED: loads a page of stories whenever page or category changes.
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { page, limit: 12 };
      if (category) params.category = category;
      // QUERY: main — paginated story list, optionally filtered by category.
      const res = await craftStoryService.getAll(params);
      setStories(res.data.stories || []);
      setPages(res.data.pages || 0);
      setTotal(res.data.total || 0);
    } catch (err) {
      const message = errMsg(err, 'Failed to load stories');
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [page, category]);

  useEffect(() => {
    load();
  }, [load]);

  // WHERE USED: category pill buttons above the grid (and empty-state reset).
  // HOW USED: sets the category filter and jumps back to page 1.
  const changeCategory = (value) => {
    setCategory(value);
    setPage(1);
  };

  const highlightedStory = stories.find((story) => story.featured) || stories[0];
  const remainingStories = stories.filter((story) => story._id !== highlightedStory?._id);

  return (
    <div className="min-h-screen bg-cream pb-14">
      <div className="mx-auto max-w-7xl px-4 pt-7 sm:px-6 sm:pt-10">
        <section className="relative isolate mb-3 overflow-hidden rounded-2xl bg-ink shadow-xl shadow-ink/10">
          <div className="absolute inset-0 md:left-[42%]">
            <img
              src={storyHeroImage.src}
              alt=""
              className="h-full w-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-ink/65 via-ink/75 to-ink/85 md:bg-gradient-to-r md:from-ink md:via-ink/65 md:to-transparent" />
          </div>
          <div className="relative max-w-3xl px-6 py-12 sm:px-10 sm:py-16 lg:px-14 lg:py-20">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-saffron">
              The CraftVeda journal
            </p>
            <h1 className="mt-4 max-w-2xl font-display text-4xl font-semibold leading-tight text-white sm:text-5xl lg:text-6xl">
              Every craft carries a story.
            </h1>
            <p className="mt-5 max-w-xl text-sm leading-7 text-white/80 sm:text-base">
              Meet the makers, places and patient techniques keeping India&apos;s living heritage in motion.
            </p>
            <a
              href="#story-library"
              className="mt-7 inline-flex items-center gap-3 rounded-sm bg-saffron px-5 py-3 text-sm font-semibold text-ink transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Explore the stories <span aria-hidden="true">↓</span>
            </a>
          </div>
          <div className="absolute bottom-5 right-6 hidden max-w-[230px] rounded-xl border border-white/20 bg-ink/50 p-4 text-white backdrop-blur md:block lg:right-8 lg:bottom-8">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-saffron">Made by hand</p>
            <p className="mt-2 font-display text-lg leading-snug">Tradition lives in every careful detail.</p>
          </div>
        </section>
        <div className="mb-10 flex justify-end">
          <StoryImageCredit
            credit={storyHeroImage.credit}
            className="text-[10px] leading-4 text-ink-faint"
          />
        </div>

        <section id="story-library" className="scroll-mt-24">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-terracotta-dark">Read, learn, remember</p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-ink sm:text-3xl">Stories from the craft trail</h2>
            </div>
            {!loading && !error && (
              <p className="text-sm text-ink-faint">
                {total} {total === 1 ? 'story' : 'stories'}
              </p>
            )}
          </div>

          <div className="mb-7 flex gap-2 overflow-x-auto pb-2 no-scrollbar" aria-label="Filter stories by category">
            {categories.map((item) => (
              <button
                key={item.value || 'all'}
                type="button"
                aria-pressed={category === item.value}
                onClick={() => changeCategory(item.value)}
                className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta ${
                  category === item.value
                    ? 'bg-terracotta text-white shadow-sm'
                    : 'border border-ink/10 bg-white text-ink-soft hover:border-terracotta/40 hover:text-terracotta-dark'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {loading && (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((item) => (
                <div key={item} className="overflow-hidden rounded-xl border border-ink/8 bg-white">
                  <div className="h-56 animate-pulse bg-linen" />
                  <div className="space-y-3 p-6">
                    <div className="h-3 w-1/4 animate-pulse rounded bg-linen" />
                    <div className="h-6 w-4/5 animate-pulse rounded bg-linen" />
                    <div className="h-3 w-full animate-pulse rounded bg-linen" />
                    <div className="h-3 w-2/3 animate-pulse rounded bg-linen" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {!loading && error && (
            <div className="rounded-2xl border border-clay-red/15 bg-white px-6 py-12 text-center shadow-sm">
              <span className="text-3xl text-clay-red" aria-hidden="true">!</span>
              <h3 className="mt-3 font-display text-xl font-semibold text-ink">The journal couldn&apos;t load</h3>
              <p className="mx-auto mt-2 max-w-lg text-sm text-ink-soft">{error}</p>
              <button
                type="button"
                onClick={load}
                className="mt-5 rounded-sm bg-terracotta px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-terracotta-dark"
              >
                Try again
              </button>
            </div>
          )}

          {!loading && !error && stories.length === 0 && (
            <div className="rounded-2xl border border-ink/8 bg-white px-6 py-14 text-center shadow-sm">
              <span className="text-4xl text-terracotta-dark" aria-hidden="true">◇</span>
              <h3 className="mt-4 font-display text-xl font-semibold text-ink">No stories in this collection yet</h3>
              <p className="mt-2 text-sm text-ink-soft">Choose another topic to keep exploring the craft trail.</p>
              {category && (
                <button
                  type="button"
                  onClick={() => changeCategory('')}
                  className="mt-5 text-sm font-semibold text-terracotta-dark hover:underline"
                >
                  Show all stories
                </button>
              )}
            </div>
          )}

          {!loading && !error && stories.length > 0 && (
            <>
              <FeaturedStory story={highlightedStory} />
              {remainingStories.length > 0 && (
                <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {remainingStories.map((story) => <StoryCard key={story._id} story={story} />)}
                </div>
              )}
            </>
          )}

          {!loading && !error && pages > 1 && (
            <nav aria-label="Story pages" className="mt-10 flex items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={page <= 1}
                className="rounded-full border border-ink/10 bg-white px-4 py-2 text-sm font-medium text-ink-soft transition hover:border-terracotta/40 hover:text-terracotta-dark disabled:cursor-not-allowed disabled:opacity-40"
              >
                ← Previous
              </button>
              <span className="text-sm text-ink-faint">Page {page} of {pages}</span>
              <button
                type="button"
                onClick={() => setPage((current) => Math.min(pages, current + 1))}
                disabled={page >= pages}
                className="rounded-full border border-ink/10 bg-white px-4 py-2 text-sm font-medium text-ink-soft transition hover:border-terracotta/40 hover:text-terracotta-dark disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next →
              </button>
            </nav>
          )}
        </section>
      </div>
    </div>
  );
}

export default Stories;
