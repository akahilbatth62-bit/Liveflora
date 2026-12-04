import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import Alert from '../components/Alert.jsx';
import Spinner from '../components/Spinner.jsx';
import { OrderSummary } from './Cart.jsx';

export default function Checkout() {
  const { user, setUser } = useAuth();
  const { cart, ready, refresh, reset } = useCart();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // Pre-fill from the saved profile address.
  const [form, setForm] = useState({
    name: user.name ?? '',
    addressLine1: user.addressLine1 ?? '',
    addressLine2: user.addressLine2 ?? '',
    city: user.city ?? '',
    state: user.state ?? '',
    postalCode: user.postalCode ?? '',
    country: user.country ?? '',
    cardNumber: '',
    expiry: '',
    cvc: '',
    saveAddress: !user.addressLine1,
  });

  if (!ready) return <Spinner />;
  if (cart.items.length === 0 && !busy) return <Navigate to="/cart" replace />;

  const update = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((f) => ({ ...f, [name]: type === 'checkbox' ? checked : value }));
  };

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { cardNumber, expiry, cvc, saveAddress, ...shipping } = form;
    try {
      const { order } = await api.post('/orders', {
        shipping,
        payment: { cardNumber, expiry, cvc },
        saveAddress,
      });
      if (saveAddress) setUser((u) => ({ ...u, ...shipping, name: u.name }));
      reset(); // the server already emptied the cart
      navigate(`/orders/${order.id}?confirmed=1`, { replace: true });
    } catch (err) {
      setBusy(false);
      // Show field-level validation messages if the server sent them.
      const details = err.details?.map((d) => `${d.field.split('.').pop()}: ${d.message}`).join(' · ');
      setError(details ? `${err.message} — ${details}` : err.message);
      refresh(); // stock may have changed; show the latest cart
    }
  }

  const field = (name, label, props = {}) => (
    <label>
      {label}
      <input name={name} value={form[name]} onChange={update} data-testid={`checkout-${name}`} {...props} />
    </label>
  );

  return (
    <div className="container page">
      <h1>Checkout</h1>
      <div className="cart-layout">
        <form className="card form" onSubmit={handleSubmit} data-testid="checkout-form">
          <h2>Shipping address</h2>
          {field('name', 'Full name', { required: true, autoComplete: 'name' })}
          {field('addressLine1', 'Address', { required: true, autoComplete: 'address-line1' })}
          {field('addressLine2', 'Apartment, suite (optional)', { autoComplete: 'address-line2' })}
          <div className="form-row">
            {field('city', 'City', { required: true })}
            {field('state', 'State / Region', { required: true })}
          </div>
          <div className="form-row">
            {field('postalCode', 'Postal code', { required: true })}
            {field('country', 'Country', { required: true })}
          </div>
          <label className="checkbox">
            <input type="checkbox" name="saveAddress" checked={form.saveAddress} onChange={update} />
            Save this address to my profile
          </label>

          <h2>Payment <span className="muted small">(simulated — no real charge)</span></h2>
          <p className="muted small">
            Use <code>4242 4242 4242 4242</code> to succeed or <code>4000 0000 0000 0002</code> to see a decline.
          </p>
          {field('cardNumber', 'Card number', { required: true, inputMode: 'numeric', placeholder: '4242 4242 4242 4242', autoComplete: 'cc-number' })}
          <div className="form-row">
            {field('expiry', 'Expiry (MM/YY)', { required: true, placeholder: '12/30', autoComplete: 'cc-exp' })}
            {field('cvc', 'CVC', { required: true, inputMode: 'numeric', placeholder: '123', autoComplete: 'cc-csc' })}
          </div>

          <Alert testId="checkout-error">{error}</Alert>
          <button className="btn btn-large btn-block" disabled={busy} data-testid="place-order">
            {busy ? 'Placing order…' : 'Place order'}
          </button>
        </form>
        <OrderSummary cart={cart} />
      </div>
    </div>
  );
}
