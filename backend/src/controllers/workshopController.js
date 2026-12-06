import Workshop from '../models/Workshop.js';
import WorkshopBooking from '../models/WorkshopBooking.js';
import Artisan from '../models/Artisan.js';
import catchAsync from '../utils/catchAsync.js';
import ApiError from '../utils/ApiError.js';

// HOW USED: shared populate projection for artisan fields on workshop payloads.
const ARTISAN_SELECT = 'businessName profileImage rating user';

// HOW USED: client-writable workshop fields for create/update; artisan, seat
// counts and rating stay server-owned.
const WRITABLE_FIELDS = [
  'title', 'description', 'craftType', 'duration', 'durationUnit',
  'maxParticipants', 'price', 'images', 'videoUrl', 'schedule',
  'materials', 'level', 'language', 'location', 'isActive'
];

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// HOW USED: resolve the Artisan profile of the logged-in user (403 when none).
const getOwnArtisan = async (user) => {

  // QUERY: main — artisan profile linked to the logged-in account.
  const artisan = await Artisan.findOne({ user: user._id });

  if (!artisan) throw new ApiError(403, 'You need an artisan profile to manage workshops');
  return artisan;
};

// HOW USED: load a workshop by id and verify the logged-in artisan owns it.
const findOwnedWorkshop = async (req) => {

  // QUERY: main — fetch the workshop being managed.
  const workshop = await Workshop.findById(req.params.id);

  if (!workshop) throw new ApiError(404, 'Workshop not found');
  const artisan = await getOwnArtisan(req.user);
  if (!workshop.artisan.equals(artisan._id)) {
    throw new ApiError(403, 'You can only manage your own workshops');
  }
  return workshop;
};

// HOW USED: attach a computed seatsLeft value to a workshop payload.
const withSeatsLeft = (workshop) => {
  const obj = workshop.toObject ? workshop.toObject() : { ...workshop };
  obj.seatsLeft = Math.max(0, (obj.maxParticipants || 0) - (obj.currentParticipants || 0));
  return obj;
};

// HOW USED: copy only allowlisted fields from the request body.
const pickWritable = (body) => {
  const data = {};
  for (const key of WRITABLE_FIELDS) {
    if (body[key] !== undefined) data[key] = body[key];
  }
  return data;
};

const dateKey = (value) => new Date(value).toISOString().slice(0, 10);
const sameDay = (a, b) => dateKey(a) === dateKey(b);

// HOW USED: convert a schedule slot's date + startTime into an epoch timestamp
// (IST offset applied) so already-started sessions can be rejected.
const sessionStartTimestamp = (session) => {
  const [year, month, day] = dateKey(session.date).split('-').map(Number);
  const [hours, minutes] = session.startTime.split(':').map(Number);
  return Date.UTC(year, month - 1, day, hours, minutes) - 330 * 60 * 1000;
};

// WHERE USED: GET /api/workshops — /workshops catalogue page (linked from home).
// HOW USED: builds an active-only filter (craftType, level, location, city,
// search, date window), counts matches, paginates and populates the artisan.
export const listWorkshops = catchAsync(async (req, res) => {
  const { page = 1, limit = 12, craftType, level, location, city, search, from, to } = req.query;

  const query = { isActive: true };
  if (craftType) query.craftType = craftType;
  if (level) query.level = level;
  if (location) query['location.type'] = location;
  const filters = [];
  if (city) {
    const cityRegex = new RegExp(escapeRegex(city), 'i');
    filters.push({
      $or: [{ 'location.city': cityRegex }, { 'location.address': cityRegex }]
    });
  }
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filters.push({ $or: [{ title: regex }, { craftType: regex }, { description: regex }] });
  }
  if (filters.length) query.$and = filters;
  if (from || to) {
    const window = {};
    if (from) window.$gte = new Date(from);
    if (to) window.$lte = new Date(to);
    query['schedule.date'] = window;
  }

  // QUERY: main — count active workshops matching the filters for pagination.
  const total = await Workshop.countDocuments(query);

  // QUERY: paged workshop list with artisan details, newest first.
  const workshops = await Workshop.find(query)
    .populate('artisan', ARTISAN_SELECT)
    .sort('-createdAt')
    .skip((page - 1) * limit)
    .limit(Number(limit));

  res.json({
    success: true,
    workshops: workshops.map(withSeatsLeft),
    page: Number(page),
    pages: Math.ceil(total / limit),
    total
  });
});

