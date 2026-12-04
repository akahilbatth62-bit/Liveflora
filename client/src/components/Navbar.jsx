import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';

export default function Navbar() {
  const { user, isAdmin, logout } = useAuth();
  const { cart } = useCart();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  function handleLogout() {
    logout();
    close();
    navigate('/');
  }

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand" onClick={close}>
          <span className="brand-leaf" aria-hidden="true">🌿</span> LiveFlora
        </Link>
        <button
          className="nav-toggle"
          aria-label="Toggle menu"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          ☰
        </button>
        <nav className={`nav-links ${open ? 'open' : ''}`} aria-label="Main">
          <NavLink to="/shop" onClick={close}>Shop</NavLink>
          {user && <NavLink to="/orders" onClick={close} data-testid="nav-orders">My Orders</NavLink>}
          {isAdmin && <NavLink to="/admin" onClick={close} data-testid="nav-admin">Admin</NavLink>}
          {user ? (
            <>
              <NavLink to="/profile" onClick={close} data-testid="nav-profile">Hi, {user.name.split(' ')[0]}</NavLink>
              <button className="link-button" onClick={handleLogout} data-testid="nav-logout">Log out</button>
            </>
          ) : (
            <>
              <NavLink to="/login" onClick={close} data-testid="nav-login">Log in</NavLink>
              <NavLink to="/register" onClick={close} className="btn btn-small">Sign up</NavLink>
            </>
          )}
          <NavLink to="/cart" onClick={close} className="cart-link" data-testid="nav-cart">
            🛒 Cart <span className="cart-count" data-testid="cart-count">{cart.itemCount}</span>
          </NavLink>
        </nav>
      </div>
    </header>
  );
}
