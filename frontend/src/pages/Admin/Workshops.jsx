import { useCallback, useEffect, useState } from 'react';
import adminApi from '../../services/adminApi';
import { toast, errMsg } from '../../components/Toast';
import { AdminShell, Loading, ErrorState, EmptyState, Pager } from '../../components/admin/AdminShell';
import { formatWorkshopAddress } from '../../utils/workshop';

const inr = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;

// WHERE USED: /admin/workshops — workshop management (App.jsx).
// HOW USED: AdminShell workshop table with search and active toggle; adminApi.workshops() to list, patchWorkshop() to activate/deactivate.
function AdminWorkshops() {
  const [workshops, setWorkshops] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { page, limit: 10 };
      if (search) params.search = search;
      // QUERY: main — paginated workshops with optional search.
      const res = await adminApi.workshops(params);
      setWorkshops(res.data.workshops || []);
      setPages(res.data.pages || 0);
      setTotal(res.data.total || 0);
    } catch (err) {
      const message = errMsg(err, 'Failed to load workshops');
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    load();
  }, [load]);

  // WHERE USED: Active/Inactive toggle button in each workshop row.
  // HOW USED: flip isActive via patch and reload the list.
  const toggle = async (workshop) => {
    setBusyId(workshop._id);
    try {
      // QUERY: main — activate or deactivate a workshop.
      await adminApi.patchWorkshop(workshop._id, { isActive: !workshop.isActive });
      toast.success(workshop.isActive ? 'Workshop hidden' : 'Workshop activated');
      load();
    } catch (err) {
      toast.error(errMsg(err, 'Failed to update workshop'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminShell title="Workshops">
      <div className="bg-white rounded-sm border border-ink/10 p-4 mb-4 flex flex-wrap gap-3 items-center">
        <input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          onKeyDown={(e) => e.key === 'Enter' && load()}
          placeholder="Search workshops"
          className="border border-ink/10 rounded-sm px-3 py-2 text-sm flex-1 min-w-48"
        />
        <button onClick={load} className="px-4 py-2 bg-terracotta text-white rounded-sm text-sm">
          Search
        </button>
        <span className="text-sm text-ink-soft">{total} workshops</span>
      </div>

      {loading && <Loading />}
      {!loading && error && <ErrorState message={error} />}
      {!loading && !error && workshops.length === 0 && <EmptyState message="No workshops found" />}

      {!loading && !error && workshops.length > 0 && (
        <div className="bg-white rounded-sm border border-ink/10 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-ink-soft border-b border-ink/10">
                <th className="p-3">Workshop</th>
                <th className="p-3">Venue &amp; sessions</th>
                <th className="p-3">Artisan</th>
                <th className="p-3">Level</th>
                <th className="p-3">Price</th>
                <th className="p-3">Seats</th>
                <th className="p-3">Active</th>
              </tr>
            </thead>
            <tbody>
              {workshops.map((workshop) => (
                <tr key={workshop._id} className="border-b border-ink/5">
                  <td className="p-3 font-medium text-ink">
                    {workshop.title}
                    <span className="block text-xs text-ink-faint">{workshop.craftType}</span>
                  </td>
                  <td className="p-3 text-xs text-ink-soft">
                    <span className="block">{formatWorkshopAddress(workshop.location) || workshop.location?.type || '—'}</span>
                    {(workshop.schedule || []).map((slot, index) => (
                      <span key={`${slot.date}-${index}`} className="mt-1 block text-ink-faint">
                        {new Date(slot.date).toLocaleDateString('en-IN')} · {slot.startTime}–{slot.endTime} IST
                      </span>
                    ))}
                  </td>
                  <td className="p-3 text-terracotta-dark">{workshop.artisan?.businessName || '—'}</td>
                  <td className="p-3 text-terracotta-dark">{workshop.level}</td>
                  <td className="p-3 text-ink">{inr(workshop.price)}</td>
                  <td className="p-3 text-terracotta-dark">{workshop.currentParticipants}/{workshop.maxParticipants}</td>
                  <td className="p-3">
                    <button
                      onClick={() => toggle(workshop)}
                      disabled={busyId === workshop._id}
                      className={`px-2 py-1 rounded text-xs disabled:opacity-40 ${workshop.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-700'}`}
                    >
                      {workshop.isActive ? 'Active' : 'Inactive'}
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

export default AdminWorkshops;
