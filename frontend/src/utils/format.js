// WHERE USED: ProductCard, ProductDetail, ProductGallery-adjacent pages, Cart,
// Checkout, Orders, OrderDetail, Wishlist, Donate, MyBookings, Workshops,
// WorkshopDetail, ArtisanProfile, ArtisanDashboard, ArtisanOrders,
// ArtisanProducts, ArtisanWorkshops, CustomerDashboard, GISearch, Home.
// HOW USED: single named export `inr` — import { inr } from '../../utils/format'
// and call inr(amount) to render an Indian-Rupee formatted price string.

// WHERE USED: all pages/components listed above (one import, many call sites).
// HOW USED: formats a number/nullish value as ₹12,345 using en-IN locale
// grouping; null/undefined/0 become ₹0.
// Indian Rupee formatting, e.g. 12999 -> ₹12,999
export const inr = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;
