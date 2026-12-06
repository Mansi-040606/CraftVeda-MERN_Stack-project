import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loading, ErrorState, Pager } from '../../components/admin/AdminShell';
import { toast, errMsg } from '../../components/Toast';
import { giTagService } from '../../services/giTagService';
import { artisanService } from '../../services/artisanService';
import { inr } from '../../utils/format';
import ProductImage from '../../components/product/ProductImage';
import StoryImageCredit from '../../components/stories/StoryImageCredit';
import { WORKSHOP_PHOTOS } from '../../utils/workshopImages';

// WHERE USED: /gi-search — public GI tag search/browse route in App.jsx.
// HOW USED: filter form (search/state/type) drives giTagService.getAll()
// pagination; "Explore this tradition" opens a detail modal via
// giTagService.getById() plus artisanService.getById/getProducts for linked
// artisans and products, with links to /artisan/:id and /product/:id.

// Must match the allowed list in backend/src/routes/giTags.js
const GI_TYPES = ['textiles', 'pottery', 'jewelry', 'woodwork', 'metalwork', 'painting', 'sculpture', 'embroidery', 'other'];

// HOW USED: picks a category emoji for a GI tag's type badge.
const typeEmoji = (type = '') => {
  const t = type.toLowerCase();
  if (t.includes('textile')) return '🧵';
  if (t.includes('pottery')) return '🏺';
  if (t.includes('metal')) return '⚱️';
  if (t.includes('embroid')) return '🪡';
  if (t.includes('paint')) return '🎨';
  if (t.includes('wood') || t.includes('sculpt')) return '🪵';
  return '💎';
};

// HOW USED: picks a stock workshop photo (with credit) matching the tag's craft.
const getGITagPhoto = (giTag) => {
  const craft = `${giTag.type || ''} ${giTag.name || ''}`.toLowerCase();
  if (/textile|weav|block|print|bandhani/.test(craft)) return WORKSHOP_PHOTOS.textiles;
  if (/potter|ceramic|clay|terracotta/.test(craft)) return WORKSHOP_PHOTOS.pottery;
  if (/wood|carv|sandal|sculpt/.test(craft)) return WORKSHOP_PHOTOS.woodwork;
  return WORKSHOP_PHOTOS.default;
};

