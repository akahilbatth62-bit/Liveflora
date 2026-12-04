import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import Spinner from '../../components/Spinner.jsx';
import Alert from '../../components/Alert.jsx';
import { formatPrice } from '../../utils/format.js';

// Product list with quick inline editing of stock and price - the two things
// a nursery updates most often.
export default function AdminProducts() {
  const [products, setProducts] = useState(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState({ type: '', message: '' });

  const load = useCallback(() => {
    const q = new URLSearchParams({ limit: '100', sort: 'name_asc', ...(search && { search }) });
    return api.get(`/products?${q}`).then((d) => setProducts(d.products));
  }, [search]);

  useEffect(() => {
    load().catch((e) => setStatus({ type: 'error', message: e.message }));
  }, [load]);

  async function save(product, stock, price) {
    try {
      const priceCents = Math.round(Number(price) * 100);
      await api.patch(`/products/${product.id}`, { stock: Number(stock), priceCents });
      setStatus({ type: 'success', message: `Saved "${product.name}".` });
      await load();
    } catch (e) {
      setStatus({ type: 'error', message: e.message });
    }
  }

  async function remove(product) {
    if (!window.confirm(`Delete "${product.name}"? This cannot be undone.`)) return;
    try {
      await api.del(`/products/${product.id}`);
      setStatus({ type: 'success', message: `Deleted "${product.name}".` });
      await load();
    } catch (e) {
      setStatus({ type: 'error', message: e.message });
    }
  }

  return (
    <>
      <div className="section-head">
        <h1>Products</h1>
        <Link to="/admin/products/new" className="btn" data-testid="new-product">+ New product</Link>
      </div>
      <input
        type="search"
        placeholder="Filter by name…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="admin-search"
        data-testid="admin-product-search"
      />
      <Alert type={status.type} testId="admin-status">{status.message}</Alert>
      {!products ? <Spinner /> : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Name</th><th>Category</th><th>Price ($)</th><th>Stock</th><th aria-label="Actions" /></tr>
            </thead>
            <tbody>
              {products.map((p) => <ProductRow key={`${p.id}-${p.updatedAt}`} product={p} onSave={save} onDelete={remove} />)}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function ProductRow({ product, onSave, onDelete }) {
  const [stock, setStock] = useState(product.stock);
  const [price, setPrice] = useState((product.priceCents / 100).toFixed(2));
  const dirty = Number(stock) !== product.stock || Math.round(Number(price) * 100) !== product.priceCents;

  return (
    <tr data-testid="admin-product-row" data-product-name={product.name}>
      <td><Link to={`/products/${product.slug}`}>{product.name}</Link></td>
      <td className="muted">{product.category.name}</td>
      <td>
        <input type="number" min="0.01" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)}
          aria-label={`Price for ${product.name}`} className="cell-input" data-testid="admin-price-input" />
        <span className="sr-only">{formatPrice(product.priceCents)}</span>
      </td>
      <td>
        <input type="number" min="0" step="1" value={stock} onChange={(e) => setStock(e.target.value)}
          aria-label={`Stock for ${product.name}`} className={`cell-input ${product.stock <= 5 ? 'low' : ''}`}
          data-testid="admin-stock-input" />
      </td>
      <td className="actions">
        <button className="btn btn-small" disabled={!dirty} onClick={() => onSave(product, stock, price)} data-testid="admin-save-product">Save</button>
        <Link className="btn btn-outline btn-small" to={`/admin/products/${product.id}/edit`}>Edit</Link>
        <button className="btn btn-outline btn-small danger" onClick={() => onDelete(product)} data-testid="admin-delete-product">Delete</button>
      </td>
    </tr>
  );
}