// WHERE USED: GET /api/workshops/admin — /admin/workshops management table.
// HOW USED: optional regex search over title/craftType, all statuses, paginated.
export const adminListWorkshops = catchAsync(async (req, res) => {
  const { page = 1, limit = 20, search } = req.query;
  const query = {};
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    query.$or = [{ title: regex }, { craftType: regex }];
  }

  // QUERY: main — count workshops for admin pagination.
  const total = await Workshop.countDocuments(query);

  // QUERY: admin workshop list including active and inactive records.
  const workshops = await Workshop.find(query)
    .populate('artisan', 'businessName profileImage')
    .sort('-createdAt')
    .skip((page - 1) * limit)
    .limit(Number(limit));

  res.json({ success: true, workshops, page: Number(page), pages: Math.ceil(total / limit), total });
});

// WHERE USED: PATCH /api/workshops/:id — /admin/workshops active toggle switch.
// HOW USED: requires isActive boolean; 404 when the workshop does not exist.
export const adminToggleActive = catchAsync(async (req, res) => {
  if (req.body.isActive === undefined) throw new ApiError(400, 'isActive is required');

  // QUERY: main — flip isActive on the workshop document.
  const workshop = await Workshop.findByIdAndUpdate(
    req.params.id,
    { isActive: req.body.isActive },
    { new: true, runValidators: true }
  );

  if (!workshop) throw new ApiError(404, 'Workshop not found');
  res.json({ success: true, workshop });
});

// WHERE USED: GET /api/workshops/mine — /artisan/workshops list view.
// HOW USED: loads own artisan profile, own workshops, then merges booking
// counts and booked seats per workshop.
export const listMine = catchAsync(async (req, res) => {
  const artisan = await getOwnArtisan(req.user);

  // QUERY: main — all workshops owned by the logged-in artisan.
  const workshops = await Workshop.find({ artisan: artisan._id }).sort('-createdAt');

  // QUERY: booking count and booked seats grouped by workshop id.
  const counts = await WorkshopBooking.aggregate([
    { $match: { workshop: { $in: workshops.map((w) => w._id) }, status: { $ne: 'cancelled' } } },
    { $group: { _id: '$workshop', bookingCount: { $sum: 1 }, seatsBooked: { $sum: '$participants' } } }
  ]);

  const countByWorkshop = new Map(counts.map((row) => [String(row._id), row]));

  res.json({
    success: true,
    workshops: workshops.map((workshop) => {
      const shaped = withSeatsLeft(workshop);
      const row = countByWorkshop.get(String(workshop._id));
      shaped.bookingCount = row ? row.bookingCount : 0;
      shaped.seatsBooked = row ? row.seatsBooked : 0;
      return shaped;
    }),
    total: workshops.length
  });
});

// WHERE USED: POST /api/workshops/mine — /artisan/workshops create form.
// HOW USED: requires own artisan profile; writes only allowlisted fields with
// the artisan id and zero starting participants.
export const createWorkshop = catchAsync(async (req, res) => {
  const artisan = await getOwnArtisan(req.user);

  // QUERY: main — insert the new workshop owned by this artisan.
  const workshop = await Workshop.create({
    ...pickWritable(req.body),
    artisan: artisan._id,
    currentParticipants: 0
  });

  res.status(201).json({ success: true, workshop: withSeatsLeft(workshop) });
});

// WHERE USED: GET /api/workshops/mine/:id/bookings — /artisan/workshops
// per-workshop booking roster.
// HOW USED: ownership check first, then returns shaped rows with customer details.
export const listMineWorkshopBookings = catchAsync(async (req, res) => {
  const workshop = await findOwnedWorkshop(req);

  // QUERY: main — all bookings for this artisan's workshop.
  const bookings = await WorkshopBooking.find({ workshop: workshop._id })
    .populate('user', 'name email')
    .sort('-scheduleDate');

  res.json({
    success: true,
    workshop: { _id: workshop._id, title: workshop.title },
    bookings: bookings.map((booking) => ({
      _id: booking._id,
      name: booking.user?.name || 'Customer',
      email: booking.user?.email || null,
      seats: booking.participants,
      date: booking.scheduleDate,
      startTime: booking.startTime,
      endTime: booking.endTime,
      amount: booking.amount,
      paymentStatus: booking.paymentStatus,
      joinLink: booking.joinLink || '',
      status: booking.status
    }))
  });
});

