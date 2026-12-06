import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { artisanApplicationService } from '../../services/artisanApplicationService';
import { orderService } from '../../services/orderService';
import { donationService } from '../../services/donationService';
import { OrderStatusBadge, PaymentStatusBadge } from '../../components/order/OrderStatus';
import ProductImage from '../../components/product/ProductImage';
import { inr } from '../../utils/format';

// WHERE USED: /customer/dashboard — protected CUSTOMER route in App.jsx
// (post-login landing for customers).
// HOW USED: greets via AuthContext, pulls cartCount/wishlist from CartContext,
// and on mount loads artisan-application status, recent orders and donation
// totals (artisanApplicationService/orderService/donationService) to render
// stat cards, recent orders and shortcut links.

const formatDate = (value) =>
  new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

// WHERE USED: "Make your next move" sidebar inside CustomerDashboard.
// HOW USED: static links to /products, /artisans, /workshops, /my-bookings
// and /become-artisan.
const shortcuts = [
  { title: 'Find your next favourite', detail: 'Browse handmade pieces', icon: '◇', to: '/products' },
  { title: 'Meet the makers', detail: 'Discover artisan stories', icon: '✳', to: '/artisans' },
  { title: 'Learn a new craft', detail: 'Explore hands-on workshops', icon: '⌁', to: '/workshops' },
  { title: 'Track your bookings', detail: 'See upcoming sessions', icon: '↗', to: '/my-bookings' },
  { title: 'Artisan application', detail: 'Apply or check your application status', icon: '✦', to: '/become-artisan' },
];

