import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { artisanService } from '../../services/artisanService';
import { toast, errMsg } from '../../components/Toast';
import { OrderStatusBadge } from '../../components/order/OrderStatus';
import { Loading, ErrorState, EmptyState } from '../../components/admin/AdminShell';
import ArtisanShell from '../../components/artisan/ArtisanShell';
import { Mandala, Paisley, FloralSprig } from '../../components/artisan/HeritageDecor';
import ProductImage from '../../components/product/ProductImage';
import { inr } from '../../utils/format';

// WHERE USED: /artisan/dashboard — protected artisan home route in App.jsx.
// HOW USED: reads useAuth for the greeting, loads stats via artisanService.myStats()
// and renders ArtisanShell with stat cards, quick-action links and recent orders.

// UI: Protected /artisan/dashboard page.
// Calls /api/artisans/me/stats, built by countDocuments() and aggregate() queries
// for products, orders, items sold and revenue of the logged-in artisan.
const formatDate = (value) =>
  new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

// WHERE USED: "Studio shortcuts" grid inside ArtisanDashboard.
// HOW USED: static link list to /artisan/products, /artisan/orders,
// /artisan/workshops and /artisan/profile.
const quickActions = [
  { label: 'Manage products', detail: 'Keep your catalogue fresh', icon: '◇', to: '/artisan/products' },
  { label: 'View orders', detail: 'See what customers bought', icon: '↗', to: '/artisan/orders' },
  { label: 'Host a workshop', detail: 'Share your craft in person', icon: '✳', to: '/artisan/workshops' },
  { label: 'Edit your profile', detail: 'Tell your artisan story', icon: '✎', to: '/artisan/profile' },
];

// WHERE USED: stat cards and shortcut tiles below.
// HOW USED: rotating heritage tints so neighbouring cards never share a colour.
// Soft heritage tints cycled across the stat cards; `bg` paints the card and
// `text` colours the white icon chip and the card's mandala watermark.
const cardTints = [
  { bg: 'bg-moss-soft', text: 'text-moss' },
  { bg: 'bg-saffron-soft', text: 'text-saffron-dark' },
  { bg: 'bg-terracotta-soft', text: 'text-terracotta-dark' },
  { bg: 'bg-indigo-soft', text: 'text-indigo' },
  { bg: 'bg-gold-soft', text: 'text-gold-dark' },
  { bg: 'bg-clay-red-soft', text: 'text-clay-red' },
  { bg: 'bg-forest-soft', text: 'text-forest' },
];

const ArtisanDashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // WHERE USED: mount effect and the "Try again" retry button.
  // HOW USED: fetches the artisan's dashboard numbers and maps them to the
  // stat cards, recent orders and top-products sections below.
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // QUERY: main — aggregate stats (products, orders, revenue, rating) for the logged-in artisan.
      const res = await artisanService.myStats();
      setStats(res.data.stats);
    } catch (err) {
      const message = errMsg(err, 'Failed to load your dashboard');
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const cards = stats
    ? [
        { label: 'Products listed', value: stats.totalProducts, icon: '◇', note: 'In your catalogue', to: '/artisan/products' },
        { label: 'Active products', value: stats.activeProducts, icon: '✓', note: 'Visible in your shop', to: '/artisan/products' },
        { label: 'Low stock', value: stats.lowStockProducts, icon: '!', note: `At or below ${stats.lowStockThreshold}`, to: '/artisan/products' },
        { label: 'Orders', value: stats.totalOrders, icon: '↗', note: 'Including your products', to: '/artisan/orders' },
        { label: 'Items sold', value: stats.itemsSold, icon: '✦', note: 'Across your catalogue' },
        { label: 'Revenue', value: inr(stats.revenue), icon: '₹', note: 'From your items' },
        {
          label: 'Shop rating',
          value: stats.averageRating > 0 ? `${Number(stats.averageRating).toFixed(1)} / 5` : 'New',
          icon: '★',
          note: `${stats.reviewCount} customer reviews`,
          wide: true,
        },
      ]
    : [];

  return (
    <ArtisanShell
      title="Artisan studio"
      actions={
        <span
          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${
            stats?.isVerified
              ? 'border-moss/30 bg-moss-soft text-moss'
              : 'border-saffron/40 bg-saffron-soft text-saffron-dark'
          }`}
        >
          <span className="h-2 w-2 rounded-full bg-current" aria-hidden="true" />
          {stats ? (stats.isVerified ? 'Verified artisan' : 'Verification pending') : 'Loading status'}
        </span>
      }
    >
      <section className="ornament-frame relative isolate mb-7 min-h-[300px] overflow-hidden rounded-2xl border border-gold/40 bg-ink shadow-xl shadow-ink/10 sm:min-h-[330px]">
        <img
          src="/images/workshops/block-printing.jpg"
          alt="An artisan carefully block-printing a textile"
          className="absolute inset-0 h-full w-full object-cover object-[center_42%]"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#24150f] via-[#24150f]/90 to-[#24150f]/15" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#24150f]/55 via-transparent to-transparent" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <Paisley className="absolute -left-4 top-4 h-28 w-24 text-gold/35" />
          <Mandala className="absolute -bottom-24 -right-16 h-64 w-64 text-gold/20" />
        </div>
        <div className="relative flex min-h-[300px] items-end px-6 py-7 sm:min-h-[330px] sm:items-center sm:px-10 sm:py-10">
          <div className="max-w-2xl">
            <p className="mb-3 flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.24em] text-saffron">
              <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rotate-45 bg-gold" />
              Your craft, your business
              <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rotate-45 bg-gold" />
            </p>
            <h2 className="max-w-xl text-3xl font-semibold leading-tight text-white sm:text-4xl lg:text-5xl">
              Welcome back, {user?.name?.split(' ')[0] || 'artisan'}.
            </h2>
            <p className="mt-3 max-w-lg text-sm leading-6 text-white/80 sm:text-base">
              Your hands carry a tradition. Give your latest work a place to shine.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/artisan/products"
                className="rounded-sm bg-saffron px-5 py-3 text-sm font-semibold text-ink transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Manage your products
              </Link>
              <Link
                to="/artisan/profile"
                className="rounded-sm border border-white/40 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Tell your story
              </Link>
            </div>
          </div>
        </div>
        <span className="absolute right-6 top-6 hidden rounded-full border border-gold/40 bg-ink/40 px-4 py-2 text-xs font-medium text-white backdrop-blur sm:inline-flex">
          CraftVeda artisan space
        </span>
      </section>

      {loading && <div className="mb-7"><Loading /></div>}

      {!loading && error && (
        <div className="mb-7">
          <ErrorState message={error} />
          <div className="mt-4 text-center">
            <button
              onClick={load}
              className="rounded-sm bg-terracotta px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-terracotta-dark"
            >
              Try again
            </button>
          </div>
        </div>
      )}

      {!loading && !error && stats && (
        <>
          <section aria-label="Shop performance" className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {cards.map((stat, index) => {
              const tint = cardTints[index % cardTints.length];
              const content = (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-sm font-medium text-ink-soft">{stat.label}</span>
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-sm font-semibold shadow-sm ${tint.text}`}
                      aria-hidden="true"
                    >
                      {stat.icon}
                    </span>
                  </div>
                  <p className="mt-4 break-words text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                    {stat.value}
                  </p>
                  <p className="mt-1 text-xs text-ink-faint">{stat.note}</p>
                </>
              );

              const frame = `heritage-panel group relative overflow-hidden p-4 transition duration-200 hover:-translate-y-0.5 hover:shadow-lg sm:p-5 ${tint.bg} ${stat.wide ? 'col-span-2' : ''}`;

              return stat.to ? (
                <Link key={stat.label} to={stat.to} className={frame}>
                  <Mandala
                    className={`pointer-events-none absolute -bottom-8 -right-8 h-24 w-24 opacity-25 ${tint.text}`}
                  />
                  <div className="relative">
                    {content}
                    <span className="mt-4 block text-xs font-semibold text-terracotta-dark opacity-0 transition group-hover:opacity-100">
                      View details →
                    </span>
                  </div>
                </Link>
              ) : (
                <div key={stat.label} className={frame}>
                  <Mandala
                    className={`pointer-events-none absolute -bottom-8 -right-8 h-24 w-24 opacity-25 ${tint.text}`}
                  />
                  <div className="relative">{content}</div>
                </div>
              );
            })}
          </section>

          <section className="mb-8 grid gap-6 lg:grid-cols-[1.4fr_0.8fr]">
            <div className="heritage-panel p-5 sm:p-6">
              <div className="mb-5 flex items-center justify-between gap-4">
                <div>
                  <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-terracotta-dark">
                    <Paisley className="h-4 w-3.5 text-gold" />
                    Keep things moving
                  </p>
                  <h2 className="mt-1 text-xl font-semibold text-ink">Studio shortcuts</h2>
                </div>
                <FloralSprig className="hidden h-10 w-10 text-moss/60 sm:block" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {quickActions.map((action) => (
                  <Link
                    key={action.label}
                    to={action.to}
                    className="group flex items-center gap-3 rounded-lg border border-ink/8 bg-cream/70 p-4 transition hover:border-terracotta/30 hover:bg-terracotta-soft/50"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-lg text-terracotta-dark shadow-sm">
                      {action.icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-ink">{action.label}</span>
                      <span className="mt-0.5 block text-xs text-ink-faint">{action.detail}</span>
                    </span>
                    <span className="text-ink-faint transition group-hover:translate-x-1 group-hover:text-terracotta-dark" aria-hidden="true">
                      →
                    </span>
                  </Link>
                ))}
              </div>
            </div>

            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-forest to-forest-dark p-5 text-white shadow-lg shadow-forest/20 sm:p-6">
              <div aria-hidden="true" className="heritage-blockprint pointer-events-none absolute inset-0" />
              <Mandala className="pointer-events-none absolute -bottom-14 -right-14 h-48 w-48 text-gold/25" />
              <div className="relative">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-linen/80">Your shop at a glance</p>
                <h2 className="mt-2 text-xl font-semibold text-white">Small steps, lasting craft.</h2>
                <div className="mt-6 space-y-4">
                  <div className="flex items-center justify-between gap-4 border-b border-white/15 pb-3">
                    <span className="text-sm text-white/75">Active listings</span>
                    <span className="font-semibold">{stats.activeProducts} <span className="text-white/60">/ {stats.totalProducts}</span></span>
                  </div>
                  <div className="flex items-center justify-between gap-4 border-b border-white/15 pb-3">
                    <span className="text-sm text-white/75">Customer rating</span>
                    <span className="font-semibold">{stats.averageRating > 0 ? `${Number(stats.averageRating).toFixed(1)} ★` : 'Not rated yet'}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-sm text-white/75">Inventory alerts</span>
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${stats.lowStockProducts ? 'bg-saffron text-ink' : 'bg-white/15 text-white'}`}>
                      {stats.lowStockProducts ? `${stats.lowStockProducts} to review` : 'All in good shape'}
                    </span>
                  </div>
                </div>
                {stats.lowStockProducts > 0 && (
                  <Link to="/artisan/products" className="mt-6 inline-flex text-sm font-semibold text-saffron hover:text-white">
                    Review low-stock items →
                  </Link>
                )}
              </div>
            </div>
          </section>

          <section className="mb-8 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
            <div className="heritage-panel p-5 sm:p-6">
              <div className="mb-5 flex items-end justify-between gap-4">
                <div>
                  <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-terracotta-dark">
                    <Paisley className="h-4 w-3.5 text-gold" />
                    Customer activity
                  </p>
                  <h2 className="mt-1 text-xl font-semibold text-ink">Recent orders</h2>
                </div>
                <Link to="/artisan/orders" className="shrink-0 text-sm font-semibold text-terracotta-dark hover:underline">
                  All orders →
                </Link>
              </div>
              {!stats.recentOrders?.length ? (
                <EmptyState message="Your next customer could be just around the corner. Keep your shop up to date." />
              ) : (
                <div className="divide-y divide-ink/8">
                  {stats.recentOrders.map((order) => {
                    const firstItem = order.items?.[0];
                    return (
                      <div key={order._id} className="flex items-center gap-3 py-4 first:pt-0 last:pb-0 sm:gap-4">
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-gold/30 bg-parchment">
                          <ProductImage
                            src={firstItem?.product?.images?.[0]}
                            alt={firstItem?.product?.name || 'Handcrafted item'}
                            frame="h-full w-full"
                            preset="thumb_140"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-ink">
                            #{String(order._id).slice(-6).toUpperCase()} · {order.customer?.name || 'Customer'}
                          </p>
                          <p className="mt-1 text-xs text-ink-faint">
                            {formatDate(order.createdAt)} · {order.itemCount} item{order.itemCount === 1 ? '' : 's'} · {inr(order.itemsTotal)}
                          </p>
                        </div>
                        <OrderStatusBadge status={order.orderStatus} />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="heritage-panel p-5 sm:p-6">
              <div className="mb-5">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-terracotta-dark">
                  <Paisley className="h-4 w-3.5 text-gold" />
                  Customer favourites
                </p>
                <h2 className="mt-1 text-xl font-semibold text-ink">Top products</h2>
              </div>
              {!stats.topSelling?.length ? (
                <EmptyState message="Products that find a home will appear here." />
              ) : (
                <div className="space-y-3">
                  {stats.topSelling.map((row) => (
                    <Link
                      key={row.product._id}
                      to={`/artisan/products/${row.product._id}/edit`}
                      className="group flex items-center gap-3 rounded-lg border border-ink/8 bg-cream/70 p-3 transition hover:bg-terracotta-soft/50"
                    >
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-gold/30 bg-parchment">
                        <ProductImage
                          src={row.product.images?.[0]}
                          alt={row.product.name}
                          frame="h-full w-full"
                          preset="thumb_140"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink">{row.product.name}</p>
                        <p className="mt-1 text-xs text-ink-faint">{row.quantity} sold · {inr(row.revenue)}</p>
                      </div>
                      <span className="text-ink-faint transition group-hover:translate-x-1 group-hover:text-terracotta-dark" aria-hidden="true">
                        →
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </ArtisanShell>
  );
};

export default ArtisanDashboard;
