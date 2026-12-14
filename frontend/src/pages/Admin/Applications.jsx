import { useCallback, useEffect, useState } from 'react';
import adminApi from '../../services/adminApi';
import { toast, errMsg } from '../../components/Toast';
import { AdminShell, Loading, ErrorState, EmptyState } from '../../components/admin/AdminShell';
import { LogoMark, Wordmark } from '../../components/common/Logo';
import './Applications.css';

const STATUSES = ['', 'PENDING', 'APPROVED', 'REJECTED'];

// WHERE USED: /admin/applications and /admin/artisans — artisan application review (App.jsx).
// HOW USED: AdminShell application cards filtered by status; adminApi.applications() to load,
// approveApplication()/rejectApplication() to decide, and setArtisanVerified() to flip the
// verification flag that drives the artisan dashboard badge.
function AdminApplications() {
  const [applications, setApplications] = useState([]);
  const [artisansByUser, setArtisansByUser] = useState({});
  const [status, setStatus] = useState('PENDING');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [approvalTarget, setApprovalTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = status ? { status } : {};
      // QUERY: main — list artisan applications (optional status filter); the
      // artisan profile list is best-effort so a failure there never hides the queue.
      const [appsRes, artisansRes] = await Promise.all([
        adminApi.applications(params),
        adminApi.artisans().catch(() => null),
      ]);
      setApplications(appsRes.data.applications || []);

      // Map applicant user id → artisan profile so APPROVED cards can toggle it.
      const byUser = {};
      for (const profile of artisansRes?.data?.artisans || []) {
        if (profile.user?._id) {
          byUser[profile.user._id] = { _id: profile._id, isVerified: profile.isVerified };
        }
      }
      setArtisansByUser(byUser);
    } catch (err) {
      const message = errMsg(err, 'Failed to load applications');
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!approvalTarget) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && busyId !== approvalTarget._id) {
        setApprovalTarget(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [approvalTarget, busyId]);

  const approveApplication = async () => {
    if (!approvalTarget) return;
    const application = approvalTarget;
    setBusyId(application._id);
    try {
      await adminApi.approveApplication(application._id);
      toast.success('Application approved — user is now an artisan');
      setApprovalTarget(null);
      load();
    } catch (err) {
      toast.error(errMsg(err, 'Failed to approve application'));
    } finally {
      setBusyId(null);
    }
  };

  const rejectApplication = async (application) => {
    if (!window.confirm(`Reject application from ${application.user?.name || 'this user'}?`)) return;
    setBusyId(application._id);
    try {
      await adminApi.rejectApplication(application._id);
      toast.success('Application rejected');
      load();
    } catch (err) {
      toast.error(errMsg(err, 'Failed to reject application'));
    } finally {
      setBusyId(null);
    }
  };

  const approvalBusy = approvalTarget && busyId === approvalTarget._id;

  // HOW USED: Verify / Unverify button on APPROVED cards. Flips the artisan
  // profile flag locally so the card (and later the dashboard badge) update.
  const toggleVerify = async (application) => {
    const userId = application.user?._id;
    const profile = artisansByUser[userId];
    if (!profile) return;

    const next = !profile.isVerified;
    setBusyId(application._id);
    try {
      // QUERY: main — persist the new verification flag on the artisan profile.
      await adminApi.setArtisanVerified(profile._id, next);
      toast.success(next ? 'Artisan verified' : 'Artisan verification removed');
      setArtisansByUser((prev) => ({ ...prev, [userId]: { ...prev[userId], isVerified: next } }));
    } catch (err) {
      toast.error(errMsg(err, 'Failed to update verification'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminShell title="Artisan Applications">
      <div className="bg-white rounded-sm border border-ink/10 p-4 mb-4 flex flex-wrap gap-3 items-center">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="border border-ink/10 rounded-sm px-3 py-2 text-sm"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s || 'All'}</option>
          ))}
        </select>
        <button onClick={load} className="px-4 py-2 bg-terracotta text-white rounded-sm text-sm">
          Refresh
        </button>
        <span className="text-sm text-ink-soft">{applications.length} applications</span>
      </div>

      {loading && <Loading />}
      {!loading && error && <ErrorState message={error} />}
      {!loading && !error && applications.length === 0 && <EmptyState message="No applications found" />}

      {!loading && !error && applications.length > 0 && (
        <div className="space-y-4">
          {applications.map((application) => (
            <div key={application._id} className="bg-white rounded-sm border border-ink/10 p-5">
              <div className="flex flex-wrap justify-between gap-4">
                <div>
                  <p className="font-bold text-ink">{application.businessName}</p>
                  <p className="text-sm text-ink-soft">
                    {application.user?.name} · {application.user?.email}
                  </p>
                  <p className="text-sm text-terracotta-dark mt-2">{application.description}</p>
                  <p className="text-xs text-ink-soft mt-2">
                    Crafts: {(application.craftTypes || []).join(', ')} · Experience: {application.yearsOfExperience} yrs
                    {application.location?.city ? ` · ${application.location.city}` : ''}
                  </p>
                  {application.adminNotes && (
                    <p className="text-xs text-ink-faint mt-1">Notes: {application.adminNotes}</p>
                  )}
                </div>
                <div className="text-right">
                  <span className={`px-3 py-1 rounded-full text-xs ${
                    application.status === 'APPROVED'
                      ? 'bg-green-100 text-green-800'
                      : application.status === 'REJECTED'
                        ? 'bg-red-100 text-red-700'
                        : 'bg-parchment text-ink-soft'
                  }`}>
                    {application.status}
                  </span>
                  {application.status === 'PENDING' && (
                    <div className="flex gap-3 mt-3 justify-end">
                      <button
                        onClick={() => setApprovalTarget(application)}
                        disabled={busyId === application._id}
                        className="px-3 py-1 bg-green-600 text-white rounded text-sm disabled:opacity-40"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => rejectApplication(application)}
                        disabled={busyId === application._id}
                        className="px-3 py-1 bg-red-600 text-white rounded text-sm disabled:opacity-40"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                  {application.status === 'APPROVED' && artisansByUser[application.user?._id] && (
                    <div className="mt-3 flex items-center justify-end gap-3">
                      <span
                        className={`text-xs font-semibold ${
                          artisansByUser[application.user._id].isVerified ? 'text-green-700' : 'text-ink-faint'
                        }`}
                      >
                        {artisansByUser[application.user._id].isVerified ? 'Verified' : 'Not verified'}
                      </span>
                      <button
                        onClick={() => toggleVerify(application)}
                        disabled={busyId === application._id}
                        className={`px-3 py-1 rounded text-sm text-white disabled:opacity-40 ${
                          artisansByUser[application.user._id].isVerified
                            ? 'bg-ink-soft hover:bg-ink'
                            : 'bg-green-600 hover:bg-green-700'
                        }`}
                      >
                        {busyId === application._id
                          ? 'Saving…'
                          : artisansByUser[application.user._id].isVerified
                            ? 'Unverify'
                            : 'Verify'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {approvalTarget && (
        <div
          className="artisan-approval-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !approvalBusy) {
              setApprovalTarget(null);
            }
          }}
        >
          <section
            className="artisan-approval-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="artisan-approval-title"
            aria-describedby="artisan-approval-description"
          >
            <div className="artisan-approval-flourish artisan-approval-flourish-top" aria-hidden="true">❧</div>
            <div className="artisan-approval-flourish artisan-approval-flourish-bottom" aria-hidden="true">❧</div>

            <header className="artisan-approval-brand">
              <div className="artisan-approval-wordmark" aria-label="CraftVeda">
                <LogoMark className="h-10 w-16" decorative />
                <span>
                  <Wordmark className="text-2xl" />
                  <small>HERITAGE CRAFTS</small>
                </span>
              </div>
              <span className="artisan-approval-brand-rule" aria-hidden="true" />
              <button
                type="button"
                className="artisan-approval-close"
                aria-label="Close approval dialog"
                disabled={approvalBusy}
                onClick={() => setApprovalTarget(null)}
              >
                ×
              </button>
            </header>

            <div className="artisan-approval-content">
              <div className="artisan-approval-emblem" aria-hidden="true">
                <svg viewBox="0 0 96 96" fill="none">
                  <circle cx="48" cy="48" r="46" fill="#E8E9D8" />
                  <path d="M22 76c2-15 12-23 26-23s24 8 26 23" fill="#708875" />
                  <path d="M31 49c-2-20 8-32 19-32 15 0 22 12 19 31l-4 5H34l-3-4Z" fill="#F6F1E5" stroke="#355641" strokeWidth="3" strokeLinejoin="round" />
                  <path d="M30 45c1-21 10-31 22-31 10 0 18 7 20 20-8-2-12-9-13-15-3 10-13 18-29 26Z" fill="#647B66" stroke="#355641" strokeWidth="3" strokeLinejoin="round" />
                  <path d="M42 35c1 5 5 8 10 8" stroke="#355641" strokeWidth="2.5" strokeLinecap="round" />
                  <circle cx="69" cy="68" r="15" fill="#365943" stroke="#F8F3E9" strokeWidth="3" />
                  <path d="m62 68 5 5 9-10" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span className="artisan-approval-rays artisan-approval-rays-left" />
                <span className="artisan-approval-rays artisan-approval-rays-right" />
              </div>

              <p className="artisan-approval-eyebrow">CraftVeda artisan community</p>
              <h2 id="artisan-approval-title">Approve Artisan?</h2>
              <p id="artisan-approval-description" className="artisan-approval-description">
                You are about to welcome this artisan into our community.
              </p>

              <div className="artisan-approval-details">
                <div className="artisan-approval-person">
                  {approvalTarget.user?.avatar ? (
                    <img
                      src={approvalTarget.user.avatar}
                      alt=""
                      className="artisan-approval-avatar"
                    />
                  ) : (
                    <span className="artisan-approval-avatar artisan-approval-avatar-fallback" aria-hidden="true">
                      {(approvalTarget.user?.name || '?').charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div className="artisan-approval-person-copy">
                    <h3>{approvalTarget.businessName || 'Artisan business'}</h3>
                    <p>{approvalTarget.user?.name || 'Applicant'}</p>
                    <small>{approvalTarget.user?.email}</small>
                  </div>
                </div>

                <span className="artisan-approval-details-divider" aria-hidden="true" />

                <dl className="artisan-approval-facts">
                  <div>
                    <dt aria-label="Craft type">
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18h1.4a2 2 0 0 0 1.5-3.3 1 1 0 0 1 .8-1.7H18a3 3 0 0 0 3-3c0-5.5-4-10-9-10Z" /><circle cx="7.5" cy="11" r="1" /><circle cx="10" cy="7.5" r="1" /><circle cx="15" cy="8" r="1" /></svg>
                    </dt>
                    <dd><span>Craft</span><strong>{(approvalTarget.craftTypes || []).join(', ') || 'Not provided'}</strong></dd>
                  </div>
                  <div>
                    <dt aria-label="Location">
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>
                    </dt>
                    <dd><span>Location</span><strong>{[approvalTarget.location?.city, approvalTarget.location?.state].filter(Boolean).join(', ') || 'Not provided'}</strong></dd>
                  </div>
                  <div>
                    <dt aria-label="Application status">
                      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
                    </dt>
                    <dd><span>Status</span><strong className="artisan-approval-status">{approvalTarget.status}</strong></dd>
                  </div>
                </dl>
              </div>

              <p className="artisan-approval-note">
                <span aria-hidden="true">i</span>
                Once approved, this artisan can access their artisan dashboard and manage their craft business.
              </p>

              <div className="artisan-approval-actions">
                <button
                  type="button"
                  className="artisan-approval-cancel"
                  disabled={approvalBusy}
                  autoFocus
                  onClick={() => setApprovalTarget(null)}
                >
                  <span aria-hidden="true">×</span> Cancel
                </button>
                <button
                  type="button"
                  className="artisan-approval-confirm"
                  disabled={approvalBusy}
                  onClick={approveApplication}
                >
                  <span aria-hidden="true">{approvalBusy ? '…' : '✓'}</span>
                  {approvalBusy ? 'Approving…' : 'Approve'}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </AdminShell>
  );
}

export default AdminApplications;
