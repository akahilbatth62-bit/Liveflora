import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import ProductCard from '../components/ProductCard.jsx';

const CATEGORY_ICONS = {
  'indoor-plants': '🪴', 'outdoor-plants': '🌳', succulents: '🌵', tools: '🧤', 'soil-fertilizer': '🌱', pots: '🏺',
};

export default function Home() {
  const [categories, setCategories] = useState([]);
  const [featured, setFeatured] = useState([]);

  useEffect(() => {
    api.get('/categories').then((d) => setCategories(d.categories)).catch(() => {});
    api.get('/products?inStock=true&careLevel=EASY&limit=4&sort=name_asc').then((d) => setFeatured(d.products)).catch(() => {});
  }, []);

  return (
    <>
      <section className="hero">
        <div className="container hero-inner">
          <div>
            <p className="eyebrow">Online plant nursery</p>
            <h1>Bring your space to life.</h1>
            <p className="hero-sub">
              Healthy plants, beautiful pots and everything you need to help them thrive —
              delivered to your door.
            </p>
            <div className="hero-actions">
              <Link to="/shop" className="btn btn-large" data-testid="hero-shop">Shop all plants</Link>
              <Link to="/shop?careLevel=EASY" className="btn btn-outline btn-large">Beginner friendly</Link>
            </div>
          </div>
          <div className="hero-art" aria-hidden="true">🪴</div>
        </div>
      </section>

      <section className="container section">
        <h2>Shop by category</h2>
        <div className="category-grid">
          {categories.map((c) => (
            <Link key={c.id} to={`/shop?category=${c.slug}`} className="category-tile" data-testid="category-tile">
              <span className="category-icon">{CATEGORY_ICONS[c.slug]}</span>
              <span className="category-name">{c.name}</span>
              <span className="muted small">{c._count.products} products</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="container section">
        <div className="section-head">
          <h2>Easy-care favourites</h2>
          <Link to="/shop?careLevel=EASY">See all →</Link>
        </div>
        <div className="product-grid">
          {featured.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      </section>

      <section className="container section perks">
        <div><strong>🚚 Free shipping</strong><p className="muted">on orders over $75</p></div>
        <div><strong>🌱 Healthy guarantee</strong><p className="muted">30-day plant promise</p></div>
        <div><strong>📖 Care guides</strong><p className="muted">on every plant page</p></div>
      </section>
    </>
  );
}
