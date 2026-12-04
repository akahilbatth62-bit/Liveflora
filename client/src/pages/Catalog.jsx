import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api/client.js';
import ProductCard from '../components/ProductCard.jsx';
import Spinner from '../components/Spinner.jsx';
import Alert from '../components/Alert.jsx';

// Filters live in the URL (?category=pots&sort=price_asc) instead of only in
// React state. That makes filtered views shareable/bookmarkable and lets the
// browser Back button undo a filter change.
export default function Catalog() {
  const [params, setParams] = useSearchParams();
  const [categories, setCategories] = useState([]);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState(params.get('search') ?? '');

  useEffect(() => {
    api.get('/categories').then((d) => setCategories(d.categories)).catch(() => {});
  }, []);

  const query = params.toString();
  useEffect(() => {
    let ignore = false; // avoids showing a slow, outdated response after a newer one
    setError('');
    api
      .get(`/products?${query}`)
      .then((d) => !ignore && setData(d))
      .catch((e) => !ignore && setError(e.message));
    return () => { ignore = true; };
  }, [query]);

  // Update one filter and go back to page 1.
  function setParam(key, value) {
    const next = new URLSearchParams(params);
    if (value === '' || value === false || value == null) next.delete(key);
    else next.set(key, String(value));
    next.delete('page');
    setParams(next);
  }

  function submitSearch(e) {
    e.preventDefault();
    setParam('search', search.trim());
  }

  const page = Number(params.get('page') ?? 1);
  const goToPage = (p) => {
    const next = new URLSearchParams(params);
    next.set('page', String(p));
    setParams(next);
    window.scrollTo(0, 0);
  };

  return (
    <div className="container page">
      <h1>Shop</h1>
      <div className="catalog">
        <aside className="filters card" aria-label="Filters">
          <form onSubmit={submitSearch} role="search">
            <label htmlFor="search">Search</label>
            <div className="input-row">
              <input
                id="search"
                type="search"
                placeholder="e.g. monstera"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                data-testid="search-input"
              />
              <button className="btn btn-small" data-testid="search-button">Go</button>
            </div>
          </form>

          <label htmlFor="category">Category</label>
          <select
            id="category"
            value={params.get('category') ?? ''}
            onChange={(e) => setParam('category', e.target.value)}
            data-testid="filter-category"
          >
            <option value="">All categories</option>
            {categories.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
          </select>

          <fieldset>
            <legend>Price ($)</legend>
            <div className="input-row">
              <input
                type="number" min="0" placeholder="Min" aria-label="Minimum price"
                defaultValue={params.get('minPrice') ?? ''}
                onBlur={(e) => setParam('minPrice', e.target.value)}
                data-testid="filter-min-price"
              />
              <input
                type="number" min="0" placeholder="Max" aria-label="Maximum price"
                defaultValue={params.get('maxPrice') ?? ''}
                onBlur={(e) => setParam('maxPrice', e.target.value)}
                data-testid="filter-max-price"
              />
            </div>
          </fieldset>

          <label htmlFor="careLevel">Care level</label>
          <select
            id="careLevel"
            value={params.get('careLevel') ?? ''}
            onChange={(e) => setParam('careLevel', e.target.value)}
            data-testid="filter-care"
          >
            <option value="">Any</option>
            <option value="EASY">Easy</option>
            <option value="MODERATE">Moderate</option>
            <option value="EXPERT">Expert</option>
          </select>

          <label className="checkbox">
            <input
              type="checkbox"
              checked={params.get('inStock') === 'true'}
              onChange={(e) => setParam('inStock', e.target.checked ? 'true' : '')}
              data-testid="filter-in-stock"
            />
            In stock only
          </label>

          <button type="button" className="btn btn-outline btn-small" onClick={() => { setSearch(''); setParams({}); }}>
            Clear filters
          </button>
        </aside>

        <section>
          <div className="catalog-toolbar">
            <p className="muted" data-testid="result-count">
              {data ? `${data.total} product${data.total === 1 ? '' : 's'}` : ' '}
            </p>
            <label className="inline-label">
              Sort by
              <select
                value={params.get('sort') ?? 'newest'}
                onChange={(e) => setParam('sort', e.target.value === 'newest' ? '' : e.target.value)}
                data-testid="sort-select"
              >
                <option value="newest">Newest</option>
                <option value="price_asc">Price: low to high</option>
                <option value="price_desc">Price: high to low</option>
                <option value="name_asc">Name: A–Z</option>
                <option value="name_desc">Name: Z–A</option>
              </select>
            </label>
          </div>

          <Alert>{error}</Alert>
          {!data && !error && <Spinner />}
          {data && data.products.length === 0 && (
            <div className="empty" data-testid="no-results">
              <p>🌵 No products match your filters.</p>
            </div>
          )}
          <div className="product-grid">
            {data?.products.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>

          {data && data.totalPages > 1 && (
            <nav className="pagination" aria-label="Pagination">
              <button className="btn btn-outline btn-small" disabled={page <= 1} onClick={() => goToPage(page - 1)}>
                ← Prev
              </button>
              <span data-testid="page-indicator">Page {page} of {data.totalPages}</span>
              <button
                className="btn btn-outline btn-small"
                disabled={page >= data.totalPages}
                onClick={() => goToPage(page + 1)}
                data-testid="next-page"
              >
                Next →
              </button>
            </nav>
          )}
        </section>
      </div>
    </div>
  );
}
