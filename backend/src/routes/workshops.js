import express from 'express';
import { body } from 'express-validator';
import { protect, adminOnly, artisanOnly } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import {
  listWorkshopsValidators,
  createWorkshopValidators,
  updateWorkshopValidators,
  bookWorkshopValidators,
  idParamValidators,
  updateBookingValidators
} from '../validators/workshopValidators.js';
import {
  listWorkshops,
  adminListWorkshops,
  adminToggleActive,
  listMine,
  createWorkshop,
  listMineWorkshopBookings,
  updateBookingByArtisan,
  updateWorkshop,
  deleteWorkshop,
  listMyBookings,
  cancelBooking,
  getWorkshop,
  bookWorkshop
} from '../controllers/workshopController.js';

// UI USED IN:
// /workshops and /workshop/:id (public catalogue + booking);
// /my-bookings (customer bookings); /artisan/workshops (artisan management);
// /admin/workshops (admin list/toggle).
// HOW USED: protect/adminOnly/artisanOnly gate roles; express-validator +
// validate on params/bodies; all DB queries (seat counts, bookings) live in
// workshopController.
const router = express.Router();

// WHERE USED: GET /api/workshops — /workshops list page (filters, paging).
// HOW USED: public + listWorkshopsValidators + validate; workshopController.
router.get('/', listWorkshopsValidators, validate, listWorkshops);

// WHERE USED: GET /api/workshops/admin — /admin/workshops table.
// HOW USED: protect + adminOnly; adminListWorkshops controller (incl. inactive).
router.get('/admin', protect, adminOnly, adminListWorkshops);

// WHERE USED: GET /api/workshops/mine — /artisan/workshops management list.
// HOW USED: protect + artisanOnly; only this artisan's workshops.
router.get('/mine', protect, artisanOnly, listMine);

// WHERE USED: POST /api/workshops/mine — create-workshop form on /artisan/workshops.
// HOW USED: protect + artisanOnly + createWorkshopValidators + validate.
router.post('/mine', protect, artisanOnly, createWorkshopValidators, validate, createWorkshop);

// WHERE USED: GET /api/workshops/mine/:id/bookings — booking list for one
// workshop on /artisan/workshops.
// HOW USED: protect + artisanOnly + idParamValidators + validate.
router.get('/mine/:id/bookings', protect, artisanOnly, idParamValidators, validate, listMineWorkshopBookings);

// WHERE USED: PATCH /api/workshops/mine/:id/bookings/:bookingId —
// confirm/complete booking actions on /artisan/workshops.
// HOW USED: protect + artisanOnly + updateBookingValidators + validate;
// updateBookingByArtisan enforces ownership.
router.patch('/mine/:id/bookings/:bookingId', protect, artisanOnly, updateBookingValidators, validate, updateBookingByArtisan);

// WHERE USED: PUT /api/workshops/mine/:id — edit-workshop form on /artisan/workshops.
// HOW USED: protect + artisanOnly + updateWorkshopValidators + validate.
router.put('/mine/:id', protect, artisanOnly, updateWorkshopValidators, validate, updateWorkshop);

// WHERE USED: DELETE /api/workshops/mine/:id — delete workshop on /artisan/workshops.
// HOW USED: protect + artisanOnly + idParamValidators + validate.
router.delete('/mine/:id', protect, artisanOnly, idParamValidators, validate, deleteWorkshop);

// WHERE USED: GET /api/workshops/my-bookings — /my-bookings customer list.
// HOW USED: protect (any logged-in user); listMyBookings returns caller's bookings.
router.get('/my-bookings', protect, listMyBookings);

// WHERE USED: DELETE /api/workshops/bookings/:id — cancel button on /my-bookings.
// HOW USED: protect + idParamValidators + validate; cancelBooking restores seats.
router.delete('/bookings/:id', protect, idParamValidators, validate, cancelBooking);

// WHERE USED: PATCH /api/workshops/:id — active/inactive toggle on /admin/workshops.
// HOW USED: protect + adminOnly + isActive boolean validator + validate.
router.patch('/:id', protect, adminOnly, [
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean')
], validate, adminToggleActive);

// WHERE USED: GET /api/workshops/:id — /workshop/:id detail page.
// HOW USED: public + idParamValidators + validate; getWorkshop controller.
router.get('/:id', idParamValidators, validate, getWorkshop);

// WHERE USED: POST /api/workshops/:id/book — "Book workshop" form on /workshop/:id.
// HOW USED: protect + bookWorkshopValidators + validate; bookWorkshop controller
// checks seats and creates the booking (payment via /api/payments later).
router.post('/:id/book', protect, bookWorkshopValidators, validate, bookWorkshop);

export default router;
