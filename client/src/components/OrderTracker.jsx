import { ORDER_STEPS, titleCase } from '../utils/format.js';

// Visual progress bar: Placed -> Processing -> Shipped -> Delivered.
export default function OrderTracker({ status }) {
  if (status === 'CANCELLED') {
    return <p className="alert alert-error" data-testid="order-cancelled">This order was cancelled.</p>;
  }
  const current = ORDER_STEPS.indexOf(status);
  return (
    <ol className="tracker" data-testid="order-tracker" aria-label="Order progress">
      {ORDER_STEPS.map((step, i) => (
        <li
          key={step}
          className={i < current ? 'done' : i === current ? 'current' : ''}
          aria-current={i === current ? 'step' : undefined}
        >
          <span className="tracker-dot">{i < current ? '✓' : i + 1}</span>
          <span className="tracker-label">{titleCase(step)}</span>
        </li>
      ))}
    </ol>
  );
}