function GISearch() {
  const [giTags, setGITags] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [searchInput, setSearchInput] = useState('');
  const [stateInput, setStateInput] = useState('');
  const [typeInput, setTypeInput] = useState('');
  const [applied, setApplied] = useState({ search: '', state: '', type: '' });

  const [selected, setSelected] = useState(null);

  // WHERE USED: on mount, filter apply, page change and the retry button.
  // HOW USED: loads one page of GI tags with the applied search/state/type
  // filters and fills the card grid + count header.
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { page, limit: 12 };
      if (applied.search) params.search = applied.search;
      if (applied.state) params.state = applied.state;
      if (applied.type) params.type = applied.type;
      // QUERY: main — paginated GI tags with search/state/type filters.
      const res = await giTagService.getAll(params);
      setGITags(res.data.giTags || []);
      setPages(res.data.pages || 0);
      setTotal(res.data.total || 0);
    } catch (err) {
      const message = errMsg(err, 'Failed to load GI tags');
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [page, applied]);

  useEffect(() => {
    load();
  }, [load]);

  // WHERE USED: filter form submit ("Find crafts").
  // HOW USED: commits the input values as applied filters and resets to page 1.
  const applyFilters = (e) => {
    e.preventDefault();
    setPage(1);
    setApplied({
      search: searchInput.trim(),
      state: stateInput.trim(),
      type: typeInput,
    });
  };

  // WHERE USED: "Reset" button and the empty-state "Reset filters" button.
  // HOW USED: clears inputs and applied filters, returning to page 1 of all tags.
  const clearFilters = () => {
    setSearchInput('');
    setStateInput('');
    setTypeInput('');
    setPage(1);
    setApplied({ search: '', state: '', type: '' });
  };

  // WHERE USED: "Explore this tradition" button on each GI card.
  // HOW USED: opens the detail modal, then loads the full tag plus up to 3
  // linked artisans and up to 6 of their products (allSettled so partial
  // failures still render).
  const openDetail = async (giTag) => {
    setSelected({ ...giTag, detailLoading: true, artisans: [], products: [], detailError: null });
    try {
      // QUERY: main — full GI tag document with linked artisan/product ids.
      const res = await giTagService.getById(giTag._id);
      const full = res.data.giTag;

      const artisanIds = (full.artisans || []).slice(0, 3);
      const artisanResults = await Promise.allSettled(
        // QUERY: main — artisan profiles linked to this GI tag (first 3).
        artisanIds.map((id) => artisanService.getById(id))
      );
      const linkedArtisans = artisanResults
        .filter((r) => r.status === 'fulfilled')
        .map((r) => r.value.data.artisan)
        .filter(Boolean);

      const productResults = await Promise.allSettled(
        // QUERY: main — product listings of each linked artisan (deduped, first 6).
        linkedArtisans.map((a) => artisanService.getProducts(a._id))
      );
      const seen = new Set();
      const linkedProducts = productResults
        .flatMap((r) => (r.status === 'fulfilled' ? r.value.data.products || [] : []))
        .filter((p) => {
          if (seen.has(p._id)) return false;
          seen.add(p._id);
          return true;
        })
        .slice(0, 6);

      setSelected({
        ...full,
        detailLoading: false,
        artisans: linkedArtisans,
        products: linkedProducts,
        detailError: null,
      });
    } catch (err) {
      setSelected((prev) => ({
        ...prev,
        detailLoading: false,
        detailError: errMsg(err, 'Failed to load this GI tag'),
      }));
    }
  };

  return (
    <div className="min-h-screen bg-cream pb-16">
      <section className="relative overflow-hidden bg-ink text-cream">
        <div className="pointer-events-none absolute -right-32 -top-40 h-[28rem] w-[28rem] rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -right-16 -top-24 h-80 w-80 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute bottom-0 left-1/2 h-px w-3/4 -translate-x-1/2 bg-gradient-to-r from-transparent via-saffron/50 to-transparent" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 md:py-20 lg:grid-cols-[1.4fr_0.8fr] lg:px-8">
          <div>
            <p className="mb-5 text-xs font-semibold uppercase tracking-[0.24em] text-saffron">
              CraftVeda <span className="mx-2 text-cream/40">/</span> Place &amp; provenance
            </p>
            <h1 className="max-w-3xl text-4xl leading-tight text-cream sm:text-5xl md:text-6xl">
              India’s living crafts, <span className="text-saffron">rooted in place.</span>
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-7 text-cream/75 sm:text-lg">
              Discover the traditions shaped by their land, the hands that carry them forward,
              and the communities protected by a Geographical Indication.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-cream/70">
              <span className="inline-flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-saffron" />
                Place-specific heritage
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-saffron" />
                Artisans and products
              </span>
            </div>
          </div>

          <aside className="relative mx-auto w-full max-w-sm overflow-hidden rounded-3xl border border-white/15 bg-white/[0.06] p-6 shadow-2xl backdrop-blur-sm sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cream/55">
                  The GI directory
                </p>
                <p className="mt-3 font-display text-5xl text-cream">
                  {loading ? '—' : total}
                </p>
                <p className="mt-1 text-sm text-cream/65">
                  registered craft {total === 1 ? 'tradition' : 'traditions'}
                </p>
              </div>
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-saffron/70 text-saffron">
                <span className="font-display text-2xl">GI</span>
              </div>
            </div>
            <div className="my-6 h-px bg-white/15" />
            <p className="font-display text-xl text-cream">A mark of origin.</p>
            <p className="mt-2 text-sm leading-6 text-cream/65">
              Each tag connects a product to the place, knowledge, and people that make it
              unmistakably theirs.
            </p>
            <div className="mt-6 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-saffron/90">
              <span aria-hidden="true">✦</span> Protected by its roots
            </div>
          </aside>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <form
          onSubmit={applyFilters}
          className="relative z-10 -mt-7 grid gap-4 rounded-2xl border border-ink/5 bg-white p-4 shadow-xl shadow-ink/10 sm:grid-cols-2 sm:p-6 lg:grid-cols-[1.3fr_1fr_1fr_auto_auto] lg:items-end"
        >
          <label className="min-w-0 text-xs font-semibold uppercase tracking-wider text-ink-soft">
            Search a craft
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Name of a craft or tradition"
              aria-label="Search GI tags by name"
              className="mt-2 w-full rounded-xl border border-ink/10 bg-cream px-4 py-3 text-sm font-normal normal-case tracking-normal text-ink outline-none transition placeholder:text-ink-faint/75 focus:border-terracotta focus:ring-4 focus:ring-terracotta/10"
            />
          </label>
          <label className="min-w-0 text-xs font-semibold uppercase tracking-wider text-ink-soft">
            State or region
            <input
              value={stateInput}
              onChange={(e) => setStateInput(e.target.value)}
              placeholder="e.g. Rajasthan"
              aria-label="Filter GI tags by state"
              className="mt-2 w-full rounded-xl border border-ink/10 bg-cream px-4 py-3 text-sm font-normal normal-case tracking-normal text-ink outline-none transition placeholder:text-ink-faint/75 focus:border-terracotta focus:ring-4 focus:ring-terracotta/10"
            />
          </label>
          <label className="min-w-0 text-xs font-semibold uppercase tracking-wider text-ink-soft">
            Craft category
            <select
              value={typeInput}
              onChange={(e) => setTypeInput(e.target.value)}
              aria-label="Filter GI tags by craft type"
              className="mt-2 w-full rounded-xl border border-ink/10 bg-cream px-4 py-3 text-sm font-normal normal-case tracking-normal text-ink outline-none transition focus:border-terracotta focus:ring-4 focus:ring-terracotta/10"
            >
              <option value="">All crafts</option>
              {GI_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type.charAt(0).toUpperCase() + type.slice(1)}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            className="rounded-xl bg-terracotta px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-terracotta-dark focus:outline-none focus:ring-4 focus:ring-terracotta/20"
          >
            Find crafts
          </button>
          <button
            type="button"
            onClick={clearFilters}
            className="rounded-xl px-4 py-3 text-sm font-semibold text-ink-soft transition hover:bg-parchment focus:outline-none focus:ring-4 focus:ring-ink/10"
          >
            Reset
          </button>
        </form>

        <section className="mt-12" aria-labelledby="gi-directory-heading">
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-terracotta-dark">
                A living directory
              </p>
              <h2 id="gi-directory-heading" className="mt-2 text-3xl sm:text-4xl">
                Explore protected traditions
              </h2>
            </div>
            {!loading && !error && (
              <p className="text-sm text-ink-soft" aria-live="polite">
                Showing <span className="font-semibold text-ink">{giTags.length}</span> of{' '}
                <span className="font-semibold text-ink">{total}</span> GI {total === 1 ? 'tag' : 'tags'}
              </p>
            )}
          </div>

          {loading && <Loading />}
          {!loading && error && (
            <div className="rounded-2xl border border-clay-red/20 bg-white p-6 text-center shadow-sm">
              <ErrorState message={error} />
              <button
                onClick={load}
                className="mt-4 rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-terracotta-dark"
              >
                Try again
              </button>
            </div>
          )}
          {!loading && !error && giTags.length === 0 && (
            <div className="rounded-2xl border border-ink/10 bg-white px-6 py-14 text-center shadow-sm">
              <span className="text-4xl" aria-hidden="true">⌕</span>
              <h3 className="mt-4 text-2xl">No traditions found</h3>
              <p className="mt-2 text-sm text-ink-soft">
                Try a different name or region, or reset the filters to explore all GI tags.
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-5 rounded-xl border border-ink/10 px-4 py-2 text-sm font-semibold text-ink-soft transition hover:bg-parchment"
              >
                Reset filters
              </button>
            </div>
          )}

          {!loading && !error && giTags.length > 0 && (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {giTags.map((giTag) => {
                const photo = getGITagPhoto(giTag);
                const place = [giTag.location?.district, giTag.location?.state].filter(Boolean).join(', ');

                return (
                  <article
                    key={giTag._id}
                    className="group overflow-hidden rounded-2xl border border-ink/8 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-ink/10"
                  >
                    <div className="relative">
                      <ProductImage
                        src={photo.image}
                        alt={photo.alt}
                        frame="h-56 w-full"
                        w={720}
                        h={448}
                        imgClassName="transition duration-700 group-hover:scale-105"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/75 via-transparent to-ink/10" />
                      <span className="absolute left-4 top-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-ink/65 px-3 py-1.5 text-xs font-semibold capitalize text-white backdrop-blur-sm">
                        <span aria-hidden="true">{typeEmoji(giTag.type)}</span>
                        {giTag.type || 'Traditional craft'}
                      </span>
                      <div className="absolute inset-x-4 bottom-4 text-white">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/70">
                          Place of origin
                        </p>
                        <p className="mt-1 text-lg font-semibold">{giTag.location?.state || 'India'}</p>
                      </div>
                    </div>

                    <div className="px-5 pb-5 pt-4 sm:px-6">
                      <StoryImageCredit
                        credit={photo}
                        className="text-[10px] leading-4 text-ink-faint [&_a]:underline-offset-2 [&_a:hover]:text-terracotta-dark"
                      />
                      <h3 className="mt-3 text-2xl leading-snug">{giTag.name}</h3>
                      <p className="mt-1 text-sm text-ink-soft">
                        {place || 'A tradition rooted in India'}
                      </p>
                      <p className="mt-3 line-clamp-2 min-h-10 text-sm leading-5 text-ink-faint">
                        {giTag.description || 'A distinctive craft shaped by generations of local knowledge.'}
                      </p>

                      {giTag.products?.length > 0 && (
                        <div className="mt-4 flex flex-wrap gap-2">
                          {giTag.products.slice(0, 3).map((product) => (
                            <span
                              key={product}
                              className="rounded-full bg-parchment px-3 py-1 text-xs text-ink-soft"
                            >
                              {product}
                            </span>
                          ))}
                          {giTag.products.length > 3 && (
                            <span className="rounded-full bg-cream px-3 py-1 text-xs text-ink-faint">
                              +{giTag.products.length - 3} more
                            </span>
                          )}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => openDetail(giTag)}
                        className="mt-5 flex w-full items-center justify-between border-t border-ink/8 pt-4 text-left text-sm font-semibold text-terracotta-dark transition hover:text-ink focus:outline-none focus:ring-2 focus:ring-terracotta/30"
                      >
                        Explore this tradition
                        <span aria-hidden="true" className="text-lg transition-transform group-hover:translate-x-1">
                          →
                        </span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <div className="mt-8">
            <Pager page={page} pages={pages} onChange={setPage} />
          </div>
        </section>
      </div>

      {selected && (() => {
        const photo = getGITagPhoto(selected);
        const region = [
          selected.location?.region,
          selected.location?.district,
          selected.location?.state,
        ].filter(Boolean).join(', ') || 'India';

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-3 backdrop-blur-sm sm:p-6"
            onClick={() => setSelected(null)}
            role="presentation"
          >
            <div
              className="relative grid max-h-[94vh] w-full max-w-5xl overflow-y-auto rounded-3xl bg-white shadow-2xl md:grid-cols-[0.85fr_1.15fr]"
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label={selected.name}
            >
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-2xl text-ink shadow-lg transition hover:bg-white focus:outline-none focus:ring-4 focus:ring-terracotta/20"
                aria-label="Close"
              >
                ×
              </button>

              <div className="relative min-h-56 bg-parchment md:min-h-full">
                <ProductImage
                  src={photo.image}
                  alt={photo.alt}
                  frame="h-64 w-full md:h-full md:min-h-[36rem]"
                  w={720}
                  h={900}
                  imgClassName="absolute inset-0"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-ink/10" />
                <div className="absolute inset-x-5 bottom-5 text-white">
                  <StoryImageCredit
                    credit={photo}
                    className="text-[10px] leading-4 text-white/85 [&_a]:underline [&_a:hover]:text-white"
                  />
                </div>
              </div>

              <div className="p-5 sm:p-8 lg:p-10">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-terracotta-dark">
                  {typeEmoji(selected.type)} <span className="ml-1">{selected.type || 'GI tag'}</span>
                </p>
                <h2 className="mt-3 pr-10 text-3xl leading-tight sm:text-4xl">{selected.name}</h2>
                <p className="mt-3 text-sm text-ink-soft">{region}</p>

                {selected.detailLoading && (
                  <div className="mt-8"><Loading /></div>
                )}
                {!selected.detailLoading && selected.detailError && (
                  <div className="mt-8"><ErrorState message={selected.detailError} /></div>
                )}

                {!selected.detailLoading && !selected.detailError && (
                  <div className="mt-7 space-y-7">
                    {selected.description && (
                      <p className="text-sm leading-7 text-ink-soft">{selected.description}</p>
                    )}

                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-2xl bg-cream p-4">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-faint">Craft type</p>
                        <p className="mt-1 font-semibold capitalize text-ink">{selected.type || 'Traditional craft'}</p>
                      </div>
                      <div className="rounded-2xl bg-cream p-4">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-faint">Region</p>
                        <p className="mt-1 font-semibold text-ink">{region}</p>
                      </div>
                    </div>

                    {selected.technique && (
                      <div>
                        <h3 className="text-lg">Distinctive technique</h3>
                        <p className="mt-1 text-sm leading-6 text-ink-soft">{selected.technique}</p>
                      </div>
                    )}
                    {selected.history && (
                      <div>
                        <h3 className="text-lg">A tradition through time</h3>
                        <p className="mt-1 text-sm leading-6 text-ink-soft">{selected.history}</p>
                      </div>
                    )}
                    {selected.significance && (
                      <div>
                        <h3 className="text-lg">Why it matters</h3>
                        <p className="mt-1 text-sm leading-6 text-ink-soft">{selected.significance}</p>
                      </div>
                    )}

                    <div className="border-t border-ink/10 pt-5">
                      <h3 className="text-lg">Artisans carrying it forward</h3>
                      {selected.artisans.length === 0 ? (
                        <p className="mt-2 text-sm text-ink-faint">No linked artisans yet.</p>
                      ) : (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {selected.artisans.map((artisan) => (
                            <Link
                              key={artisan._id}
                              to={`/artisan/${artisan._id}`}
                              onClick={() => setSelected(null)}
                              className="rounded-full border border-ink/10 bg-cream px-4 py-2 text-sm font-medium text-ink-soft transition hover:border-terracotta/30 hover:bg-terracotta-soft"
                            >
                              {artisan.businessName} <span aria-hidden="true">→</span>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="border-t border-ink/10 pt-5">
                      <h3 className="text-lg">Related products</h3>
                      {selected.products.length === 0 ? (
                        <p className="mt-2 text-sm text-ink-faint">
                          No products linked yet.{' '}
                          <Link
                            to="/products"
                            onClick={() => setSelected(null)}
                            className="font-semibold text-terracotta-dark underline underline-offset-2"
                          >
                            Browse all products
                          </Link>
                        </p>
                      ) : (
                        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {selected.products.map((product) => (
                            <Link
                              key={product._id}
                              to={`/product/${product._id}`}
                              onClick={() => setSelected(null)}
                              className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-ink/10 px-3 py-3 text-sm transition hover:border-terracotta/30 hover:bg-cream"
                            >
                              <span className="truncate font-medium text-ink">{product.name}</span>
                              <span className="shrink-0 text-terracotta-dark">{inr(product.price)}</span>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

export default GISearch;
