import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Spinner from '../../components/Spinner.jsx';
import Alert from '../../components/Alert.jsx';
import { formatDate } from '../../utils/format.js';

const EMPTY = { name: '', email: '', password: '', role: 'CUSTOMER' };

export default function AdminUsers() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [status, setStatus] = useState({ type: '', message: '' });

  const load = useCallback(() => api.get('/admin/users').then((d) => setUsers(d.users)), []);
  useEffect(() => {
    load().catch((e) => setStatus({ type: 'error', message: e.message }));
  }, [load]);

  const act = (fn, success) => async (...args) => {
    try {
      await fn(...args);
      setStatus({ type: 'success', message: success });
      await load();
    } catch (e) {
      const details = e.details?.map((d) => d.message).join('. ');
      setStatus({ type: 'error', message: details || e.message });
    }
  };

  const createUser = act(async (e) => {
    e.preventDefault();
    await api.post('/admin/users', form);
    setForm(EMPTY);
  }, 'User created.');
  const changeRole = act((u, role) => api.patch(`/admin/users/${u.id}/role`, { role }), 'Role updated.');
  const doDelete = act((u) => api.del(`/admin/users/${u.id}`), 'User deleted.');
  const deleteUser = (u) => window.confirm(`Delete ${u.email}?`) && doDelete(u);

  return (
    <>
      <h1>Users</h1>
      <Alert type={status.type} testId="admin-status">{status.message}</Alert>
      <form className="card inline-form" onSubmit={createUser} data-testid="new-user-form">
        <input placeholder="Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} data-testid="nu-name" />
        <input placeholder="Email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} data-testid="nu-email" />
        <input placeholder="Password" type="password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} data-testid="nu-password" />
        <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} aria-label="Role" data-testid="nu-role">
          <option value="CUSTOMER">Customer</option>
          <option value="ADMIN">Admin</option>
        </select>
        <button className="btn" data-testid="nu-submit">Add user</button>
      </form>
      {!users ? <Spinner /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Name</th><th>Email</th><th>Joined</th><th>Orders</th><th>Role</th><th aria-label="Actions" /></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} data-testid="admin-user-row" data-email={u.email}>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td>{formatDate(u.createdAt)}</td>
                  <td>{u._count.orders}</td>
                  <td>
                    <select
                      value={u.role}
                      disabled={u.id === me.id}
                      onChange={(e) => changeRole(u, e.target.value)}
                      aria-label={`Role for ${u.email}`}
                      data-testid="user-role-select"
                    >
                      <option value="CUSTOMER">Customer</option>
                      <option value="ADMIN">Admin</option>
                    </select>
                  </td>
                  <td>
                    <button
                      className="btn btn-outline btn-small danger"
                      disabled={u.id === me.id}
                      onClick={() => deleteUser(u)}
                      data-testid="user-delete"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