// WHERE USED: PATCH /api/workshops/mine/:id/bookings/:bookingId —
// /artisan/workshops booking status / join-link editor.
// HOW USED: ownership check, blocks cancelling a paid booking, saves the
// booking, then releases seats when the status becomes cancelled.
export const updateBookingByArtisan = catchAsync(async (req, res) => {
  const workshop = await findOwnedWorkshop(req);

  // QUERY: main — fetch the booking inside this artisan's workshop.
  const booking = await WorkshopBooking.findOne({
    _id: req.params.bookingId,
    workshop: workshop._id
  });

  if (!booking) throw new ApiError(404, 'Booking not found');

  const { status, joinLink } = req.body;
  const previousStatus = booking.status;

  if (status === 'cancelled' && booking.paymentStatus === 'paid') {
    throw new ApiError(400, 'Paid bookings cannot be cancelled without processing a refund first');
  }
  if (status !== undefined) booking.status = status;
  if (joinLink !== undefined) booking.joinLink = joinLink;

  // QUERY: persist the new status / joinLink on the booking document.
  await booking.save();

  if (status === 'cancelled' && previousStatus !== 'cancelled') {

    // QUERY: release the cancelled booking's seats from the workshop.
    await Workshop.updateOne(
      { _id: workshop._id },
      { $inc: { currentParticipants: -booking.participants } }
    );

    // QUERY: clamp currentParticipants at zero as a safety net.
    await Workshop.updateOne(
      { _id: workshop._id, currentParticipants: { $lt: 0 } },
      { $set: { currentParticipants: 0 } }
    );
  }

  res.json({ success: true, booking });
});

// WHERE USED: PUT /api/workshops/mine/:id — /artisan/workshops edit form.
// HOW USED: ownership check, rejects maxParticipants below already-booked seats,
// then applies only allowlisted field updates.
export const updateWorkshop = catchAsync(async (req, res) => {
  const workshop = await findOwnedWorkshop(req);
  const updates = pickWritable(req.body);

  if (
    updates.maxParticipants !== undefined &&
    Number(updates.maxParticipants) < workshop.currentParticipants
  ) {
    throw new ApiError(
      400,
      `Max participants cannot be below the ${workshop.currentParticipants} seat(s) already booked`
    );
  }

  // QUERY: main — apply the allowlisted updates to the owned workshop.
  const updated = await Workshop.findByIdAndUpdate(workshop._id, updates, {
    new: true,
    runValidators: true
  });

  res.json({ success: true, workshop: withSeatsLeft(updated) });
});

// WHERE USED: DELETE /api/workshops/mine/:id — /artisan/workshops delete button.
// HOW USED: ownership check, refuses while active bookings exist (deactivate
// instead), then removes the workshop document.
export const deleteWorkshop = catchAsync(async (req, res) => {
  const workshop = await findOwnedWorkshop(req);

  // QUERY: main — count non-cancelled bookings to block deletion.
  const activeBookings = await WorkshopBooking.countDocuments({
    workshop: workshop._id,
    status: { $ne: 'cancelled' }
  });

  if (activeBookings > 0) {
    throw new ApiError(
      400,
      `Cannot delete: ${activeBookings} booking(s) exist. Deactivate the workshop instead.`
    );
  }

  // QUERY: permanently remove the workshop document.
  await Workshop.findByIdAndDelete(workshop._id);

  res.json({ success: true, message: 'Workshop deleted' });
});

// WHERE USED: GET /api/workshops/my-bookings — /my-bookings page.
// HOW USED: returns only the logged-in user's bookings with workshop details.
export const listMyBookings = catchAsync(async (req, res) => {

  // QUERY: main — bookings of the logged-in user with populated workshop fields.
  const bookings = await WorkshopBooking.find({ user: req.user._id })
    .populate('workshop', 'title images craftType price location maxParticipants');

  res.json({ success: true, bookings });
});

