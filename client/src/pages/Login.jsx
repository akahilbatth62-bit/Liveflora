import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Alert from '../components/Alert.jsx';

export default function Login() {
  const { user, login } = useAuth();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Once logged in, this render redirects: back to where the user was going,
  // or to a sensible default for their role. (Doing the redirect in ONE place
  // avoids racing a navigate() call against this <Navigate>.)
  const from = location.state?.from;
  if (user) return <Navigate to={from || (user.role === 'ADMIN' ? '/admin' : '/shop')} replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(email, password); // sets the user -> re-render -> <Navigate> above
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="container page auth-page">
      <form className="card form" onSubmit={handleSubmit} data-testid="login-form">
        <h1>Welcome back</h1>
        <label>
          Email
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} data-testid="login-email" />
        </label>
        <label>
          Password
          <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} data-testid="login-password" />
        </label>
        <Alert testId="login-error">{error}</Alert>
        <button className="btn btn-block" disabled={busy} data-testid="login-submit">{busy ? 'Logging in…' : 'Log in'}</button>
        <p className="muted small">New here? <Link to="/register" state={location.state}>Create an account</Link></p>
      </form>
    </div>
  );
}
