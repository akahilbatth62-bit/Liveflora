import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Alert from '../components/Alert.jsx';

export default function Register() {
  const { user, register } = useAuth();
  const location = useLocation();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={location.state?.from || '/shop'} replace />;
  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await register(form.name, form.email, form.password); // re-render redirects
    } catch (err) {
      const details = err.details?.map((d) => d.message).join('. ');
      setError(details || err.message);
      setBusy(false);
    }
  }

  return (
    <div className="container page auth-page">
      <form className="card form" onSubmit={handleSubmit} data-testid="register-form">
        <h1>Create your account</h1>
        <label>
          Name
          <input name="name" required autoComplete="name" value={form.name} onChange={update} data-testid="register-name" />
        </label>
        <label>
          Email
          <input name="email" type="email" required autoComplete="email" value={form.email} onChange={update} data-testid="register-email" />
        </label>
        <label>
          Password
          <input name="password" type="password" required minLength={8} autoComplete="new-password" value={form.password} onChange={update} data-testid="register-password" />
          <span className="muted small">At least 8 characters, including a letter and a number.</span>
        </label>
        <Alert testId="register-error">{error}</Alert>
        <button className="btn btn-block" disabled={busy} data-testid="register-submit">{busy ? 'Creating…' : 'Sign up'}</button>
        <p className="muted small">Already have an account? <Link to="/login">Log in</Link></p>
      </form>
    </div>
  );
}
