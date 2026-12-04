import { useState } from 'react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import Alert from '../components/Alert.jsx';

const FIELDS = [
  ['name', 'Full name'],
  ['phone', 'Phone'],
  ['addressLine1', 'Address'],
  ['addressLine2', 'Apartment, suite (optional)'],
  ['city', 'City'],
  ['state', 'State / Region'],
  ['postalCode', 'Postal code'],
  ['country', 'Country'],
];

export default function Profile() {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState(() => Object.fromEntries(FIELDS.map(([k]) => [k, user[k] ?? ''])));
  const [status, setStatus] = useState({ type: '', message: '' });

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      const { user: updated } = await api.put('/profile', form);
      setUser(updated);
      setStatus({ type: 'success', message: 'Profile saved.' });
    } catch (err) {
      setStatus({ type: 'error', message: err.message });
    }
  }

  return (
    <div className="container page auth-page">
      <form className="card form" onSubmit={handleSubmit} data-testid="profile-form">
        <h1>My profile</h1>
        <p className="muted">{user.email} · {user.role === 'ADMIN' ? 'Administrator' : 'Customer'}</p>
        <h2>Saved shipping address</h2>
        {FIELDS.map(([key, label]) => (
          <label key={key}>
            {label}
            <input
              value={form[key]}
              onChange={(e) => setForm({ ...form, [key]: e.target.value })}
              required={key === 'name'}
              data-testid={`profile-${key}`}
            />
          </label>
        ))}
        <Alert type={status.type} testId="profile-status">{status.message}</Alert>
        <button className="btn btn-block" data-testid="profile-save">Save profile</button>
      </form>
    </div>
  );
}
