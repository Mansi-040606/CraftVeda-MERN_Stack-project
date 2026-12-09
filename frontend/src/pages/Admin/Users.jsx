import { useCallback, useEffect, useState } from 'react';
import adminApi from '../../services/adminApi';
import { toast, errMsg } from '../../components/Toast';
import { AdminShell, Loading, ErrorState, EmptyState, Pager } from '../../components/admin/AdminShell';

const ROLES = ['CUSTOMER', 'ARTISAN'];
const STATUSES = ['ACTIVE', 'BLOCKED'];

// WHERE USED: /admin/users — user management table (App.jsx).
// HOW USED: AdminShell user list with search/role filter; adminApi.users() to load and updateUser() for role/status changes.
function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { page, limit };
      if (search) params.search = search;
      if (role) params.role = role;
      // QUERY: main — paginated users with optional search and role filter.
      const res = await adminApi.users(params);
      setUsers(res.data.users || []);
      setTotal(res.data.total || 0);
    } catch (err) {
      const message = errMsg(err, 'Failed to load users');
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, role]);

  useEffect(() => {
    load();
  }, [load]);

  // WHERE USED: role and status selects in each user table row.
  // HOW USED: PUT the changed field and reload the list.
  const update = async (id, data) => {
    setBusyId(id);
    try {
      // QUERY: main — update a user's role or status.
      await adminApi.updateUser(id, data);
      toast.success('User updated');
      load();
    } catch (err) {
      toast.error(errMsg(err, 'Failed to update user'));
    } finally {
      setBusyId(null);
    }
  };

  // WHERE USED: Delete button in each user table row.
  // HOW USED: removing an artisan demotes their account; other users are deleted.
  const remove = async (user) => {
    const isArtisan = user.role === 'ARTISAN';
    const message = isArtisan
      ? `Remove ${user.name} from the artisan directory? Their account and profile history will be kept as a customer.`
      : `Delete ${user.email}? This cannot be undone.`;
    if (!window.confirm(message)) return;

    setBusyId(user._id);
    try {
      if (isArtisan) {
        await adminApi.updateUser(user._id, { role: 'CUSTOMER' });
        toast.success('Artisan removed; account retained as a customer');
      } else {
        // QUERY: main — permanently delete a non-artisan user account.
        await adminApi.deleteUser(user._id);
        toast.success('User deleted');
      }
      load();
    } catch (err) {
      toast.error(errMsg(err, isArtisan ? 'Failed to remove artisan' : 'Failed to delete user'));
    } finally {
      setBusyId(null);
    }
  };

  const pages = Math.ceil(total / limit);

  return (
    <AdminShell title="Users">
      <div className="bg-white rounded-sm border border-ink/10 p-4 mb-4 flex flex-wrap gap-3 items-center">
        <input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          onKeyDown={(e) => e.key === 'Enter' && load()}
          placeholder="Search name or email"
          className="border border-ink/10 rounded-sm px-3 py-2 text-sm flex-1 min-w-48"
        />
        <select
          value={role}
          onChange={(e) => {
            setRole(e.target.value);
            setPage(1);
          }}
          className="border border-ink/10 rounded-sm px-3 py-2 text-sm"
        >
          <option value="">All roles</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
        <button onClick={load} className="px-4 py-2 bg-terracotta text-white rounded-sm text-sm">
          Search
        </button>
        <span className="text-sm text-ink-soft">{total} users</span>
      </div>

      {loading && <Loading />}
      {!loading && error && <ErrorState message={error} />}
      {!loading && !error && users.length === 0 && <EmptyState message="No users found" />}

      {!loading && !error && users.length > 0 && (
        <div className="bg-white rounded-sm border border-ink/10 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-ink-soft border-b border-ink/10">
                <th className="p-3">Name</th>
                <th className="p-3">Email</th>
                <th className="p-3">Role</th>
                <th className="p-3">Status</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user._id} className="border-b border-ink/5">
                  <td className="p-3 font-medium text-ink">{user.name}</td>
                  <td className="p-3 text-terracotta-dark">{user.email}</td>
                  <td className="p-3">
                    {user.role === 'ADMIN' ? (
                      <span>{user.role}</span>
                    ) : (
                      <select
                        value={user.role}
                        disabled={busyId === user._id}
                        onChange={(e) => update(user._id, { role: e.target.value })}
                        className="border border-ink/10 rounded px-2 py-1"
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td className="p-3">
                    <select
                      value={user.status}
                      disabled={busyId === user._id}
                      onChange={(e) => update(user._id, { status: e.target.value })}
                      className="border border-ink/10 rounded px-2 py-1"
                    >
                      {!STATUSES.includes(user.status) && (
                        <option value={user.status} disabled>{user.status}</option>
                      )}
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                  <td className="p-3">
                    <button
                      onClick={() => remove(user)}
                      disabled={busyId === user._id}
                      className="text-red-600 hover:text-red-800 disabled:opacity-40"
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

      <Pager page={page} pages={pages} onChange={setPage} />
    </AdminShell>
  );
}

export default AdminUsers;
