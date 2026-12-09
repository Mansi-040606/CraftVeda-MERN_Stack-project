import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import adminApi from '../../services/adminApi';
import { toast, errMsg } from '../../components/Toast';
import { AdminShell, Loading, ErrorState, EmptyState, Pager } from '../../components/admin/AdminShell';
import GITagForm from './GITagForm';

// WHERE USED: /admin/gi-tags — GI tag management (App.jsx).
// HOW USED: searchable/paginated tag list; names open detail pages and tags
// can be added, edited, activated/deactivated, or deleted when unreferenced.
function AdminGITags() {
  const [giTags, setGITags] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { page, limit: 10 };
      if (search) params.search = search;
      const res = await adminApi.giTags(params);
      setGITags(res.data.giTags || []);
      setPages(res.data.pages || 0);
      setTotal(res.data.total || 0);
    } catch (err) {
      const message = errMsg(err, 'Failed to load GI tags');
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    load();
  }, [load]);

  const create = async (payload) => {
    await adminApi.createGITag(payload);
    toast.success('GI tag created');
    setShowForm(false);
    load();
  };

  const toggle = async (giTag) => {
    setBusyId(giTag._id);
    try {
      await adminApi.patchGITag(giTag._id, { isActive: !giTag.isActive });
      toast.success(giTag.isActive ? 'GI tag deactivated' : 'GI tag activated');
      load();
    } catch (err) {
      toast.error(errMsg(err, 'Failed to update GI tag'));
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (giTag) => {
    if (!window.confirm(`Delete "${giTag.name}"?`)) return;
    setBusyId(giTag._id);
    try {
      await adminApi.deleteGITag(giTag._id);
      toast.success('GI tag deleted');
      if (giTags.length === 1 && page > 1) setPage((current) => current - 1);
      else load();
    } catch (err) {
      toast.error(errMsg(err, 'Failed to delete GI tag'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminShell title="GI Tags">
      <div className="bg-white rounded-sm border border-ink/10 p-4 mb-4 flex flex-wrap gap-3 items-center">
        <input
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          onKeyDown={(event) => event.key === 'Enter' && load()}
          placeholder="Search name, type or state"
          className="border border-ink/10 rounded-sm px-3 py-2 text-sm flex-1 min-w-48"
        />
        <button onClick={load} className="px-4 py-2 bg-parchment text-ink-soft rounded-sm text-sm">
          Search
        </button>
        <span className="text-sm text-ink-soft">{total} GI tags</span>
        <button
          onClick={() => setShowForm((visible) => !visible)}
          className="px-4 py-2 bg-terracotta text-white rounded-sm text-sm font-medium hover:bg-terracotta-dark transition"
        >
          {showForm ? 'Close Form' : 'Add GI Tag'}
        </button>
      </div>

      {showForm && (
        <div className="mb-4">
          <GITagForm
            onSubmit={create}
            onCancel={() => setShowForm(false)}
          />
        </div>
      )}

      {loading && <Loading />}
      {!loading && error && <ErrorState message={error} />}
      {!loading && !error && giTags.length === 0 && <EmptyState message="No GI tags found" />}

      {!loading && !error && giTags.length > 0 && (
        <div className="bg-white rounded-sm border border-ink/10 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-ink-soft border-b border-ink/10">
                <th className="p-3">Name</th>
                <th className="p-3">Type</th>
                <th className="p-3">State</th>
                <th className="p-3">Products</th>
                <th className="p-3">Active</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {giTags.map((giTag) => (
                <tr key={giTag._id} className="border-b border-ink/5">
                  <td className="p-3 font-medium">
                    <Link
                      to={`/admin/gi-tags/${giTag._id}`}
                      className="text-terracotta-dark hover:underline"
                    >
                      {giTag.name}
                    </Link>
                  </td>
                  <td className="p-3 text-terracotta-dark">{giTag.type}</td>
                  <td className="p-3 text-terracotta-dark">{giTag.location?.state}</td>
                  <td className="p-3 text-terracotta-dark">{(giTag.products || []).length}</td>
                  <td className="p-3">
                    <button
                      type="button"
                      onClick={() => toggle(giTag)}
                      disabled={busyId === giTag._id}
                      className={`px-2 py-1 rounded text-xs disabled:opacity-40 ${giTag.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-700'}`}
                    >
                      {giTag.isActive ? 'Active' : 'Inactive'}
                    </button>
                  </td>
                  <td className="p-3">
                    <div className="flex items-center gap-3">
                      <Link
                        to={`/admin/gi-tags/${giTag._id}/edit`}
                        className="text-terracotta-dark hover:underline"
                      >
                        Edit
                      </Link>
                      <button
                        type="button"
                        onClick={() => remove(giTag)}
                        disabled={busyId === giTag._id}
                        className="text-red-600 hover:underline disabled:opacity-40"
                      >
                        Delete
                      </button>
                    </div>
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

export default AdminGITags;
