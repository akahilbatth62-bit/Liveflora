import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import Spinner from '../../components/Spinner.jsx';
import Alert from '../../components/Alert.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import { formatDate, formatPrice, NEXT_STATUSES, ORDER_STATUSES, titleCase } from '../../utils/format.js';

export default function AdminOrders() {
  const [orders, setOrders] = useState(null);
  const [filter, setFilter] = useState('');
  const [status, setStatus] = useState({ type: '', message: '' });

  const load = useCallback(
    () => api.get(`/admin/orders${filter ? `?status=${filter}` : ''}`).then((d) => setOrders(d.orders)),
    [filter],
  );
  useEffect(() => {
    load().catch((e) => setStatus({ type: 'error', message: e.message }));
  }, [load]);

  async function changeStatus(order, next) {
    if (next === 'CANCELLED' && !window.confirm(`Cancel order #${order.id}? Stock will be restored.`)) return;
    try {
      await api.patch(`/admin/orders/${order.id}/status`, { status: next });
      setStatus({ type: 'success', message: `Order #${order.id} is now ${titleCase(next)}.` });
      await load();
    } catch (e) {
      setStatus({ type: 'error', message: e.message });
    }
  }

  return (
    <>
      <div className="section-head">
        <h1>Orders</h1>
        <label className="inline-label">
          Status
          <select value={filter} onChange={(e) => setFilter(e.target.value)} data-testid="admin-order-filter">
            <option value="">All</option>
            {ORDER_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
          </select>
        </label>
      </div>
      <Alert type={status.type} testId="admin-status">{status.message}</Alert>
      {!orders ? <Spinner /> : orders.length === 0 ? <p className="muted">No orders.</p> : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Order</th><th>Customer</th><th>Date</th><th>Total</th><th>Status</th><th>Update</th></tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} data-testid="admin-order-row" data-order-id={o.id}>
                  <td><Link to={`/orders/${o.id}`}>#{o.id}</Link></td>
                  <td>{o.user.name}<br /><span className="muted small">{o.user.email}</span></td>
                  <td>{formatDate(o.createdAt)}</td>
                  <td>{formatPrice(o.totalCents)}</td>
                  <td><StatusBadge status={o.status} /></td>
                  <td>
                    {NEXT_STATUSES[o.status].length === 0 ? <span className="muted small">Final</span> : (
                      <select
                        value=""
                        onChange={(e) => e.target.value && changeStatus(o, e.target.value)}
                        aria-label={`Change status of order ${o.id}`}
                        data-testid="admin-order-status-select"
                      >
                        <option value="">Move to…</option>
                        {NEXT_STATUSES[o.status].map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
                      </select>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
