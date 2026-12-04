import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Spinner from './Spinner.jsx';

// Wrap routes that need a logged-in user. Remembers where you were going so
// login can send you back there afterwards.
// NOTE: this only improves UX. Real security is on the server, which checks
// the token on every request - anyone can edit frontend JavaScript.
export function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <Outlet />;
}

export function AdminRoute() {
  const { user, isAdmin, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!isAdmin) {
    return (
      <div className="container page" data-testid="forbidden">
        <h1>Access denied</h1>
        <p className="muted">You need an administrator account to view this page.</p>
      </div>
    );
  }
  return <Outlet />;
}
