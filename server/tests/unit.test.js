// Pure unit tests: no HTTP, no database - just functions in, values out.
const { passesLuhn, simulatePayment } = require('../src/services/orderService');
const { calculateTotals } = require('../src/services/cartService');

describe('passesLuhn', () => {
  it.each([
    ['4242424242424242', true],
    ['4000000000000002', true],
    ['4242424242424241', false],
  ])('%s -> %s', (number, expected) => {
    expect(passesLuhn(number)).toBe(expected);
  });
});

describe('simulatePayment', () => {
  const now = new Date('2026-06-15');
  it('approves a valid card and returns only the last 4 digits', () => {
    expect(simulatePayment({ cardNumber: '4242424242424242', expiry: '06/26' }, now)).toEqual({ last4: '4242' });
  });
  it('rejects an expired card', () => {
    expect(() => simulatePayment({ cardNumber: '4242424242424242', expiry: '05/26' }, now)).toThrow('expired');
  });
  it('declines the special test card with HTTP 402', () => {
    expect(() => simulatePayment({ cardNumber: '4000000000000002', expiry: '12/30' }, now)).toThrow(
      expect.objectContaining({ statusCode: 402 }),
    );
  });
});

describe('calculateTotals', () => {
  const line = (priceCents, quantity) => ({ product: { priceCents }, quantity });
  it('adds flat shipping below the free-shipping threshold', () => {
    expect(calculateTotals([line(1000, 2)])).toEqual({ subtotalCents: 2000, shippingCents: 599, totalCents: 2599 });
  });
  it('makes shipping free at $75 or more', () => {
    expect(calculateTotals([line(2500, 3)]).shippingCents).toBe(0);
  });
  it('charges nothing for an empty cart', () => {
    expect(calculateTotals([]).totalCents).toBe(0);
  });
});
