import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useLocation } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import ProductImage from '../components/ProductImage.jsx';
import StockBadge from '../components/StockBadge.jsx';
import Spinner from '../components/Spinner.jsx';
import Alert from '../components/Alert.jsx';
import { formatPrice, titleCase } from '../utils/format.js';

export default function ProductDetail() {
  const { slug } = useParams();
  const { user } = useAuth();
  const { cart, addItem } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [product, setProduct] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);

  // Re-fetch whenever the slug changes (and after adding to cart) so the
  // stock badge always reflects the live inventory in the database.
  const load = () =>
    api.get(`/products/${slug}`).then((d) => setProduct(d.product)).catch((e) => setError(e.message));
  useEffect(() => { load(); }, [slug]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <div className="container page"><Alert>{error}</Alert><Link to="/shop">← Back to shop</Link></div>;
  if (!product) return <Spinner />;

  const inCart = cart.items.find((i) => i.productId === product.id)?.quantity ?? 0;
  const canAdd = Math.max(0, product.stock - inCart);
  const isPlant = product.category.isPlant;

  async function handleAdd() {
    if (!user) {
      navigate('/login', { state: { from: location.pathname } });
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await addItem(product.id, quantity);
      setMessage(`Added ${quantity} × ${product.name} to your cart.`);
      setQuantity(1);
      await load();
    } catch (e) {
      setMessage('');
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container page">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link to="/shop">Shop</Link> / <Link to={`/shop?category=${product.category.slug}`}>{product.category.name}</Link>
      </nav>
      <div className="product-detail">
        <ProductImage product={product} size="lg" />
        <div>
          <p className="eyebrow">{product.category.name}</p>
          <h1 data-testid="product-title">{product.name}</h1>
          <p className="price price-lg" data-testid="product-price">{formatPrice(product.priceCents)}</p>
          <p><StockBadge stock={product.stock} /> <span className="muted small" data-testid="stock-count">{product.stock} available</span></p>
          <p className="description">{product.description}</p>

          {isPlant && (
            <dl className="care-grid" data-testid="care-info">
              <div><dt>☀️ Sunlight</dt><dd>{product.sunlight}</dd></div>
              <div><dt>💧 Watering</dt><dd>{product.watering}</dd></div>
              <div><dt>🌱 Difficulty</dt><dd>{titleCase(product.careLevel)}</dd></div>
            </dl>
          )}

          <Alert type="success" testId="add-success">{message}</Alert>
          <Alert testId="add-error">{error}</Alert>

          {product.stock > 0 ? (
            <div className="buy-row">
              <label className="inline-label">
                Qty
                <input
                  type="number"
                  min="1"
                  max={Math.max(1, canAdd)}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                  data-testid="quantity-input"
                  className="qty-input"
                />
              </label>
              <button className="btn btn-large" onClick={handleAdd} disabled={busy || (user && canAdd === 0)} data-testid="add-to-cart">
                {busy ? 'Adding…' : 'Add to cart'}
              </button>
            </div>
          ) : (
            <button className="btn btn-large" disabled data-testid="add-to-cart">Out of stock</button>
          )}
          {inCart > 0 && <p className="muted small">You have {inCart} in your cart. <Link to="/cart">View cart</Link></p>}
        </div>
      </div>
    </div>
  );
}
