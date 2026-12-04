import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import StatusBadge from '../components/StatusBadge.jsx';
import Spinner from '../components/Spinner.jsx';
import Alert from '../components/Alert.jsx';
import { formatDate, formatPrice } from '../utils/format.js';

export default function Orders() {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/orders').then((d) => setOrders(d.orders)).catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="container page"><Alert>{error}</Alert></div>;
  if (!orders) return <Spinner />;

  return (
    <div className="container page">
      <h1>My orders</h1>
      {orders.length === 0 ? (
        <div className="empty" data-testid="orders-empty">
          <p>You haven’t placed any orders yet.</p>
          <Link to="/shop" className="btn">Start shopping</Link>
        </div>
      ) : (
        <ul className="order-list">
          {orders.map((o) => (
            <li key={o.id} className="card order-row" data-testid="order-row">
              <div>
                <strong>Order #{o.id}</strong>
                <p className="muted small">{formatDate(o.createdAt)} · {o.items.length} item{o.items.length === 1 ? '' : 's'}</p>
              </div>
              <StatusBadge status={o.status} />
              <strong>{formatPrice(o.totalCents)}</strong>
              <Link to={`/orders/${o.id}`} className="btn btn-outline btn-small" data-testid="order-view">Track</Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
