export default function StockBadge({ stock }) {
  if (stock <= 0) return <span className="badge badge-danger" data-testid="stock-status">Out of stock</span>;
  if (stock <= 5) return <span className="badge badge-warn" data-testid="stock-status">Only {stock} left</span>;
  return <span className="badge badge-ok" data-testid="stock-status">In stock</span>;
}
