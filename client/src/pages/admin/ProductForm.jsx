import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api/client.js';
import Alert from '../../components/Alert.jsx';
import Spinner from '../../components/Spinner.jsx';

const EMPTY = { name: '', description: '', price: '', stock: '0', categoryId: '', careLevel: '', sunlight: '', watering: '' };

// One form for both "create" (/admin/products/new) and "edit" (/admin/products/:id/edit).
export default function ProductForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(isEdit);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/categories').then((d) => setCategories(d.categories));
    if (!isEdit) return;
    api.get(`/products/${id}`)
      .then(({ product: p }) =>
        setForm({
          name: p.name,
          description: p.description,
          price: (p.priceCents / 100).toFixed(2),
          stock: String(p.stock),
          categoryId: String(p.categoryId),
          careLevel: p.careLevel ?? '',
          sunlight: p.sunlight ?? '',
          watering: p.watering ?? '',
        }))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  const category = categories.find((c) => String(c.id) === form.categoryId);
  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const isPlant = category?.isPlant;
    // Convert form strings into the types the API expects (dollars -> cents).
    const body = {
      name: form.name,
      description: form.description,
      priceCents: Math.round(Number(form.price) * 100),
      stock: Number(form.stock),
      categoryId: Number(form.categoryId),
      careLevel: isPlant && form.careLevel ? form.careLevel : null,
      sunlight: isPlant ? form.sunlight || null : null,
      watering: isPlant ? form.watering || null : null,
    };
    try {
      if (isEdit) await api.patch(`/products/${id}`, body);
      else await api.post('/products', body);
      navigate('/admin/products');
    } catch (err) {
      const details = err.details?.map((d) => `${d.field}: ${d.message}`).join(' · ');
      setError(details ? `${err.message} — ${details}` : err.message);
    }
  }

  if (loading) return <Spinner />;

  return (
    <form className="card form form-wide" onSubmit={handleSubmit} data-testid="product-form">
      <h1>{isEdit ? 'Edit product' : 'New product'}</h1>
      <label>Name<input name="name" required value={form.name} onChange={update} data-testid="pf-name" /></label>
      <label>Description<textarea name="description" required rows={4} value={form.description} onChange={update} data-testid="pf-description" /></label>
      <div className="form-row">
        <label>Price ($)<input name="price" type="number" min="0.01" step="0.01" required value={form.price} onChange={update} data-testid="pf-price" /></label>
        <label>Stock<input name="stock" type="number" min="0" step="1" required value={form.stock} onChange={update} data-testid="pf-stock" /></label>
      </div>
      <label>
        Category
        <select name="categoryId" required value={form.categoryId} onChange={update} data-testid="pf-category">
          <option value="">Choose…</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      {category?.isPlant && (
        <fieldset>
          <legend>Care information</legend>
          <label>
            Difficulty
            <select name="careLevel" value={form.careLevel} onChange={update} data-testid="pf-care">
              <option value="">—</option>
              <option value="EASY">Easy</option>
              <option value="MODERATE">Moderate</option>
              <option value="EXPERT">Expert</option>
            </select>
          </label>
          <label>Sunlight<input name="sunlight" value={form.sunlight} onChange={update} /></label>
          <label>Watering<input name="watering" value={form.watering} onChange={update} /></label>
        </fieldset>
      )}
      <Alert testId="pf-error">{error}</Alert>
      <div className="form-actions">
        <button type="button" className="btn btn-outline" onClick={() => navigate('/admin/products')}>Cancel</button>
        <button className="btn" data-testid="pf-submit">{isEdit ? 'Save changes' : 'Create product'}</button>
      </div>
    </form>
  );
}
