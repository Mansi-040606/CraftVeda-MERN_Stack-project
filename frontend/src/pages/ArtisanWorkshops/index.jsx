import { useCallback, useEffect, useState } from 'react';
import ArtisanShell from '../../components/artisan/ArtisanShell';
import { Loading, ErrorState, EmptyState } from '../../components/admin/AdminShell';
import { toast, errMsg } from '../../components/Toast';
import { workshopService } from '../../services/workshopService';
import { inr } from '../../utils/format';
import { formatWorkshopAddress } from '../../utils/workshop';

// WHERE USED: /artisan/workshops — protected artisan workshop manager in App.jsx.
// HOW USED: lists the artisan's workshops via workshopService.getMine() and
// creates/edits/deletes them (create/update/remove), loads per-workshop bookings
// with getMineBookings() and updates status/join link via updateMineBooking();
// renders the add/edit form and bookings table inside ArtisanShell.

const LEVELS = ['beginner', 'intermediate', 'advanced', 'all'];
const DURATION_UNITS = ['minutes', 'hours', 'days'];
const LOCATION_TYPES = ['online', 'offline', 'hybrid'];

const formatDate = (value) =>
  new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

const toDateInput = (value) => (value ? new Date(value).toISOString().slice(0, 10) : '');

const emptyForm = {
  title: '',
  description: '',
  craftType: '',
  duration: 2,
  durationUnit: 'hours',
  maxParticipants: 10,
  price: '',
  level: 'all',
  language: 'English',
  locationType: 'online',
  venueName: '',
  address: '',
  phone: '',
  alternativeVenueName: '',
  alternativeAddress: '',
  images: '',
  isActive: true,
  schedule: [],
};

const validateForm = (form) => {
  if (form.title.trim().length < 3) return 'Title must be at least 3 characters';
  if (!form.description.trim()) return 'Description is required';
  if (!form.craftType.trim()) return 'Craft type is required';
  if (Number(form.duration) < 1) return 'Duration must be at least 1';
  if (Number(form.maxParticipants) < 1) return 'Max participants must be at least 1';
  const price = Number(form.price);
  if (!Number.isFinite(price) || price < 0) return 'Price must be 0 or more';
  if (form.locationType !== 'online') {
    if (!form.venueName.trim() || !form.address.trim()) return 'Enter the venue name and complete written address';
    if (Boolean(form.alternativeVenueName.trim()) !== Boolean(form.alternativeAddress.trim())) {
      return 'Enter both the alternative venue name and its complete address';
    }
  }
  if (form.schedule.length === 0) return 'Add at least one fixed session with a date and time';
  for (const slot of form.schedule) {
    if (!slot.date) return 'Every session needs a date';
    if (!slot.startTime || !slot.endTime) return 'Every session needs start and end times';
    if (slot.endTime <= slot.startTime) return 'Every session end time must be later than its start time';
  }
  return null;
};

const buildPayload = (form) => ({
  title: form.title.trim(),
  description: form.description.trim(),
  craftType: form.craftType.trim(),
  duration: Number(form.duration),
  durationUnit: form.durationUnit,
  maxParticipants: Number(form.maxParticipants),
  price: Number(form.price),
  level: form.level,
  language: form.language.trim() || 'English',
  location: form.locationType === 'online'
    ? { type: form.locationType }
    : {
        type: form.locationType,
        venueName: form.venueName.trim(),
        address: form.address.trim(),
        phone: form.phone.trim(),
        alternativeLocation: {
          venueName: form.alternativeVenueName.trim(),
          address: form.alternativeAddress.trim(),
        },
      },
  images: form.images.split(',').map((url) => url.trim()).filter(Boolean),
  isActive: form.isActive,
  schedule: form.schedule.map((slot) => ({ date: slot.date, startTime: slot.startTime, endTime: slot.endTime })),
});

