// Allowed values for "enum-like" columns. Kept in code (not as DB enums) so the
// schema stays portable between SQLite, PostgreSQL and MySQL.

const ROLES = Object.freeze({ CUSTOMER: 'CUSTOMER', ADMIN: 'ADMIN' });

const ORDER_STATUS = Object.freeze({
  PLACED: 'PLACED',
  PROCESSING: 'PROCESSING',
  SHIPPED: 'SHIPPED',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
});

// Which status changes are legal. Modelling this as data (a small state
// machine) makes the rules easy to read, test and change.
const ORDER_TRANSITIONS = Object.freeze({
  PLACED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
});

const CARE_LEVELS = Object.freeze(['EASY', 'MODERATE', 'EXPERT']);

// Products at or below this quantity show up as low-stock alerts on the dashboard.
const LOW_STOCK_THRESHOLD = 5;

// Flat shipping fee and free-shipping threshold, in cents.
const SHIPPING_CENTS = 599;
const FREE_SHIPPING_OVER_CENTS = 7500;

module.exports = {
  ROLES,
  ORDER_STATUS,
  ORDER_TRANSITIONS,
  CARE_LEVELS,
  LOW_STOCK_THRESHOLD,
  SHIPPING_CENTS,
  FREE_SHIPPING_OVER_CENTS,
};
