import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import adminApi from '../../services/adminApi';
import { errMsg, toast } from '../../components/Toast';
import { AdminShell, ErrorState, Loading } from '../../components/admin/AdminShell';

function Detail({ label, children }) {
  return (
    <div className="border-b border-ink/8 py-4 last:border-b-0">
      <dt className="text-xs font-semibold uppercase tracking-wide text-ink-faint">{label}</dt>
      <dd className="mt-1 whitespace-pre-wrap text-sm leading-6 text-ink">{children || '—'}</dd>
    </div>
  );
}

function AdminGITagDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [giTag, setGITag] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await adminApi.getGITag(id);
      setGITag(response.data.giTag);
    } catch (requestError) {
      const message = errMsg(requestError, 'Failed to load GI tag');
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const remove = async () => {
    if (!giTag || !window.confirm(`Delete "${giTag.name}"?`)) return;
    setDeleting(true);
    try {
      await adminApi.deleteGITag(giTag._id);
      toast.success('GI tag deleted');
      navigate('/admin/gi-tags');
    } catch (requestError) {
      toast.error(errMsg(requestError, 'Failed to delete GI tag'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AdminShell title={giTag?.name || 'GI Tag Details'}>
      {loading && <Loading />}
      {!loading && error && <ErrorState message={error} />}
      {!loading && !error && giTag && (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <Link to="/admin/gi-tags" className="text-sm font-medium text-terracotta-dark hover:underline">
              ← Back to GI Tags
            </Link>
            <div className="flex gap-2">
              <Link
                to={`/admin/gi-tags/${giTag._id}/edit`}
                className="rounded-sm bg-terracotta px-4 py-2 text-sm font-medium text-white hover:bg-terracotta-dark"
              >
                Edit GI Tag
              </Link>
              <button
                type="button"
                onClick={remove}
                disabled={deleting}
                className="rounded-sm border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
              >
                {deleting ? 'Deleting…' : 'Delete GI Tag'}
              </button>
            </div>
          </div>

          <article className="rounded-sm border border-ink/10 bg-white p-5 sm:p-8">
            <div className="mb-6 flex flex-wrap items-start justify-between gap-3 border-b border-ink/10 pb-5">
              <div>
                <p className="text-sm font-semibold uppercase tracking-wide text-terracotta-dark">{giTag.type}</p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-ink">{giTag.name}</h2>
                <p className="mt-2 text-sm text-ink-soft">
                  {[giTag.location?.district, giTag.location?.region, giTag.location?.state]
                    .filter(Boolean)
                    .join(', ') || 'Location not set'}
                </p>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${giTag.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-700'}`}>
                {giTag.isActive ? 'Active' : 'Inactive'}
              </span>
            </div>

            <dl className="grid gap-x-8 md:grid-cols-2">
              <div className="md:col-span-2">
                <Detail label="Description">{giTag.description}</Detail>
              </div>
              <Detail label="State">{giTag.location?.state}</Detail>
              <Detail label="District">{giTag.location?.district}</Detail>
              <Detail label="Region">{giTag.location?.region}</Detail>
              <Detail label="Associated products">
                {(giTag.products || []).join(', ')}
              </Detail>
              <Detail label="History">{giTag.history}</Detail>
              <Detail label="Technique">{giTag.technique}</Detail>
              <Detail label="Significance">{giTag.significance}</Detail>
              <div className="md:col-span-2">
                <Detail label="Wikipedia">
                  {giTag.wikipediaUrl ? (
                    <a
                      href={giTag.wikipediaUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="break-all text-terracotta-dark hover:underline"
                    >
                      {giTag.wikipediaUrl}
                    </a>
                  ) : null}
                </Detail>
              </div>
              <div className="md:col-span-2">
                <Detail label="Linked artisans">
                  {(giTag.artisans || []).filter(Boolean).map((artisan) => artisan.businessName).filter(Boolean).join(', ')}
                </Detail>
              </div>
            </dl>
          </article>
        </>
      )}
    </AdminShell>
  );
}

export default AdminGITagDetail;