// WHERE USED: DELETE /api/workshops/bookings/:id — cancel button on /my-bookings.
// HOW USED: only the owner may cancel; blocks already-cancelled, paid, or
// past-date bookings, then restores seats.
export const cancelBooking = catchAsync(async (req, res) => {

  // QUERY: main — fetch the caller's booking to validate cancellation rules.
  const booking = await WorkshopBooking.findOne({ _id: req.params.id, user: req.user._id });

  if (!booking) throw new ApiError(404, 'Booking not found');
  if (booking.status === 'cancelled') throw new ApiError(400, 'Booking is already cancelled');
  if (booking.paymentStatus === 'paid') {
    throw new ApiError(400, 'Paid bookings cannot be cancelled online. Contact support to request a refund.');
  }
  if (new Date(booking.scheduleDate).getTime() <= Date.now()) {
    throw new ApiError(400, 'Bookings can only be cancelled before the workshop date');
  }

  booking.status = 'cancelled';

  // QUERY: persist the cancelled status on the booking document.
  await booking.save();

  // QUERY: release the booked seats with an atomic decrement.
  await Workshop.updateOne(
    { _id: booking.workshop },
    { $inc: { currentParticipants: -booking.participants } }
  );

  // QUERY: clamp currentParticipants at zero as a safety net.
  await Workshop.updateOne(
    { _id: booking.workshop, currentParticipants: { $lt: 0 } },
    { $set: { currentParticipants: 0 } }
  );

  res.json({ success: true, message: 'Booking cancelled', booking });
});

// WHERE USED: GET /api/workshops/:id — /workshop/:id detail page.
// HOW USED: public fetch; 404 when missing; response includes computed seatsLeft.
export const getWorkshop = catchAsync(async (req, res) => {

  // QUERY: main — workshop by id with its populated artisan profile.
  const workshop = await Workshop.findById(req.params.id)
    .populate('artisan', ARTISAN_SELECT);

  if (!workshop) throw new ApiError(404, 'Workshop not found');

  res.json({ success: true, workshop: withSeatsLeft(workshop) });
});

// WHERE USED: POST /api/workshops/:id/book — booking form on /workshop/:id.
// HOW USED: validates the session slot and self-booking rules, atomically
// reserves seats, then creates the booking (pay at venue, no online payment).
export const bookWorkshop = catchAsync(async (req, res) => {
  const { scheduleDate, startTime, endTime, participants } = req.body;

  // QUERY: main — workshop with artisan user id for validation.
  const workshop = await Workshop.findById(req.params.id).populate('artisan', 'user businessName');

  if (!workshop) throw new ApiError(404, 'Workshop not found');
  if (!workshop.isActive) throw new ApiError(400, 'This workshop is no longer accepting bookings');

  const date = new Date(scheduleDate);
  if (Number.isNaN(date.getTime())) throw new ApiError(400, 'Schedule date must be a valid date');

  // HOW USED: an artisan can never book their own workshop.
  if (workshop.artisan?.user && String(workshop.artisan.user) === String(req.user._id)) {
    throw new ApiError(403, 'You cannot book your own workshop');
  }

  // QUERY: look for an existing non-cancelled booking (one booking per user).
  const existing = await WorkshopBooking.findOne({
    workshop: workshop._id,
    user: req.user._id,
    status: { $ne: 'cancelled' }
  });

  if (existing) throw new ApiError(400, 'You have already booked this workshop');

  // HOW USED: the slot must match a session published by the artisan; ad-hoc
  // times are rejected and started sessions cannot be booked.
  const slot = (workshop.schedule || []).find(
    (s) => s.date && sameDay(s.date, date) && s.startTime === startTime && s.endTime === endTime
  );
  if (!slot) throw new ApiError(400, 'Choose one of the workshop’s scheduled sessions');
  if (sessionStartTimestamp(slot) <= Date.now()) {
    throw new ApiError(400, 'Cannot book a workshop session that has already started');
  }
  const finalStart = slot.startTime;
  const finalEnd = slot.endTime;

  // HOW USED: atomic seat reservation only succeeds while seats remain.
  const seats = Math.floor(participants);

  // QUERY: main — reserve seats atomically (race-safe against overbooking).
  const updated = await Workshop.findOneAndUpdate(
    {
      _id: workshop._id,
      isActive: true,
      currentParticipants: { $lte: workshop.maxParticipants - seats }
    },
    { $inc: { currentParticipants: seats } },
    { new: true }
  );

  if (!updated) throw new ApiError(400, 'Not enough spots available');

  let booking;
  try {

    // QUERY: main — insert the booking with the server-side price * seats.
    booking = await WorkshopBooking.create({
      workshop: workshop._id,
      user: req.user._id,
      scheduleDate: date,
      startTime: finalStart,
      endTime: finalEnd,
      participants: seats,
      amount: workshop.price * seats
    });
  } catch (err) {

    // QUERY: rollback — return the seats taken by the failed booking.
    await Workshop.updateOne(
      { _id: workshop._id },
      { $inc: { currentParticipants: -seats } }
    );
    throw err;
  }

  res.status(201).json({
    success: true,
    booking,
    message: 'Booking confirmed — pay at the venue'
  });
});
