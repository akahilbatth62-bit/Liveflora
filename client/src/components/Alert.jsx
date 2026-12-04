export default function Alert({ type = 'error', children, testId }) {
  if (!children) return null;
  return (
    <div className={`alert alert-${type}`} role={type === 'error' ? 'alert' : 'status'} data-testid={testId}>
      {children}
    </div>
  );
}
