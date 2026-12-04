import { titleCase } from '../utils/format.js';

export default function StatusBadge({ status }) {
  return (
    <span className={`status status-${status.toLowerCase()}`} data-testid="order-status">
      {titleCase(status)}
    </span>
  );
}
