import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import adminApi from '../../services/adminApi';
import { toast, errMsg } from '../../components/Toast';
import { AdminShell, Loading, ErrorState, EmptyState } from '../../components/admin/AdminShell';
import { Mandala, Paisley, FloralSprig } from '../../components/artisan/HeritageDecor';
import { OrderStatusBadge } from '../../components/order/OrderStatus';
import ProductImage from '../../components/product/ProductImage';
import DashboardCharts from './DashboardCharts';

const inr = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : '';

const panelTints = [
  { bg: 'bg-moss-soft', text: 'text-moss' },
  { bg: 'bg-clay-red-soft', text: 'text-clay-red' },
  { bg: 'bg-gold-soft', text: 'text-gold-dark' },
];

const cardTints = [
  { bg: 'bg-moss-soft', text: 'text-moss' },
  { bg: 'bg-saffron-soft', text: 'text-saffron-dark' },
  { bg: 'bg-terracotta-soft', text: 'text-terracotta-dark' },
  { bg: 'bg-indigo-soft', text: 'text-indigo' },
  { bg: 'bg-gold-soft', text: 'text-gold-dark' },
  { bg: 'bg-clay-red-soft', text: 'text-clay-red' },
];

// WHERE USED: /admin and /admin/dashboard — admin overview page (App.jsx).
// HOW USED: AdminShell layout, adminApi.stats() for totals, quick links to sub-pages.
function Admin() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async (background = false) => {
    if (!background) {
      setLoading(true);
      setError(null);
    }
    try {
      // QUERY: main — dashboard totals (users/orders/products/revenue) plus recent orders and top products.
      const res = await adminApi.stats();
      setStats(res.data.stats);
      setError(null);
    } catch (err) {
      const message = errMsg(err, 'Failed to load stats');
      setError(message);
      if (!background) toast.error(message);
    } finally {
      if (!background) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const refreshVisibleDashboard = () => {
      if (document.visibilityState === 'visible') load(true);
    };
    const intervalId = window.setInterval(refreshVisibleDashboard, 30000);
    window.addEventListener('focus', refreshVisibleDashboard);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', refreshVisibleDashboard);
    };
  }, [load]);

  const cards = stats
    ? [
        { label: 'Users', value: stats.users, icon: '✦', note: 'Registered accounts' },
        { label: 'Orders', value: stats.orders, icon: '↗', note: 'Placed on CraftVeda' },
        { label: 'Products', value: stats.products, icon: '◇', note: 'In the catalogue' },
        { label: 'Artisans', value: stats.artisans, icon: '✎', note: 'Makers on CraftVeda' },
        { label: 'Donations', value: inr(stats.totalDonations), icon: '♡', note: 'Received to date' },
        { label: 'Revenue', value: inr(stats.revenue), icon: '₹', note: 'From all sales' },
      ]
    : [];

  const quickActions = [
    { label: 'Manage products', detail: 'Keep the catalogue fresh', icon: '◇', to: '/admin/products' },
    {
      label: 'Artisan applications',
      detail: `${stats?.pendingApplications || 0} pending review`,
      icon: '✎',
      to: '/admin/applications',
    },
    { label: 'Manage orders', detail: 'Track fulfilment and payments', icon: '↗', to: '/admin/orders' },
    { label: 'Manage users', detail: 'Accounts, roles and access', icon: '☰', to: '/admin/users' },
  ];

  return (
    <AdminShell title="Admin Dashboard">
      {loading && <Loading />}
      {!loading && error && !stats && (
        <div>
          <ErrorState message={error} />
          <div className="text-center mt-4">
            <button onClick={load} className="px-4 py-2 bg-terracotta text-white rounded-sm text-sm">
              Retry
            </button>
          </div>
        </div>
      )}
      {!loading && error && stats && (
        <p role="alert" className="mb-4 text-sm text-red-700">
          Could not refresh dashboard data: {error}
        </p>
      )}
      {!loading && stats && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
            {cards.map((stat, index) => {
              const tint = cardTints[index % cardTints.length];
              return (
                <div
                  key={stat.label}
                  className={`heritage-panel group relative overflow-hidden p-4 transition duration-200 hover:-translate-y-0.5 hover:shadow-lg ${tint.bg}`}
                >
                  <Mandala
                    className={`pointer-events-none absolute -bottom-8 -right-8 h-24 w-24 opacity-25 ${tint.text}`}
                  />
                  <div className="relative">
                    <div className="flex items-start justify-between gap-3">
                      <span className="text-sm font-medium text-ink-soft">{stat.label}</span>
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-sm font-semibold shadow-sm ${tint.text}`}
                        aria-hidden="true"
                      >
                        {stat.icon}
                      </span>
                    </div>
                    <p className="mt-4 break-words text-2xl font-semibold tracking-tight text-ink">{stat.value}</p>
                    <p className="mt-1 text-xs text-ink-faint">{stat.note}</p>
                  </div>
                </div>
              );
            })}
          </div>

          <DashboardCharts />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            <section className={`heritage-panel group relative flex flex-col overflow-hidden p-5 transition duration-200 hover:-translate-y-0.5 hover:shadow-lg sm:p-6 ${panelTints[0].bg}`}>
              <Mandala className={`pointer-events-none absolute -bottom-12 -right-12 h-40 w-40 opacity-25 ${panelTints[0].text}`} />
              <div className="relative flex flex-1 flex-col">
                <div className="mb-5 flex items-center justify-between gap-4">
                  <div>
                    <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-terracotta-dark">
                      <Paisley className="h-4 w-3.5 text-gold" />
                      Shortcuts
                    </p>
                    <h2 className="mt-1 font-display text-xl font-semibold text-ink">Quick actions</h2>
                  </div>
                  <FloralSprig className="hidden h-10 w-10 text-moss/60 sm:block" />
                </div>
                <div className="grid flex-1 gap-3 sm:grid-cols-2 sm:grid-rows-2">
                  {quickActions.map((action) => (
                    <Link
                      key={action.label}
                      to={action.to}
                      className="group/tile flex items-center gap-3 rounded-lg border border-ink/8 bg-white/70 p-4 transition hover:border-terracotta/30 hover:bg-white"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-lg text-terracotta-dark shadow-sm">
                        {action.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold text-ink">{action.label}</span>
                        <span className="mt-0.5 block text-xs text-ink-faint">{action.detail}</span>
                      </span>
                      <span className="text-ink-faint transition group-hover/tile:translate-x-1 group-hover/tile:text-terracotta-dark" aria-hidden="true">
                        →
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            </section>

            <section className={`heritage-panel group relative overflow-hidden p-5 transition duration-200 hover:-translate-y-0.5 hover:shadow-lg sm:p-6 ${panelTints[1].bg}`}>
              <Mandala className={`pointer-events-none absolute -bottom-12 -right-12 h-40 w-40 opacity-25 ${panelTints[1].text}`} />
              <div className="relative">
                <div className="mb-2 flex items-center justify-between gap-4">
                  <div>
                    <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-terracotta-dark">
                      <Paisley className="h-4 w-3.5 text-gold" />
                      Order activity
                    </p>
                    <h2 className="mt-1 font-display text-xl font-semibold text-ink">Recent orders</h2>
                  </div>
                  <button
                    onClick={load}
                    className="shrink-0 text-sm font-semibold text-terracotta-dark hover:text-ink"
                  >
                    Refresh
                  </button>
                </div>
                <div className="divide-y divide-ink/8">
                  {(stats.recentOrders || []).length === 0 && (
                    <div className="py-4">
                      <EmptyState message="No orders yet" />
                    </div>
                  )}
                  {(stats.recentOrders || []).map((order) => (
                    <div key={order._id} className="flex items-center gap-3 py-4 first:pt-2 sm:gap-4">
                      <span
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white font-display text-sm font-semibold text-terracotta-dark shadow-sm"
                        aria-hidden="true"
                      >
                        {String(order._id).slice(-2).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink">
                          #{String(order._id).slice(-6).toUpperCase()} · {order.user?.name || 'Unknown'}
                        </p>
                        <p className="mt-1 truncate text-xs text-ink-faint">
                          {order.user?.email || '—'} · {formatDate(order.createdAt)}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        <span className="text-sm font-semibold text-ink">{inr(order.total)}</span>
                        <OrderStatusBadge status={order.orderStatus} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>

          <section className={`heritage-panel group relative overflow-hidden p-5 transition duration-200 hover:shadow-lg sm:p-6 ${panelTints[2].bg}`}>
            <Mandala className={`pointer-events-none absolute -bottom-14 -right-14 h-44 w-44 opacity-25 ${panelTints[2].text}`} />
            <div className="relative">
              <div className="mb-5 flex items-end justify-between gap-4">
                <div>
                  <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-terracotta-dark">
                    <Paisley className="h-4 w-3.5 text-gold" />
                    Catalogue
                  </p>
                  <h2 className="mt-1 font-display text-xl font-semibold text-ink">Latest products</h2>
                </div>
                <Link
                  to="/admin/products"
                  className="shrink-0 text-sm font-semibold text-terracotta-dark hover:text-ink"
                >
                  All products →
                </Link>
              </div>
              {(stats.topProducts || []).length === 0 ? (
                <EmptyState message="No products yet" />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                  {(stats.topProducts || []).map((product) => (
                    <Link
                      key={product._id}
                      to="/admin/products"
                      className="group/tile overflow-hidden rounded-lg border border-ink/8 bg-white/70 transition hover:border-terracotta/30 hover:bg-white"
                    >
                      <ProductImage
                        src={product.images?.[0]}
                        alt={product.name}
                        frame="h-28 w-full"
                        preset="thumb_140"
                      />
                      <div className="p-3">
                        <p className="line-clamp-2 text-sm font-semibold text-ink">{product.name}</p>
                        <p className="mt-1 text-xs text-ink-faint">
                          {inr(product.price)} · stock {product.stock}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </AdminShell>
  );
}

export default Admin;
