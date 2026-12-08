import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Loading, ErrorState } from '../../components/admin/AdminShell';
import { toast, errMsg } from '../../components/Toast';
import { workshopService } from '../../services/workshopService';
import { runCashfreePayment } from '../../services/orderService';
import { useAuth } from '../../context/AuthContext';
import WorkshopImage from '../../components/workshops/WorkshopImage';
import { inr } from '../../utils/format';
import { formatWorkshopAddress, isUpcomingWorkshopSession } from '../../utils/workshop';

const formatDate = (value) =>
  new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

function WorkshopDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();

  const [workshop, setWorkshop] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [booking, setBooking] = useState(false);

  const [participants, setParticipants] = useState(1);
  const [slotIndex, setSlotIndex] = useState('');
  const [payOnline, setPayOnline] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await workshopService.getById(id);
      setWorkshop(res.data.workshop);
    } catch (err) {
      const message = errMsg(err, 'Failed to load workshop');
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const seatsLeft = workshop
    ? (workshop.seatsLeft ?? Math.max(0, workshop.maxParticipants - workshop.currentParticipants))
    : 0;

  const upcomingSlots = useMemo(() => {
    if (!workshop?.schedule) return [];
    return workshop.schedule
      .map((slot, index) => ({ ...slot, index }))
      .filter((slot) => slot.endTime && isUpcomingWorkshopSession(slot))
      .sort((a, b) => new Date(a.date) - new Date(b.date));
  }, [workshop]);

  const isOwnWorkshop = !!user && !!workshop?.artisan?.user && String(workshop.artisan.user) === String(user._id);

  useEffect(() => {
    setParticipants(1);
    setSlotIndex(upcomingSlots.length ? '0' : '');
  }, [upcomingSlots.length, id]);

  const canBook =
    workshop &&
    workshop.isActive &&
    seatsLeft > 0 &&
    upcomingSlots.length > 0 &&
    !isOwnWorkshop;

  const book = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      navigate('/auth', { state: { from: { pathname: `/workshop/${id}` } } });
      return;
    }

    const count = Number(participants);
    if (!Number.isInteger(count) || count < 1) {
      toast.error('Pick at least 1 participant');
      return;
    }
    if (count > seatsLeft) {
      toast.error(`Only ${seatsLeft} seat${seatsLeft === 1 ? '' : 's'} left`);
      return;
    }

    const slot = upcomingSlots.find((s) => String(s.index) === String(slotIndex));
    if (!slot) {
      toast.error('Choose one of the published workshop sessions');
      return;
    }
    const body = {
      scheduleDate: slot.date,
      startTime: slot.startTime,
      endTime: slot.endTime,
      participants: count,
    };

    setBooking(true);
    try {
      const res = await workshopService.book(id, body);
      const createdBooking = res.data?.booking;
      const totalAmount = Number(workshop.price || 0) * count;

      if (payOnline && totalAmount > 0 && createdBooking?._id) {
        try {
          await runCashfreePayment({
            referenceType: 'workshop',
            referenceId: createdBooking._id,
            description: workshop.title,
            user,
          });
          toast.success('Booking confirmed and paid!');
        } catch (payErr) {
          const raw = errMsg(payErr, 'Payment not completed');
          if (/online payments are not configured/i.test(raw)) {
            toast.error('Online payment is not configured on this server; seat reserved — pay at venue.');
          } else {
            toast.error(`${raw} Your seat is reserved — you can pay from My Bookings.`);
          }
        }
      } else {
        toast.success(res.data?.message || 'Booking confirmed — pay at the venue');
      }
      navigate('/my-bookings');
    } catch (err) {
      toast.error(errMsg(err, 'Failed to book workshop'));
      load();
    } finally {
      setBooking(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-cream py-8">
        <div className="max-w-5xl mx-auto px-4"><Loading /></div>
      </div>
    );
  }

  if (error || !workshop) {
    return (
      <div className="min-h-screen bg-cream py-8">
        <div className="max-w-5xl mx-auto px-4">
          <ErrorState message={error || 'Workshop not found'} />
          <div className="text-center mt-4">
            <Link to="/workshops" className="px-4 py-2 bg-terracotta text-white rounded-sm text-sm">
              Back to Workshops
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream py-8">
      <div className="max-w-5xl mx-auto px-4">
        <Link to="/workshops" className="text-sm text-terracotta-dark hover:text-ink">← Back to Workshops</Link>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-4">
          <div className="md:col-span-2 bg-white rounded-sm border border-ink/10 overflow-hidden">
            <WorkshopImage workshop={workshop} className="h-64" width={960} height={540} />
            <div className="p-6">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h1 className="text-2xl font-bold text-ink">{workshop.title}</h1>
                <span className="text-xs px-2 py-1 rounded-full bg-parchment text-ink-soft">
                  {workshop.level}
                </span>
              </div>

              {workshop.artisan && (
                <Link
                  to={`/artisan/${workshop.artisan._id}`}
                  className="inline-block mt-2 text-terracotta-dark hover:text-ink font-medium"
                >
                  by {workshop.artisan.businessName}
                  {workshop.artisan.rating > 0 ? ` · ${Number(workshop.artisan.rating).toFixed(1)} ★` : ''}
                </Link>
              )}

              <p className="text-sm text-ink-soft mt-1">
                ⏱️ {workshop.duration} {workshop.durationUnit} · 🌐 {workshop.language || 'English'} ·
                {' '}{workshop.location?.type || 'online'}
              </p>
              {workshop.location?.type !== 'online' && (
                <section className="mt-5 rounded-sm border border-terracotta/20 bg-cream/70 p-4">
                  <h2 className="font-semibold text-ink">Workshop location</h2>
                  {workshop.location?.venueName && (
                    <p className="mt-1 text-sm font-medium text-ink">{workshop.location.venueName}</p>
                  )}
                  {formatWorkshopAddress(workshop.location) ? (
                    <address className="mt-1 text-sm leading-6 text-ink-soft not-italic">
                      <span className="font-medium text-ink">Address:</span>{' '}
                      {formatWorkshopAddress(workshop.location)}
                    </address>
                  ) : (
                    <p className="mt-1 text-sm text-ink-soft">The artisan has not added the full venue address yet.</p>
                  )}
                  {workshop.location?.phone && (
                    <p className="mt-1 text-sm text-ink-soft">
                      <span className="font-medium text-ink">Phone:</span> {workshop.location.phone}
                    </p>
                  )}
                  {workshop.location?.alternativeLocation?.venueName && (
                    <div className="mt-3 text-sm text-ink-soft">
                      <p className="font-medium text-ink">Alternative workshop location:</p>
                      <p className="mt-1 text-ink">{workshop.location.alternativeLocation.venueName}</p>
                      {workshop.location.alternativeLocation.address && (
                        <p className="mt-1 leading-6">
                          <span className="font-medium text-ink">Address:</span>{' '}
                          {workshop.location.alternativeLocation.address}
                        </p>
                      )}
                    </div>
                  )}
                </section>
              )}

              <p className="text-ink-soft mt-4 whitespace-pre-line">{workshop.description}</p>

              {workshop.materials?.length > 0 && (
                <div className="mt-6">
                  <h2 className="font-bold text-ink mb-2">Materials</h2>
                  <ul className="space-y-1 text-sm text-terracotta-dark">
                    {workshop.materials.map((material, i) => (
                      <li key={i}>
                        • <span className="font-medium">{material.name}</span>
                        {material.description ? ` — ${material.description}` : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {upcomingSlots.length > 0 && (
                <div className="mt-6">
                  <h2 className="font-bold text-ink mb-2">Upcoming Sessions</h2>
                  <p className="mb-2 text-xs text-ink-faint">Published session hours · India Standard Time (IST)</p>
                  <ul className="space-y-1 text-sm text-terracotta-dark">
                    {upcomingSlots.map((slot) => (
                      <li key={slot.index}>
                        📅 {formatDate(slot.date)} · {slot.startTime} – {slot.endTime}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {upcomingSlots.length === 0 && (
                <p className="mt-6 rounded-sm bg-parchment p-3 text-sm text-ink-soft">
                  No upcoming sessions have been published yet. Please check back later.
                </p>
              )}
            </div>
          </div>

          <div className="bg-white rounded-sm border border-ink/10 p-6 h-fit">
            <p className="text-3xl font-bold text-ink">{inr(workshop.price)}</p>
            <p className="text-sm text-ink-soft mt-1">per participant · pay at the venue</p>

            <div className="mt-4 text-sm text-ink-soft">
              {seatsLeft > 0 ? (
                <span className="text-green-700 font-medium">{seatsLeft} seat{seatsLeft === 1 ? '' : 's'} left</span>
              ) : (
                <span className="text-red-600 font-medium">Sold out</span>
              )}
              <div className="w-full bg-linen rounded-full h-2 mt-2">
                <div
                  className="bg-terracotta h-2 rounded-full"
                  style={{ width: `${Math.min(100, ((workshop.currentParticipants || 0) / (workshop.maxParticipants || 1)) * 100)}%` }}
                />
              </div>
              <p className="text-xs text-ink-faint mt-1">
                {workshop.currentParticipants || 0} / {workshop.maxParticipants} enrolled
              </p>
            </div>

            {!workshop.isActive && (
              <p className="mt-4 text-sm text-red-600 font-medium">This workshop is not open for booking.</p>
            )}
            {workshop.isActive && upcomingSlots.length === 0 && (
              <p className="mt-4 text-sm text-ink-soft">Booking opens when the artisan publishes the next session.</p>
            )}

            {isOwnWorkshop && (
              <div className="mt-4">
                <p className="text-sm text-terracotta-dark">This is your workshop.</p>
                <Link to="/artisan/workshops" className="inline-block mt-2 text-sm text-terracotta-dark hover:underline">
                  Manage it in My Workshops →
                </Link>
              </div>
            )}

            {canBook && (
              <form onSubmit={book} className="mt-4 space-y-3">
                <label className="block text-sm text-ink-soft">
                  Choose a published session *
                  <select
                    required
                    value={slotIndex}
                    onChange={(e) => setSlotIndex(e.target.value)}
                    className="mt-1 w-full border border-ink/10 rounded-sm px-3 py-2 text-sm"
                  >
                    {upcomingSlots.map((slot) => (
                      <option key={slot.index} value={slot.index}>
                        {formatDate(slot.date)} · {slot.startTime}–{slot.endTime} IST
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-sm text-ink-soft">
                  Participants
                  <select
                    value={participants}
                    onChange={(e) => setParticipants(Number(e.target.value))}
                    className="mt-1 w-full border border-ink/10 rounded-sm px-3 py-2 text-sm"
                  >
                    {Array.from({ length: seatsLeft }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </label>

                <p className="text-sm text-terracotta-dark">
                  Total: <span className="font-bold">{inr(workshop.price * Number(participants || 0))}</span>
                </p>

                {workshop.price > 0 && (
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setPayOnline(false)}
                      className={`p-2 rounded-sm border text-left ${
                        !payOnline ? 'border-terracotta bg-parchment text-ink font-semibold' : 'border-ink/10 text-ink-soft'
                      }`}
                    >
                      Pay at Venue
                    </button>
                    <button
                      type="button"
                      onClick={() => setPayOnline(true)}
                      className={`p-2 rounded-sm border text-left ${
                        payOnline ? 'border-terracotta bg-parchment text-ink font-semibold' : 'border-ink/10 text-ink-soft'
                      }`}
                    >
                      Pay Online
                    </button>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={booking}
                  className="w-full px-4 py-2 bg-terracotta text-white rounded-sm text-sm hover:bg-terracotta-dark transition disabled:opacity-50"
                >
                  {booking
                    ? 'Booking...'
                    : !isAuthenticated
                      ? 'Sign in to Book'
                      : payOnline && workshop.price > 0
                        ? 'Book & Pay Online'
                        : 'Book Now'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default WorkshopDetail;
