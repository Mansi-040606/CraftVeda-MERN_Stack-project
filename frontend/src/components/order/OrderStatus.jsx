// WHERE USED: Orders, OrderDetail, CustomerDashboard, ArtisanOrders and
// ArtisanDashboard order tables.
// HOW USED: two pill badges — pass a `status` string, get a colored pill with
// the capitalized label; unknown statuses fall back to a neutral pill.

// Shared status badges for customer-facing order pages.

const ORDER_STATUS_STYLES = {
  pending: 'bg-parchment text-ink-soft',
  confirmed: 'bg-blue-100 text-blue-800',
  processing: 'bg-purple-100 text-purple-800',
  shipped: 'bg-sky-100 text-sky-800',
  delivered: 'bg-green-100 text-green-800',
  cancelled: 'bg-red-100 text-red-800',
};

const PAYMENT_STATUS_STYLES = {
  pending: 'bg-parchment text-ink-soft',
  paid: 'bg-green-100 text-green-800',
  failed: 'bg-red-100 text-red-800',
  refunded: 'bg-gray-100 text-gray-700',
};

const title = (value) => (value ? value.charAt(0).toUpperCase() + value.slice(1) : 'Unknown');

// WHERE USED: everywhere an order's fulfillment state is listed.
// HOW USED: renders ORDER_STATUS_STYLES colors for `status` (pending…cancelled).
export const OrderStatusBadge = ({ status }) => (
  <span
    className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${
      ORDER_STATUS_STYLES[status] || 'bg-parchment text-ink-soft'
    }`}
  >
    {title(status)}
  </span>
);

// WHERE USED: everywhere an order's payment state is listed.
// HOW USED: renders PAYMENT_STATUS_STYLES colors for `status` (pending/paid/failed/refunded).
export const PaymentStatusBadge = ({ status }) => (
  <span
    className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${
      PAYMENT_STATUS_STYLES[status] || 'bg-parchment text-ink-soft'
    }`}
  >
    {title(status)}
  </span>
);