const CustomerDashboard = () => {
  const { user } = useAuth();
  const { cartCount, wishlist } = useCart();

  const [applicationStatus, setApplicationStatus] = useState(null);
  const [orders, setOrders] = useState([]);
  const [ordersTotal, setOrdersTotal] = useState(0);
  const [donationsCount, setDonationsCount] = useState(0);
  const [donationsAmount, setDonationsAmount] = useState(0);
  const [loading, setLoading] = useState(true);

  // HOW USED: on mount — loads the three dashboard data sources in parallel
  // (allSettled so one failure never blanks the page) with a cancellation guard.
  useEffect(() => {
    let active = true;
    const loadDashboard = async () => {
      setLoading(true);
      const [appRes, ordersRes, donationsRes] = await Promise.allSettled([
        // QUERY: main — customer's artisan application, if any, for the status card.
        artisanApplicationService.getMyApplication(),
        // QUERY: main — latest 5 orders for the "Recent orders" list.
        orderService.getAll({ page: 1, limit: 5 }),
        // QUERY: main — this customer's donation count and completed total.
        donationService.getMine(),
      ]);

      if (!active) return;

      if (appRes.status === 'fulfilled' && appRes.value.data?.success) {
        setApplicationStatus(appRes.value.data.application?.status || null);
      }
      if (ordersRes.status === 'fulfilled' && ordersRes.value.data?.success) {
        setOrders(ordersRes.value.data.orders || []);
        setOrdersTotal(ordersRes.value.data.total ?? (ordersRes.value.data.orders || []).length);
      }
      if (donationsRes.status === 'fulfilled' && donationsRes.value.data?.success) {
        setDonationsCount(donationsRes.value.data.total ?? 0);
        setDonationsAmount(donationsRes.value.data.completedTotal ?? 0);
      }
      setLoading(false);
    };

    loadDashboard();
    return () => { active = false; };
  }, []);

  // HOW USED: four headline stat cards — order/wishlist/cart/donation numbers
  // linking to their respective pages.
  const stats = [
    { label: 'Orders placed', value: ordersTotal, note: 'Your purchases', icon: '□', to: '/orders' },
    { label: 'Saved pieces', value: wishlist.length, note: 'Waiting in your wishlist', icon: '♡', to: '/wishlist' },
    { label: 'In your cart', value: cartCount, note: 'Ready when you are', icon: '⌑', to: '/cart' },
    {
      label: 'Crafts supported',
      value: donationsCount,
      note: donationsAmount > 0 ? `${inr(donationsAmount)} contributed` : 'Your giving journey',
      icon: '✦',
      to: '/donate',
    },
  ];

  // HOW USED: colour tone for the artisan-application badge by PENDING/APPROVED/REJECTED.
  const applicationTone = {
    PENDING: 'bg-saffron-soft text-saffron-dark',
    APPROVED: 'bg-moss-soft text-moss',
    REJECTED: 'bg-clay-red-soft text-clay-red',
  }[applicationStatus] || 'bg-parchment text-ink-soft';

  // HOW USED: message text shown under the application badge (empty when no application).
  const applicationMessage = {
    PENDING: 'Your application is being reviewed. We will update you when there is news.',
    APPROVED: 'Your artisan profile is ready. Start sharing your craft with the community.',
    REJECTED: 'Your application was not approved this time. You can update your details and apply again.',
  }[applicationStatus];

  return (
    <div className="min-h-screen bg-cream pb-12">
      <div className="mx-auto max-w-7xl px-4 pt-7 sm:pt-10">
        <section className="relative isolate min-h-[310px] overflow-hidden rounded-2xl bg-ink shadow-xl shadow-ink/10 sm:min-h-[350px]">
          <div className="absolute inset-0 md:left-[42%]">
            <img
              src="/images/stories/blue-pottery.jpg"
              alt="Artisans and visitors exploring blue pottery"
              className="h-full w-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/65 to-transparent md:via-ink/30" />
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-ink/55 via-transparent to-transparent" />
          <div className="relative flex min-h-[310px] items-end px-6 py-7 sm:min-h-[350px] sm:px-10 sm:py-10 md:items-center">
            <div className="max-w-2xl">
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.24em] text-saffron">
                A little more handmade
              </p>
              <h1 className="max-w-xl text-3xl font-semibold leading-tight text-white sm:text-4xl lg:text-5xl">
                Welcome, {user?.name?.split(' ')[0] || 'craft lover'}.
              </h1>
              <p className="mt-3 max-w-lg text-sm leading-6 text-white/80 sm:text-base">
                Every piece has a maker, a place, and a story. Find something meaningful today.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  to="/products"
                  className="rounded-sm bg-saffron px-5 py-3 text-sm font-semibold text-ink transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  Explore handmade
                </Link>
                <Link
                  to="/orders"
                  className="rounded-sm border border-white/40 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  View my orders
                </Link>
              </div>
            </div>
          </div>
          <span className="absolute right-6 top-6 hidden rounded-full border border-white/20 bg-ink/35 px-4 py-2 text-xs font-medium text-white backdrop-blur sm:inline-flex">
            Your CraftVeda space
          </span>
        </section>

        <section aria-label="Your CraftVeda activity" className="relative z-10 -mt-5 mb-9 grid grid-cols-2 gap-3 px-2 sm:grid-cols-4 sm:px-4">
          {stats.map((stat, index) => (
            <Link
              key={stat.label}
              to={stat.to}
              className="group rounded-xl border border-ink/8 bg-white p-4 shadow-lg shadow-ink/5 transition duration-200 hover:-translate-y-1 hover:border-terracotta/30 hover:shadow-xl sm:p-5"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-faint sm:text-sm">
                  {stat.label}
                </span>
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg ${
                    index % 2 === 0 ? 'bg-terracotta-soft text-terracotta-dark' : 'bg-saffron-soft text-saffron-dark'
                  }`}
                  aria-hidden="true"
                >
                  {stat.icon}
                </span>
              </div>
              <p className="mt-3 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                {loading ? <span className="inline-block h-8 w-12 animate-pulse rounded bg-linen align-middle" /> : stat.value}
              </p>
              <p className="mt-1 text-xs text-ink-faint">{stat.note}</p>
            </Link>
          ))}
        </section>

        <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_0.8fr]">
          <section className="rounded-xl border border-ink/8 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-terracotta-dark">Your purchases</p>
                <h2 className="mt-1 text-xl font-semibold text-ink">Recent orders</h2>
              </div>
              <Link to="/orders" className="shrink-0 text-sm font-semibold text-terracotta-dark hover:underline">
                View all{ordersTotal ? ` (${ordersTotal})` : ''} →
              </Link>
            </div>

            {loading ? (
              <div className="space-y-3" aria-label="Loading recent orders">
                {[1, 2, 3].map((item) => (
                  <div key={item} className="flex items-center gap-4 rounded-lg bg-cream/70 p-3">
                    <div className="h-14 w-14 animate-pulse rounded-lg bg-linen" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 w-1/3 animate-pulse rounded bg-linen" />
                      <div className="h-3 w-1/2 animate-pulse rounded bg-linen" />
                    </div>
                  </div>
                ))}
              </div>
            ) : orders.length === 0 ? (
              <div className="rounded-xl bg-cream/80 px-5 py-10 text-center">
                <span className="text-3xl text-terracotta-dark" aria-hidden="true">◇</span>
                <h3 className="mt-3 font-semibold text-ink">Your first handmade find is waiting</h3>
                <p className="mx-auto mt-1 max-w-sm text-sm text-ink-faint">
                  Browse work made by independent artisans and bring a little craft into your home.
                </p>
                <Link
                  to="/products"
                  className="mt-5 inline-flex rounded-sm bg-terracotta px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-terracotta-dark"
                >
                  Browse the collection
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-ink/8">
                {orders.map((order) => {
                  const firstItem = order.items?.[0];
                  const itemNames = order.items?.slice(0, 2).map((item) => item.product?.name).filter(Boolean);
                  return (
                    <article key={order._id} className="flex items-center gap-3 py-4 first:pt-0 last:pb-0 sm:gap-4">
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-parchment sm:h-16 sm:w-16">
                        <ProductImage
                          src={firstItem?.product?.images?.[0]}
                          alt={firstItem?.product?.name || 'Handcrafted item'}
                          frame="h-full w-full"
                          preset="thumb_140"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <Link
                          to={`/order/${order._id}`}
                          className="block truncate text-sm font-semibold text-ink hover:text-terracotta-dark"
                        >
                          Order #{String(order._id).slice(-6).toUpperCase()}
                        </Link>
                        <p className="mt-1 truncate text-xs text-ink-faint">
                          {itemNames?.join(', ') || `${(order.items || []).length} item${order.items?.length === 1 ? '' : 's'}`}
                          {' · '}{formatDate(order.createdAt)}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <OrderStatusBadge status={order.orderStatus} />
                          <PaymentStatusBadge status={order.paymentStatus} />
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-semibold text-ink">{inr(order.total)}</p>
                        <Link to={`/order/${order._id}`} className="mt-1 inline-block text-xs font-semibold text-terracotta-dark hover:underline">
                          Details →
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <div className="space-y-6">
            <section className="rounded-xl border border-ink/8 bg-white p-5 shadow-sm sm:p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-terracotta-dark">Explore CraftVeda</p>
              <h2 className="mt-1 text-xl font-semibold text-ink">Make your next move</h2>
              <div className="mt-4 space-y-2">
                {shortcuts.map((shortcut) => (
                  <Link
                    key={shortcut.title}
                    to={shortcut.to}
                    className="group flex items-center gap-3 rounded-lg px-3 py-3 transition hover:bg-cream"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-terracotta-soft text-lg text-terracotta-dark">
                      {shortcut.icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-ink">{shortcut.title}</span>
                      <span className="mt-0.5 block text-xs text-ink-faint">{shortcut.detail}</span>
                    </span>
                    <span className="text-ink-faint transition group-hover:translate-x-1 group-hover:text-terracotta-dark" aria-hidden="true">
                      →
                    </span>
                  </Link>
                ))}
              </div>
            </section>

            <section className="overflow-hidden rounded-xl bg-gradient-to-br from-terracotta to-terracotta-dark p-5 text-white shadow-lg shadow-terracotta/15 sm:p-6">
              <span className="text-2xl text-saffron" aria-hidden="true">✦</span>
              <h2 className="mt-3 text-xl font-semibold text-white">Your craft could be someone’s favourite.</h2>
              <p className="mt-2 text-sm leading-6 text-white/80">
                Share your work, your process, and the story behind every handmade piece.
              </p>
              {applicationStatus ? (
                <div className="mt-5 rounded-lg border border-white/15 bg-white/10 p-4">
                  <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${applicationTone}`}>
                    Application {applicationStatus.toLowerCase()}
                  </span>
                  <p className="mt-3 text-sm leading-5 text-white/85">{applicationMessage}</p>
                  {applicationStatus === 'REJECTED' && (
                    <Link to="/become-artisan" className="mt-3 inline-flex text-sm font-semibold text-saffron hover:text-white">
                      Update and apply again →
                    </Link>
                  )}
                  {applicationStatus === 'APPROVED' && (
                    <Link to="/artisan/dashboard" className="mt-3 inline-flex text-sm font-semibold text-saffron hover:text-white">
                      Open artisan studio →
                    </Link>
                  )}
                </div>
              ) : (
                <Link
                  to="/become-artisan"
                  className="mt-5 inline-flex rounded-sm bg-saffron px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-white"
                >
                  Become an artisan
                </Link>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CustomerDashboard;
