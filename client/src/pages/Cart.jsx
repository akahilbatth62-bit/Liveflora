import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext.jsx';
import ProductImage from '../components/ProductImage.jsx';
import Alert from '../components/Alert.jsx';
import Spinner from '../components/Spinner.jsx';
import { formatPrice } from '../utils/format.js';

export default function Cart() {
  const { cart, ready, updateItem, removeItem } = useCart();
  const [error, setError] = useState('');

  // Wraps cart actions so a server rejection (e.g. "Only 3 available") is
  // shown to the user instead of silently failing.
  const run = (fn) => async (...args) => {
    setError('');
    try {
      await fn(...args);
    } catch (e) {
      setError(e.message);
    }
  };
  const changeQty = run(updateItem);
  // Stock can drop after an item was added (another customer bought it, or an
  // admin changed it). Block checkout until the cart is valid again.
  const hasStockProblem = cart.items.some((i) => i.quantity > i.product.stock);
  const remove = run(removeItem);

  if (!ready) return <Spinner />;
  if (cart.items.length === 0) {
    return (
      <div className="container page empty" data-testid="cart-empty">
        <h1>Your cart is empty</h1>
        <p className="muted">Looks like you haven’t picked any plants yet.</p>
        <Link to="/shop" className="btn">Browse the shop</Link>
      </div>
    );
  }

  return (
    <div className="container page">
      <h1>Your cart</h1>
      <Alert testId="cart-error">{error}</Alert>
      <div className="cart-layout">
        <ul className="cart-list">
          {cart.items.map((item) => (
            <li key={item.id} className="card cart-item" data-testid="cart-item">
              <ProductImage product={item.product} size="sm" />
              <div className="cart-item-info">
                <Link to={`/products/${item.product.slug}`} data-testid="cart-item-name">{item.product.name}</Link>
                <p className="muted small">{formatPrice(item.product.priceCents)} each · {item.product.stock} in stock</p>
                {item.quantity > item.product.stock && (
                  <p className="stock-warning small" data-testid="cart-stock-warning">
                    {item.product.stock === 0 ? 'Now out of stock — please remove it.' : `Only ${item.product.stock} left — please lower the quantity.`}
                  </p>
                )}
              </div>
              <div className="qty-control" aria-label={`Quantity for ${item.product.name}`}>
                <button
                  className="btn btn-outline btn-icon"
                  aria-label="Decrease quantity"
                  disabled={item.quantity <= 1}
                  onClick={() => changeQty(item.productId, item.quantity - 1)}
                  data-testid="qty-decrease"
                >−</button>
                <span data-testid="cart-item-qty">{item.quantity}</span>
                <button
                  className="btn btn-outline btn-icon"
                  aria-label="Increase quantity"
                  onClick={() => changeQty(item.productId, item.quantity + 1)}
                  data-testid="qty-increase"
                >+</button>
              </div>
              <strong className="cart-line-total">{formatPrice(item.product.priceCents * item.quantity)}</strong>
              <button className="link-button danger" onClick={() => remove(item.productId)} data-testid="cart-remove">
                Remove
              </button>
            </li>
          ))}
        </ul>
        <OrderSummary cart={cart}>
          {hasStockProblem ? (
            <button className="btn btn-block" disabled data-testid="checkout-button">Fix stock issues to continue</button>
          ) : (
            <Link to="/checkout" className="btn btn-block" data-testid="checkout-button">Proceed to checkout</Link>
          )}
        </OrderSummary>
      </div>
    </div>
  );
}

export function OrderSummary({ cart, children }) {
  return (
    <aside className="card summary" data-testid="order-summary">
      <h2>Summary</h2>
      <dl>
        <div><dt>Subtotal ({cart.itemCount} items)</dt><dd data-testid="summary-subtotal">{formatPrice(cart.subtotalCents)}</dd></div>
        <div><dt>Shipping</dt><dd>{cart.shippingCents === 0 ? 'Free' : formatPrice(cart.shippingCents)}</dd></div>
        <div className="summary-total"><dt>Total</dt><dd data-testid="summary-total">{formatPrice(cart.totalCents)}</dd></div>
      </dl>
      {cart.shippingCents > 0 && <p className="muted small">Free shipping on orders over $75.</p>}
      {children}
    </aside>
  );
}
