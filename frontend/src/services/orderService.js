import { load } from '@cashfreepayments/cashfree-js';
import api from './api';

let cashfreePromise;

export const orderService = {
  getAll: (params) => api.get('/orders', { params }),
  getById: (id) => api.get(`/orders/${id}`),
  create: (data) => api.post('/orders', data),
  cancel: (id) => api.put(`/orders/${id}/cancel`),
  createPayment: (data) => api.post('/payments/create-order', data),
  verifyPayment: (data) => api.post('/payments/verify', data),
};

export const loadCashfree = async () => {
  if (!cashfreePromise) {
    cashfreePromise = load({ mode: 'sandbox' }).catch((error) => {
      cashfreePromise = null;
      throw error;
    });
  }

  const cashfree = await cashfreePromise;
  if (!cashfree || typeof cashfree.checkout !== 'function') {
    cashfreePromise = null;
    throw new Error('Cashfree Checkout could not be initialized. Please try again.');
  }
  return cashfree;
};

export const runCashfreePayment = async ({ referenceType, referenceId, user, phone }) => {
  const paymentResponse = await orderService.createPayment({
    referenceType,
    referenceId,
    ...(phone || user?.phone ? { phone: phone || user.phone } : {})
  });
  if (paymentResponse.data.alreadyPaid) return paymentResponse.data;

  const { paymentSessionId } = paymentResponse.data;
  if (!paymentSessionId) {
    throw new Error('Cashfree did not return a payment session. Please try again.');
  }

  let checkoutResult;
  try {
    const cashfree = await loadCashfree();
    checkoutResult = await cashfree.checkout({
      paymentSessionId,
      redirectTarget: '_modal'
    });
  } catch {
    throw new Error('Cashfree Checkout could not be opened. Your order is saved; please retry payment.');
  }

  try {
    const verification = await orderService.verifyPayment({ referenceType, referenceId });
    if (verification.data.success) return verification.data;
    throw new Error('Payment is not confirmed yet. You can retry payment.');
  } catch (error) {
    if (checkoutResult?.error) {
      throw new Error('Payment was cancelled or failed. Your order is saved; you can retry payment.');
    }
    throw new Error(
      error?.response?.data?.message ||
      error?.message ||
      'Payment could not be confirmed. Please retry or contact support if you were charged.'
    );
  }
};

export default orderService;
