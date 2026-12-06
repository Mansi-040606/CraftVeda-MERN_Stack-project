import { NavLink } from 'react-router-dom';

// WHERE USED: pages/Admin/* (Dashboard, Orders, Users, Products, Applications,
// Workshops, Donations, GI Tags, Stories, Reviews); Loading/ErrorState/EmptyState
// are also reused by artisan pages and public pages.
// HOW USED: shared admin UI kit — layout shell, loading/error/empty cards and
// a Prev/Next pager for list pages.

const links = [
  { to: '/admin/dashboard', label: 'Dashboard' },
  { to: '/admin/orders', label: 'Orders' },
  { to: '/admin/users', label: 'Users' },
  { to: '/admin/products', label: 'Products' },
  { to: '/admin/applications', label: 'Applications' },
  { to: '/admin/workshops', label: 'Workshops' },
  { to: '/admin/donations', label: 'Donations' },
  { to: '/admin/gi-tags', label: 'GI Tags' },
  { to: '/admin/stories', label: 'Craft Stories' },
  { to: '/admin/reviews', label: 'Reviews' },
];

// WHERE USED: every Admin page as its outer frame.
// HOW USED: page H1 from `title`, a NavLink tab bar of admin sections, then `children`.
export function AdminShell({ title, children }) {
  return (
    <div className="min-h-screen bg-cream py-6">
      <div className="max-w-7xl mx-auto px-4">
        <h1 className="text-2xl font-bold text-ink mb-4">{title}</h1>
        <nav className="flex flex-wrap gap-2 mb-6">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                `px-3 py-2 rounded-sm text-sm font-medium transition ${
                  isActive ? 'bg-terracotta text-white' : 'bg-white text-ink-soft hover:bg-linen'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
        {children}
      </div>
    </div>
  );
}

// WHERE USED: loading branches of Admin, Artisan, Home, Workshops, GISearch,
// MyBookings, Donate, VerifyCertificate and other page fetches.
// HOW USED: centered "Loading..." card while a request is in flight.
export function Loading() {
  return (
    <div className="bg-white rounded-sm border border-ink/10 p-10 text-center text-terracotta-dark">
      Loading...
    </div>
  );
}

// WHERE USED: catch blocks of page fetches across admin, artisan and public pages.
// HOW USED: red error card showing `message` (default "Failed to load data").
export function ErrorState({ message }) {
  return (
    <div className="bg-white rounded-sm border border-ink/10 p-10 text-center">
      <p className="text-red-600 font-medium mb-4">{message || 'Failed to load data'}</p>
    </div>
  );
}

// WHERE USED: list pages after a successful but empty fetch (Admin, Artisan,
// Home, Workshops, Donate, MyBookings).
// HOW USED: neutral card showing `message`.
export function EmptyState({ message = 'No records found' }) {
  return (
    <div className="bg-white rounded-sm border border-ink/10 p-10 text-center text-ink-soft">
      {message}
    </div>
  );
}

// WHERE USED: Admin Orders/Users/Products/Stories/Workshops/GI Tags/Donations/
// Reviews, Artisan Orders/Products, GISearch, Workshops.
// HOW USED: Prev/Next buttons calling onChange(page ± 1); returns null when
// there is only one page.
export function Pager({ page, pages, onChange }) {
  if (!pages || pages <= 1) return null;
  return (
    <div className="flex items-center gap-4 mt-4 justify-center text-sm">
      <button
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
        className="px-3 py-1 rounded bg-white shadow disabled:opacity-40 text-ink-soft"
      >
        Prev
      </button>
      <span className="text-terracotta-dark">
        Page {page} of {pages}
      </span>
      <button
        onClick={() => onChange(page + 1)}
        disabled={page >= pages}
        className="px-3 py-1 rounded bg-white shadow disabled:opacity-40 text-ink-soft"
      >
        Next
      </button>
    </div>
  );
}

export default AdminShell;
