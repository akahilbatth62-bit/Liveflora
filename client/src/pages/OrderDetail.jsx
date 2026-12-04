import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import OrderTracker from '../components/OrderTracker.jsx';
import Spinner from '../components/Spinner.jsx';
import Alert from '../components/Alert.jsx';
import { formatDate, formatPrice } from '../utils/format.js';

export default function OrderDetail() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { isAdmin } = useAuth();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/orders/${id}`).then((d) => setOrder(d.order)).catch((e) => setError(e.message));
  }, [id]);

  async function cancel() {
    if (!window.confirm('Cancel this order? Items will be returned to stock.')) return;
    try {
      setOrder((await api.post(`/orders/${id}/cancel`)).order);
    } catch (e) {
      setError(e.message);
    }
  }

  if (error && !order) return <div className="container page"><Alert>{error}</Alert><Link to="/orders">← My orders</Link></div>;
  if (!order) return <Spinner />;

  return (
    <div className="container page">
      {params.get('confirmed') && (
        <div className="confirmation card" data-testid="order-confirmation">
          <h1>🌿 Thank you for your order!</h1>
          <p>Order <strong data-testid="order-number">#{order.id}</strong> has been placed. A (pretend) confirmation email is on its way.</p>
        </div>
      )}
      <div className="section-head">
        <h2>Order #{order.id}</h2>
        <StatusBadge status={order.status} />
      </div>
      <p className="muted">Placed on {formatDate(order.createdAt)} · Paid with card ending {order.paymentLast4}</p>

      <OrderTracker status={order.status} />
      <Alert>{error}</Alert>

      <div className="cart-layout">
        <div className="card">
          <h3>Items</h3>
          <table className="table">
            <thead><tr><th>Product</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
            <tbody>
              {order.items.map((item) => (
                <tr key={item.id} data-testid="order-item">
                  <td>
                    {item.product ? <Link to={`/products/${item.product.slug}`}>{item.productName}</Link> : item.productName}
                  </td>
                  <td>{item.quantity}</td>
                  <td>{formatPrice(item.unitPriceCents)}</td>
                  <td>{formatPrice(item.unitPriceCents * item.quantity)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <aside className="card summary">
          <h3>Shipping to</h3>
          <address>
            {order.shippingName}<br />
            {order.shippingLine1}<br />
            {order.shippingLine2 && <>{order.shippingLine2}<br /></>}
            {order.shippingCity}, {order.shippingState} {order.shippingPostal}<br />
            {order.shippingCountry}
          </address>
          <dl>
            <div><dt>Subtotal</dt><dd>{formatPrice(order.subtotalCents)}</dd></div>
            <div><dt>Shipping</dt><dd>{order.shippingCents === 0 ? 'Free' : formatPrice(order.shippingCents)}</dd></div>
            <div className="summary-total"><dt>Total</dt><dd data-testid="order-total">{formatPrice(order.totalCents)}</dd></div>
          </dl>
          {order.status === 'PLACED' && (
            <button className="btn btn-outline btn-block danger" onClick={cancel} data-testid="cancel-order">
              Cancel order
            </button>
          )}
        </aside>
      </div>
      <p><Link to={isAdmin ? '/admin/orders' : '/orders'}>← Back to orders</Link></p>
    </div>
  );
}
