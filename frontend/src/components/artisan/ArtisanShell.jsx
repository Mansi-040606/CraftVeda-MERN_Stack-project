import { NavLink } from 'react-router-dom';

// WHERE USED: ArtisanDashboard, ArtisanOrders, ArtisanProducts,
// ArtisanProductEdit, ArtisanWorkshops, ArtisanProfileEdit.
// HOW USED: shared artisan page frame — eyebrow + title with an optional
// `actions` slot, a NavLink tab bar, then the page `children`.

const links = [
  { to: '/artisan/dashboard', label: 'Dashboard' },
  { to: '/artisan/products', label: 'My Products' },
  { to: '/artisan/orders', label: 'My Orders' },
  { to: '/artisan/workshops', label: 'My Workshops' },
  { to: '/artisan/profile', label: 'My Profile' },
];

// WHERE USED: the artisan pages listed above.
// HOW USED: renders the title/actions row, nav tabs and `children` in a cream shell.
// Shared layout for the artisan pages (mirrors AdminShell).
export function ArtisanShell({ title, children, actions }) {
  return (
    <div className="min-h-screen bg-cream py-7 sm:py-9">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-terracotta-dark">
              CraftVeda · artisan space
            </p>
            <h1 className="mt-1 font-display text-2xl font-semibold text-ink sm:text-3xl">{title}</h1>
          </div>
          {actions}
        </div>
        <nav aria-label="Artisan navigation" className="mb-7 overflow-x-auto rounded-xl border border-ink/8 bg-white/75 p-1.5 shadow-sm no-scrollbar">
          <div className="flex min-w-max gap-1">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/artisan/dashboard'}
                className={({ isActive }) =>
                  `rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
                    isActive
                      ? 'bg-terracotta text-white shadow-sm'
                      : 'text-ink-soft hover:bg-parchment hover:text-ink'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </div>
        </nav>
        {children}
      </div>
    </div>
  );
}

export default ArtisanShell;
