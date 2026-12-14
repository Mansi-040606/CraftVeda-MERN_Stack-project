import { Link, NavLink } from 'react-router-dom';
import { LogoMark, Wordmark } from '../common/Logo';
import {
  Mandala,
  Rangoli,
  Paisley,
  PalaceSilhouette,
  NavIcon,
} from './HeritageDecor';

// WHERE USED: ArtisanDashboard, ArtisanOrders, ArtisanProducts,
// ArtisanProductEdit, ArtisanWorkshops, ArtisanProfileEdit.
// HOW USED: shared artisan page frame — forest-green heritage sidebar with
// NavIcon links, a cream stage with rangoli/mandala decorations, then the
// page header (eyebrow + title + optional `actions` slot), a mobile tab bar
// for small screens and the page `children`.

const links = [
  { to: '/artisan/dashboard', label: 'Dashboard', icon: 'dashboard' },
  { to: '/artisan/products', label: 'My Products', icon: 'products' },
  { to: '/artisan/orders', label: 'My Orders', icon: 'orders' },
  { to: '/artisan/workshops', label: 'My Workshops', icon: 'workshops' },
  { to: '/artisan/profile', label: 'My Profile', icon: 'profile' },
];

// WHERE USED: the artisan pages listed above.
// HOW USED: renders the heritage sidebar, title/actions row, mobile tabs
// and `children`.
// Shared layout for the artisan pages (mirrors AdminShell).
export function ArtisanShell({ title, children, actions }) {
  return (
    <div className="heritage-page-pattern relative min-h-screen bg-cream">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 select-none overflow-hidden"
      >
        <Mandala className="absolute -right-28 -top-32 h-[440px] w-[440px] text-terracotta/10" />
        <Rangoli className="absolute -left-32 bottom-24 h-[380px] w-[380px] text-forest/10" />
        <Paisley className="absolute right-8 top-[46%] h-36 w-28 text-gold/20" />
        <Paisley className="absolute left-1/2 top-10 h-24 w-20 -scale-x-100 text-terracotta/10" />
      </div>

      <div className="relative z-10 flex">
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 lg:block">
          <div className="heritage-blockprint relative flex h-full flex-col overflow-hidden rounded-br-3xl bg-forest text-white shadow-lg shadow-forest/20">
            <Link to="/" className="flex items-center gap-2.5 px-5 pb-5 pt-6">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cream shadow-sm">
                <LogoMark className="h-6 w-6" decorative />
              </span>
              <span className="flex min-w-0 flex-col leading-none">
                <Wordmark className="text-lg" tone="light" />
                <span className="mt-1.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-linen/75">
                  Create · Preserve · Inspire
                </span>
              </span>
            </Link>

            <div className="mx-5 h-px bg-gradient-to-r from-gold/70 via-gold/25 to-transparent" />

            <nav aria-label="Artisan navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-4 no-scrollbar">
              {links.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.to === '/artisan/dashboard'}
                  className={({ isActive }) =>
                    `relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                      isActive
                        ? 'bg-white/12 text-white shadow-sm'
                        : 'text-white/75 hover:bg-white/10 hover:text-white'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-gold"
                        />
                      )}
                      <NavIcon
                        name={link.icon}
                        className={`h-5 w-5 shrink-0 ${isActive ? 'text-gold' : 'text-linen/70'}`}
                      />
                      <span>{link.label}</span>
                    </>
                  )}
                </NavLink>
              ))}
            </nav>

            <div className="relative shrink-0 px-4 pb-4 pt-4">
              <PalaceSilhouette className="w-full text-gold/60" cutout="#1E4630" />
            </div>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <div className="mx-auto w-full max-w-[1760px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.24em] text-terracotta-dark">
                  <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rotate-45 bg-gold" />
                  CraftVeda · artisan space
                  <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rotate-45 bg-gold" />
                </p>
                <h1 className="mt-1 font-display text-2xl font-semibold text-ink sm:text-3xl">
                  {title}
                </h1>
              </div>
              {actions}
            </div>

            <nav
              aria-label="Artisan navigation"
              className="mb-7 overflow-x-auto rounded-xl border border-ink/8 bg-white/75 p-1.5 shadow-sm no-scrollbar lg:hidden"
            >
              <div className="flex min-w-max gap-1">
                {links.map((link) => (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    end={link.to === '/artisan/dashboard'}
                    className={({ isActive }) =>
                      `flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
                        isActive
                          ? 'bg-terracotta text-white shadow-sm'
                          : 'text-ink-soft hover:bg-parchment hover:text-ink'
                      }`
                    }
                  >
                    <NavIcon name={link.icon} className="h-4 w-4" />
                    {link.label}
                  </NavLink>
                ))}
              </div>
            </nav>

            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

export default ArtisanShell;