function ArtisanWorkshops() {
  const [workshops, setWorkshops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const [bookingsFor, setBookingsFor] = useState(null); // workshop _id
  const [bookings, setBookings] = useState([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);

  // WHERE USED: on mount, Retry button, and after save/delete/cancel-booking.
  // HOW USED: reloads the artisan's workshop list and any open bookings panel.
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // QUERY: main — workshops owned by the logged-in artisan.
      const res = await workshopService.getMine();
      setWorkshops(res.data.workshops || []);
    } catch (err) {
      const message = errMsg(err, 'Failed to load your workshops');
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // WHERE USED: "Add Workshop" button — resets state and opens a blank form.
  // HOW USED: hides any open bookings panel and shows the empty form.
  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm);
    setShowForm(true);
    setBookingsFor(null);
  };

  // WHERE USED: "Edit" button on a workshop card.
  // HOW USED: maps the workshop document into form state (schedule dates via
  // toDateInput) and opens the form for updating.
  const openEdit = (workshop) => {
    setEditing(workshop);
    setForm({
      title: workshop.title,
      description: workshop.description,
      craftType: workshop.craftType,
      duration: workshop.duration,
      durationUnit: workshop.durationUnit || 'hours',
      maxParticipants: workshop.maxParticipants,
      price: workshop.price,
      level: workshop.level || 'all',
      language: workshop.language || 'English',
      locationType: workshop.location?.type || 'online',
      venueName: workshop.location?.venueName || '',
      address: formatWorkshopAddress(workshop.location),
      phone: workshop.location?.phone || '',
      alternativeVenueName: workshop.location?.alternativeLocation?.venueName || '',
      alternativeAddress: workshop.location?.alternativeLocation?.address || '',
      images: (workshop.images || []).join(', '),
      isActive: workshop.isActive,
      schedule: (workshop.schedule || []).map((slot) => ({
        date: toDateInput(slot.date),
        startTime: slot.startTime || '',
        endTime: slot.endTime || '',
      })),
    });
    setShowForm(true);
    setBookingsFor(null);
  };

  // WHERE USED: add/edit workshop form submit.
  // HOW USED: validates, then creates or updates depending on `editing`,
  // closes the form and reloads the list.
  const save = async (e) => {
    e.preventDefault();
    const problem = validateForm(form);
    if (problem) {
      toast.error(problem);
      return;
    }

    setSaving(true);
    try {
      const payload = buildPayload(form);
      if (editing) {
        // QUERY: main — update an existing workshop owned by this artisan.
        await workshopService.update(editing._id, payload);
        toast.success('Workshop updated');
      } else {
        // QUERY: main — create a new workshop for this artisan.
        await workshopService.create(payload);
        toast.success('Workshop created');
      }
      setShowForm(false);
      load();
    } catch (err) {
      toast.error(errMsg(err, 'Failed to save workshop'));
    } finally {
      setSaving(false);
    }
  };

  // WHERE USED: "Delete" button on a workshop card (with confirm).
  // HOW USED: deletes the workshop, closes its bookings panel and reloads.
  const remove = async (workshop) => {
    if (!window.confirm(`Delete "${workshop.title}"? This cannot be undone.`)) return;
    setBusyId(workshop._id);
    try {
      // QUERY: main — permanently delete one of the artisan's workshops.
      await workshopService.remove(workshop._id);
      toast.success('Workshop deleted');
      if (bookingsFor === workshop._id) setBookingsFor(null);
      load();
    } catch (err) {
      toast.error(errMsg(err, 'Failed to delete workshop'));
    } finally {
      setBusyId(null);
    }
  };

  // WHERE USED: "Bookings" button on a workshop card (toggles the panel).
  // HOW USED: expands the inline bookings table by loading that workshop's
  // bookings, or collapses it when already open.
  const toggleBookings = async (workshop) => {
    if (bookingsFor === workshop._id) {
      setBookingsFor(null);
      return;
    }
    setBookingsFor(workshop._id);
    setBookingsLoading(true);
    setBookings([]);
    try {
      // QUERY: main — bookings for one workshop owned by this artisan.
      const res = await workshopService.getMineBookings(workshop._id);
      setBookings(res.data.bookings || []);
    } catch (err) {
      toast.error(errMsg(err, 'Failed to load bookings'));
      setBookingsFor(null);
    } finally {
      setBookingsLoading(false);
    }
  };

  // WHERE USED: bookings table — status <select> change and join-link input blur.
  // HOW USED: patches one booking (status or joinLink), updates the row in
  // place, and reloads the workshop list when a booking is cancelled.
  const updateBooking = async (workshopId, bookingId, patch) => {
    try {
      // QUERY: main — update status/joinLink of one booking on this artisan's workshop.
      const res = await workshopService.updateMineBooking(workshopId, bookingId, patch);
      const updated = res.data.booking;
      setBookings((prev) =>
        prev.map((b) =>
          b._id === bookingId
            ? {
                ...b,
                status: updated?.status ?? b.status,
                joinLink: updated?.joinLink ?? b.joinLink,
              }
            : b
        )
      );
      toast.success('Booking updated');
      if (patch.status === 'cancelled') load();
    } catch (err) {
      toast.error(errMsg(err, 'Failed to update booking'));
    }
  };

  // WHERE USED: "Fixed sessions" section of the workshop form.
  // HOW USED: addSlot appends an empty date/start/end slot; updateSlot edits
  // one field of a slot by index; removeSlot deletes a slot row.
  const addSlot = () => {
    setForm((prev) => ({ ...prev, schedule: [...prev.schedule, { date: '', startTime: '', endTime: '' }] }));
  };

  const updateSlot = (index, key, value) => {
    setForm((prev) => {
      const schedule = [...prev.schedule];
      schedule[index] = { ...schedule[index], [key]: value };
      return { ...prev, schedule };
    });
  };

  const removeSlot = (index) => {
    setForm((prev) => ({ ...prev, schedule: prev.schedule.filter((_, i) => i !== index) }));
  };

  return (
    <ArtisanShell
      title="My Workshops"
      actions={
        <div className="flex items-center gap-3">
          <span className="text-sm text-ink-soft">{workshops.length} workshops</span>
          <button
            onClick={openAdd}
            className="px-4 py-2 bg-terracotta text-white rounded-sm text-sm hover:bg-terracotta-dark transition"
          >
            Add Workshop
          </button>
        </div>
      }
    >
      {showForm && (
        <form onSubmit={save} className="bg-white rounded-sm border border-ink/10 p-6 mb-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          <h2 className="font-bold text-ink md:col-span-2">
            {editing ? 'Edit Workshop' : 'Add Workshop'}
          </h2>

          <label className="text-sm text-ink-soft">
            Title *
            <input
              required
              minLength={3}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="mt-1 w-full border border-ink/10 rounded-sm px-3 py-2 text-sm"
            />
          </label>

          <label className="text-sm text-ink-soft">
            Craft type *
            <input
              required
              placeholder="e.g. Block Printing"
              value={form.craftType}
              onChange={(e) => setForm({ ...form, craftType: e.target.value })}
              className="mt-1 w-full border border-ink/10 rounded-sm px-3 py-2 text-sm"
            />
          </label>

          <label className="text-sm text-ink-soft md:col-span-2">
            Description *
            <textarea
              required
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="mt-1 w-full border border-ink/10 rounded-sm px-3 py-2 text-sm"
            />
          </label>

          <label className="text-sm text-ink-soft">
            Duration *
            <div className="flex gap-2 mt-1">
              <input
                required
                type="number"
                min="1"
                step="1"
                value={form.duration}
                onChange={(e) => setForm({ ...form, duration: e.target.value })}
                className="w-24 border border-ink/10 rounded-sm px-3 py-2 text-sm"
              />
              <select
                value={form.durationUnit}
                onChange={(e) => setForm({ ...form, durationUnit: e.target.value })}
                className="flex-1 border border-ink/10 rounded-sm px-3 py-2 text-sm"
              >
                {DURATION_UNITS.map((unit) => (
                  <option key={unit} value={unit}>{unit}</option>
                ))}
              </select>
            </div>
          </label>

          <label className="text-sm text-ink-soft">
            Price (₹) *
            <input
              required
              type="number"
              min="0"
              step="1"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              className="mt-1 w-full border border-ink/10 rounded-sm px-3 py-2 text-sm"
            />
          </label>

          <label className="text-sm text-ink-soft">
            Max participants *
            <input
              required
              type="number"
              min="1"
              step="1"
              value={form.maxParticipants}
              onChange={(e) => setForm({ ...form, maxParticipants: e.target.value })}
              className="mt-1 w-full border border-ink/10 rounded-sm px-3 py-2 text-sm"
            />
          </label>

          <label className="text-sm text-ink-soft">
            Level
            <select
              value={form.level}
              onChange={(e) => setForm({ ...form, level: e.target.value })}
              className="mt-1 w-full border border-ink/10 rounded-sm px-3 py-2 text-sm"
            >
              {LEVELS.map((level) => (
                <option key={level} value={level}>{level}</option>
              ))}
            </select>
          </label>

          <label className="text-sm text-ink-soft">
            Language
            <input
              value={form.language}
              onChange={(e) => setForm({ ...form, language: e.target.value })}
              className="mt-1 w-full border border-ink/10 rounded-sm px-3 py-2 text-sm"
            />
          </label>

          <label className="text-sm text-ink-soft">
            Mode
            <select
              value={form.locationType}
              onChange={(e) => setForm({ ...form, locationType: e.target.value })}
              className="mt-1 w-full border border-ink/10 rounded-sm px-3 py-2 text-sm"
            >
              {LOCATION_TYPES.map((type) => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
          </label>

          {form.locationType !== 'online' && (
            <section className="md:col-span-2 rounded-sm border border-ink/10 bg-cream/60 p-4">
              <h3 className="font-semibold text-ink">Workshop venue address</h3>
              <p className="mt-1 mb-4 text-xs text-ink-faint">
                Enter the complete address in one field, including room/unit, building, area, landmark,
                city, district, state, PIN code and country.
              </p>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <label className="text-sm text-ink-soft md:col-span-2">
                  Venue / studio name *
                  <input
                    required
                    value={form.venueName}
                    onChange={(e) => setForm({ ...form, venueName: e.target.value })}
                    placeholder="e.g. Blue Pottery Works Studio"
                    className="mt-1 w-full border border-ink/10 rounded-sm px-3 py-2 text-sm"
                  />
                </label>
                <label className="text-sm text-ink-soft md:col-span-2">
                  Complete address *
                  <textarea
                    required
                    rows={3}
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    placeholder="e.g. S4, ABC Building, Manipal, XYZ Area, City, State 123456, India"
                    className="mt-1 w-full border border-ink/10 rounded-sm px-3 py-2 text-sm"
                  />
                </label>
                <label className="text-sm text-ink-soft">
                  Workshop phone
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="e.g. +91 98765 43210"
                    className="mt-1 w-full border border-ink/10 rounded-sm px-3 py-2 text-sm"
                  />
                </label>
                <span className="hidden md:block" aria-hidden="true" />
                <label className="text-sm text-ink-soft">
                  Alternative venue name
                  <input
                    value={form.alternativeVenueName}
                    onChange={(e) => setForm({ ...form, alternativeVenueName: e.target.value })}
                    placeholder="Optional second workshop location"
                    className="mt-1 w-full border border-ink/10 rounded-sm px-3 py-2 text-sm"
                  />
                </label>
                <label className="text-sm text-ink-soft md:col-span-2">
                  Alternative complete address
                  <textarea
                    rows={2}
                    value={form.alternativeAddress}
                    onChange={(e) => setForm({ ...form, alternativeAddress: e.target.value })}
                    placeholder="Optional second location's full address"
                    className="mt-1 w-full border border-ink/10 rounded-sm px-3 py-2 text-sm"
                  />
                </label>
              </div>
            </section>
          )}

          <label className="text-sm text-ink-soft md:col-span-2">
            Image URLs
            <input
              placeholder="https://... (comma-separate for several)"
              value={form.images}
              onChange={(e) => setForm({ ...form, images: e.target.value })}
              className="mt-1 w-full border border-ink/10 rounded-sm px-3 py-2 text-sm"
            />
          </label>

          <div className="md:col-span-2">
            <div className="flex items-center justify-between mb-2">
              <div>
                <span className="block text-sm text-ink-soft font-medium">Fixed sessions *</span>
                <span className="text-xs text-ink-faint">Participants choose one of these dates and fixed hours (IST) when booking.</span>
              </div>
              <button
                type="button"
                onClick={addSlot}
                className="text-sm text-terracotta-dark hover:text-ink"
              >
                + Add session
              </button>
            </div>
            {form.schedule.length === 0 && (
              <p className="text-xs text-ink-faint">
                Add at least one session date with fixed start and end times before publishing.
              </p>
            )}
            <div className="mt-3 space-y-3">
              {form.schedule.map((slot, index) => (
                <div key={index} className="grid grid-cols-1 gap-3 rounded-sm border border-ink/10 p-3 sm:grid-cols-[1.2fr_1fr_1fr_auto] sm:items-end">
                  <label className="text-xs text-ink-soft">
                    Session date *
                    <input
                      type="date"
                      required
                      value={slot.date}
                      onChange={(e) => updateSlot(index, 'date', e.target.value)}
                      className="mt-1 w-full border border-ink/10 rounded-sm px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="text-xs text-ink-soft">
                    Start time *
                    <input
                      type="time"
                      required
                      value={slot.startTime}
                      onChange={(e) => updateSlot(index, 'startTime', e.target.value)}
                      className="mt-1 w-full border border-ink/10 rounded-sm px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="text-xs text-ink-soft">
                    End time *
                    <input
                      type="time"
                      required
                      value={slot.endTime}
                      onChange={(e) => updateSlot(index, 'endTime', e.target.value)}
                      className="mt-1 w-full border border-ink/10 rounded-sm px-3 py-2 text-sm"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => removeSlot(index)}
                    className="text-left text-sm text-red-600 hover:text-red-800"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-ink-soft">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
            />
            Active (visible for booking)
          </label>

          <div className="flex gap-3 md:col-span-2">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 bg-terracotta text-white rounded-sm text-sm disabled:opacity-50"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Workshop'}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 bg-parchment text-ink-soft rounded-sm text-sm"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {loading && <Loading />}
      {!loading && error && (
        <div>
          <ErrorState message={error} />
          <div className="text-center mt-4">
            <button onClick={load} className="px-4 py-2 bg-terracotta text-white rounded-sm text-sm">
              Retry
            </button>
          </div>
        </div>
      )}
      {!loading && !error && workshops.length === 0 && (
        <EmptyState message="You have no workshops yet — add your first one" />
      )}

      {!loading && !error && workshops.length > 0 && (
        <div className="space-y-4">
          {workshops.map((workshop) => (
            <div key={workshop._id} className="bg-white rounded-sm border border-ink/10 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-semibold text-ink">{workshop.title}</h3>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs ${
                        workshop.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {workshop.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <p className="text-sm text-ink-soft mt-1">
                    {workshop.craftType} · {workshop.duration} {workshop.durationUnit} ·{' '}
                    {workshop.location?.type || 'online'}
                  </p>
                  {workshop.location?.type !== 'online' && (
                    <p className="mt-1 text-sm text-ink-soft">
                      📍 {formatWorkshopAddress(workshop.location) || 'Address not added'}
                    </p>
                  )}
                  <p className="text-sm text-ink-soft">
                    {inr(workshop.price)} · {workshop.seatsLeft} of {workshop.maxParticipants} seats left ·{' '}
                    {workshop.bookingCount || 0} booking{(workshop.bookingCount || 0) === 1 ? '' : 's'}
                  </p>
                </div>

                <div className="flex gap-3 text-sm shrink-0">
                  <button
                    onClick={() => toggleBookings(workshop)}
                    className="text-terracotta-dark hover:text-ink"
                  >
                    {bookingsFor === workshop._id ? 'Hide Bookings' : 'Bookings'}
                  </button>
                  <button
                    onClick={() => openEdit(workshop)}
                    className="text-terracotta-dark hover:text-ink"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => remove(workshop)}
                    disabled={busyId === workshop._id}
                    className="text-red-600 hover:text-red-800 disabled:opacity-40"
                  >
                    Delete
                  </button>
                </div>
              </div>

              {workshop.schedule?.length > 0 && (
                <ul className="mt-2 space-y-1 text-xs text-ink-faint">
                  {workshop.schedule.map((slot, index) => (
                    <li key={`${slot.date}-${index}`}>
                      Session: {formatDate(slot.date)} · {slot.startTime}–{slot.endTime} IST
                    </li>
                  ))}
                </ul>
              )}

              {bookingsFor === workshop._id && (
                <div className="mt-4 border-t border-ink/10 pt-4">
                  <h4 className="text-sm font-bold text-ink mb-2">
                    Bookings for “{workshop.title}”
                  </h4>
                  {bookingsLoading && <Loading />}
                  {!bookingsLoading && bookings.length === 0 && (
                    <p className="text-sm text-ink-soft">No bookings yet.</p>
                  )}
                  {!bookingsLoading && bookings.length > 0 && (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-left text-ink-soft border-b border-ink/10">
                            <th className="p-2">Customer</th>
                            <th className="p-2">Seats</th>
                            <th className="p-2">Date</th>
                            <th className="p-2">Time</th>
                            <th className="p-2">Payment</th>
                            <th className="p-2">Session Link</th>
                            <th className="p-2">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {bookings.map((booking) => (
                            <tr key={booking._id} className="border-b border-ink/5">
                              <td className="p-2">
                                <div className="font-medium text-ink">{booking.name}</div>
                                {booking.email && (
                                  <div className="text-xs text-ink-faint">{booking.email}</div>
                                )}
                              </td>
                              <td className="p-2 text-ink-soft">{booking.seats}</td>
                              <td className="p-2 text-ink-soft">{formatDate(booking.date)}</td>
                              <td className="p-2 text-ink-soft">
                                {booking.startTime} – {booking.endTime}
                              </td>
                              <td className="p-2 text-xs text-ink-soft">
                                {booking.paymentStatus || 'pending'}
                              </td>
                              <td className="p-2">
                                <input
                                  type="url"
                                  defaultValue={booking.joinLink || ''}
                                  placeholder="https://meet..."
                                  onBlur={(e) => {
                                    const val = e.target.value.trim();
                                    if (val !== (booking.joinLink || '')) {
                                      updateBooking(workshop._id, booking._id, { joinLink: val });
                                    }
                                  }}
                                  className="border border-ink/10 rounded px-2 py-1 text-xs w-36"
                                />
                              </td>
                              <td className="p-2">
                                <select
                                  value={booking.status}
                                  onChange={(e) =>
                                    updateBooking(workshop._id, booking._id, { status: e.target.value })
                                  }
                                  className="border border-ink/10 rounded px-2 py-1 text-xs"
                                >
                                  {['booked', 'confirmed', 'completed', 'cancelled'].map((s) => (
                                    <option key={s} value={s}>{s}</option>
                                  ))}
                                </select>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </ArtisanShell>
  );
}

export default ArtisanWorkshops;
