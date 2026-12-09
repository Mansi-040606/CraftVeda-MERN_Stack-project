export function updatePaymentStatusForDelivery(order, nextOrderStatus) {
  if (
    nextOrderStatus === 'delivered' &&
    (!order.paymentMethod || order.paymentMethod === 'cod') &&
    order.paymentStatus === 'pending'
  ) {
    return 'paid';
  }

  return order.paymentStatus;
}
