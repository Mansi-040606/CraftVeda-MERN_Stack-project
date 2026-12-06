import api from './api';

// WHERE USED: Orders, OrderDetail, Checkout, CustomerDashboard pages.
// HOW USED: axios wrappers for order CRUD plus Razorpay create/verify helpers.
export const orderService = {
  // QUERY: main — customer order history list (/orders).
  getAll: (params) => api.get('/orders', { params }),

  // QUERY: main — single order detail (/order/:id).
  getById: (id) => api.get(`/orders/${id}`),

  // QUERY: main — place order from /checkout submit.
  create: (data) => api.post('/orders', data),

  // QUERY: main — cancel an order from /order/:id (pre-ship only).
  cancel: (id) => api.put(`/orders/${id}/cancel`),

  // QUERY: main — create a Razorpay order for an existing CraftVeda order.
  createPayment: (data) => api.post('/payments/create-order', data),

  // QUERY: main — verify Razorpay signature after checkout closes.
  verifyPayment: (data) => api.post('/payments/verify', data),
};

const RAZORPAY_SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js';

// WHERE USED: Checkout page (inline) and runRazorpayPayment helper.
// HOW USED: inject checkout.js once; resolve constructor or reject on block/timeout.
export const loadRazorpay = () =>
  new Promise((resolve, reject) => {
    if (window.Razorpay) {
      resolve(window.Razorpay);
      return;
    }

    let script = document.querySelector(`script[src="${RAZORPAY_SCRIPT}"]`);
    let timer;

    const settle = (error) => {
      clearTimeout(timer);
      if (error) {
        reject(error);
      } else if (window.Razorpay) {
        resolve(window.Razorpay);
      } else {
        reject(new Error('Payment gateway failed to initialise. Please try again.'));
      }
    };

    if (!script) {
      script = document.createElement('script');
      script.src = RAZORPAY_SCRIPT;
      script.async = true;
      document.body.appendChild(script);
    }

    script.addEventListener('load', () => settle());
    script.addEventListener('error', () =>
      settle(new Error('Could not load the payment gateway. Check your connection and try again.'))
    );
    timer = setTimeout(
      () => settle(new Error('Payment gateway took too long to load. Please try again.')),
      15000
    );
  });

// WHERE USED: Donate, MyBookings, OrderDetail, WorkshopDetail payment buttons.
// HOW USED: create Razorpay order, open checkout, verify signature on success.
export const runRazorpayPayment = async ({ referenceType, referenceId, description, user }) => {
  // QUERY: main — create Razorpay order for the given CraftVeda reference.
  const payRes = await orderService.createPayment({ referenceType, referenceId });
  if (payRes.data.alreadyPaid) return payRes.data;
  const { key, razorpayOrderId, amount, currency } = payRes.data;
  const Razorpay = await loadRazorpay();

  return new Promise((resolve, reject) => {
    let settled = false;
    let failureMessage = null;

    const settleFailure = () => {
      if (settled) return;
      settled = true;
      reject(new Error(failureMessage || 'Payment was cancelled. You can retry anytime.'));
    };

    const checkout = new Razorpay({
      key,
      amount,
      currency,
      order_id: razorpayOrderId,
      name: 'CraftVeda',
      description: description || `CraftVeda ${referenceType}`,
      prefill: {
        name: user?.name || '',
        email: user?.email || '',
        contact: user?.phone || '',
      },
      theme: { color: '#b45309' },
      handler: async (response) => {
        if (settled) return;
        settled = true;
        try {
          // QUERY: main — verify signature server-side after successful checkout.
          const verifyRes = await orderService.verifyPayment({
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          });
          resolve(verifyRes.data);
        } catch (err) {
          reject(new Error(err?.response?.data?.message || err?.message || 'Payment verification failed.'));
        }
      },
      modal: { ondismiss: settleFailure },
    });

    checkout.on('payment.failed', (resp) => {
      failureMessage = resp.error?.description || 'Payment failed. Please try again.';
    });

    checkout.open();
  });
};

export default orderService;
