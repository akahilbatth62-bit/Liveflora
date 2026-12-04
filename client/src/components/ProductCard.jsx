import { Link } from 'react-router-dom';
import ProductImage from './ProductImage.jsx';
import StockBadge from './StockBadge.jsx';
import { formatPrice, titleCase } from '../utils/format.js';

export default function ProductCard({ product }) {
  return (
    <article className="card product-card" data-testid="product-card">
      <Link to={`/products/${product.slug}`} className="product-card-link">
        <ProductImage product={product} />
        <div className="product-card-body">
          <p className="eyebrow">{product.category?.name}</p>
          <h3 className="product-card-title" data-testid="product-name">{product.name}</h3>
          <div className="product-card-meta">
            <span className="price" data-testid="product-price">{formatPrice(product.priceCents)}</span>
            <StockBadge stock={product.stock} />
          </div>
          {product.careLevel && <p className="muted small">Care: {titleCase(product.careLevel)}</p>}
        </div>
      </Link>
    </article>
  );
}
