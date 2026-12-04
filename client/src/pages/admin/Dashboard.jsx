import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import Spinner from '../../components/Spinner.jsx';
import Alert from '../../components/Alert.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import { formatDate, formatPrice, ORDER_STATUSES, titleCase } from '../../utils/format.js';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/admin/dashboard').then(setData).catch((e) => setError(e.message));
  }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Spinner />;

  const stats = [
    ['Total sales', formatPrice(data.totalSalesCents), 'stat-sales'],
    ['Orders', data.orderCount, 'stat-orders'],
    ['Products', data.productCount, 'stat-products'],
    ['Customers', data.customerCount, 'stat-customers'],
  ];

  return (
    <>
      <h1>Dashboard</h1>
      <div className="stat-grid">
        {stats.map(([label, value, id]) => (
          <div key={id} className="card stat" data-testid={id}>
            <span className="muted small">{label}</span>
            <strong className="stat-value">{value}</strong>
          </div>
        ))}
      </div>

      <div className="card">
        <h2>Orders by status</h2>
        <div className="status-bars">
          {ORDER_STATUSES.map((s) => (
            <div key={s} className="status-bar-row">
              <span>{titleCase(s)}</span>
              <div className="status-bar">
                <div
                  className={`status-bar-fill status-${s.toLowerCase()}`}
                  style={{ width: `${data.orderCount ? (data.ordersByStatus[s] / data.orderCount) * 100 : 0}%` }}
                />
              </div>
              <strong>{data.ordersByStatus[s]}</strong>
            </div>
          ))}
        </div>
      </div>

      <div className="dashboard-cols">
        <div className="card" data-testid="low-stock">
          <h2>⚠️ Low stock (≤ {data.lowStockThreshold})</h2>
          {data.lowStock.length === 0 ? (
            <p className="muted">All products are well stocked.</p>
          ) : (
            <ul className="plain-list">
              {data.lowStock.map((p) => (
                <li key={p.id} data-testid="low-stock-item">
                  <Link to={`/admin/products/${p.id}/edit`}>{p.name}</Link>
                  <span className={`badge ${p.stock === 0 ? 'badge-danger' : 'badge-warn'}`}>{p.stock} left</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="card">
          <h2>Recent orders</h2>
          <ul className="plain-list">
            {data.recentOrders.map((o) => (
              <li key={o.id}>
                <Link to={`/orders/${o.id}`}>#{o.id}</Link>
                <span className="muted small">{o.user.name} · {formatDate(o.createdAt)}</span>
                <StatusBadge status={o.status} />
                <strong>{formatPrice(o.totalCents)}</strong>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}
