import { NavLink, Outlet } from 'react-router-dom';

export default function AdminLayout() {
  return (
    <div className="container page admin">
      <nav className="admin-nav" aria-label="Admin">
        <NavLink end to="/admin" data-testid="admin-nav-dashboard">📊 Dashboard</NavLink>
        <NavLink to="/admin/products" data-testid="admin-nav-products">🪴 Products</NavLink>
        <NavLink to="/admin/orders" data-testid="admin-nav-orders">📦 Orders</NavLink>
        <NavLink to="/admin/users" data-testid="admin-nav-users">👤 Users</NavLink>
      </nav>
      <section className="admin-content">
        <Outlet />
      </section>
    </div>
  );
}
