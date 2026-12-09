import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import adminApi from '../../services/adminApi';
import { errMsg, toast } from '../../components/Toast';
import { AdminShell, ErrorState, Loading } from '../../components/admin/AdminShell';
import GITagForm from './GITagForm';

function AdminGITagEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [giTag, setGITag] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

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

  const save = async (payload) => {
    await adminApi.updateGITag(id, payload);
    toast.success('GI tag updated');
    navigate(`/admin/gi-tags/${id}`);
  };

  return (
    <AdminShell title="Edit GI Tag">
      <div className="mb-4">
        <Link to={`/admin/gi-tags/${id}`} className="text-sm font-medium text-terracotta-dark hover:underline">
          ← Back to GI tag details
        </Link>
      </div>
      {loading && <Loading />}
      {!loading && error && <ErrorState message={error} />}
      {!loading && !error && giTag && (
        <GITagForm
          key={giTag._id}
          initialTag={giTag}
          onSubmit={save}
          onCancel={() => navigate(`/admin/gi-tags/${id}`)}
        />
      )}
    </AdminShell>
  );
}

export default AdminGITagEdit;
