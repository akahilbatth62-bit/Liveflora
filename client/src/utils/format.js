// Prices travel as integer cents; convert only for display.
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
export const formatPrice = (cents) => currency.format((cents ?? 0) / 100);

export const formatDate = (iso) =>
  new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

export const titleCase = (s) => (s ? s.charAt(0) + s.slice(1).toLowerCase() : '');

export const ORDER_STEPS = ['PLACED', 'PROCESSING', 'SHIPPED', 'DELIVERED'];
export const ORDER_STATUSES = [...ORDER_STEPS, 'CANCELLED'];

// Mirrors the server's state machine so the admin UI only offers legal moves.
// (The server still enforces it - never trust the client alone.)
export const NEXT_STATUSES = {
  PLACED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};
