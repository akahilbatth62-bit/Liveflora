import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="container page empty">
      <h1>🍂 Page not found</h1>
      <p className="muted">This page seems to have wilted.</p>
      <Link to="/" className="btn">Go home</Link>
    </div>
  );
}
