import { body, param, query } from 'express-validator';

// HOW USED: allowed enum values shared by the workshop list/create/update chains.
const DURATION_UNITS = ['minutes', 'hours', 'days'];
const LEVELS = ['beginner', 'intermediate', 'advanced', 'all'];
const LOCATION_TYPES = ['online', 'offline', 'hybrid'];

// WHERE USED: GET /api/workshops — public workshop list (workshops.js listWorkshops).
// HOW USED: query chain run by `validate` — page/limit bounds, craftType/level/
// location/city/search filters, from/to ISO date range.
export const listWorkshopsValidators = [
  query('page')
    .optional()
    .isInt({ min: 1 }).withMessage('Page must be an integer of at least 1')
    .toInt(),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 }).withMessage('Limit must be an integer between 1 and 50')
    .toInt(),
  query('craftType')
    .optional()
    .isString().withMessage('Craft type must be a string').bail()
    .trim()
    .notEmpty().withMessage('Craft type cannot be empty'),
  query('level')
    .optional()
    .isIn(LEVELS).withMessage(`Level must be one of: ${LEVELS.join(', ')}`),
  query('location')
    .optional()
    .isIn(LOCATION_TYPES).withMessage(`Location must be one of: ${LOCATION_TYPES.join(', ')}`),
  query('city')
    .optional()
    .isString().withMessage('City must be a string').bail()
    .trim()
    .notEmpty().withMessage('City cannot be empty'),
  query('search')
    .optional()
    .isString().withMessage('Search must be a string').bail()
    .trim()
    .notEmpty().withMessage('Search cannot be empty'),
  query('from')
    .optional()
    .isISO8601().withMessage('From date must be a valid date'),
  query('to')
    .optional()
    .isISO8601().withMessage('To date must be a valid date')
];

// WHERE USED: shared by POST /api/workshops/mine and PUT /api/workshops/mine/:id.
// HOW USED: body chain — schedule slots need an ISO date plus HH:mm start/end,
// and each slot's endTime must be later than its startTime.
const scheduleValidators = [
  body('schedule')
    .optional()
    .isArray({ min: 1 }).withMessage('Add at least one scheduled session'),
  body('schedule.*.date')
    .notEmpty().withMessage('Schedule date is required').bail()
    .isISO8601().withMessage('Schedule date must be a valid date'),
  body('schedule.*.startTime')
    .notEmpty().withMessage('Start time is required').bail()
    .matches(/^([01]\d|2[0-3]):[0-5]\d$/).withMessage('Start time must use 24-hour HH:mm format'),
  body('schedule.*.endTime')
    .notEmpty().withMessage('End time is required').bail()
    .matches(/^([01]\d|2[0-3]):[0-5]\d$/).withMessage('End time must use 24-hour HH:mm format'),
  body('schedule')
    .optional()
    .custom((schedule) =>
      Array.isArray(schedule) &&
      schedule.every((slot) =>
        slot &&
        typeof slot.startTime === 'string' &&
        typeof slot.endTime === 'string' &&
        slot.endTime > slot.startTime
      )
    )
    .withMessage('Each session end time must be later than its start time')
];

// WHERE USED: shared by create/update workshop bodies (POST/PUT /api/workshops/mine).
// HOW USED: optional materials array — each entry needs a name string and an
// optional description string.
const materialValidators = [
  body('materials')
    .optional()
    .isArray().withMessage('Materials must be an array'),
  body('materials.*.name')
    .notEmpty().withMessage('Material name is required').bail()
    .isString().withMessage('Material name must be a string'),
  body('materials.*.description')
    .optional()
    .isString().withMessage('Material description must be a string')
];

// WHERE USED: POST /api/workshops/mine — artisan creates a workshop
// (protect + artisanOnly + validate in workshops.js).
// HOW USED: body chain — required title/description/craftType/duration/
// maxParticipants/price; optional level/language/images/video; offline
// locations need venue name + address; then schedule and materials.
export const createWorkshopValidators = [
  body('title')
    .notEmpty().withMessage('Title is required').bail()
    .isString().withMessage('Title must be a string').bail()
    .trim()
    .isLength({ min: 3 }).withMessage('Title must be at least 3 characters'),
  body('description')
    .notEmpty().withMessage('Description is required').bail()
    .isString().withMessage('Description must be a string')
    .trim(),
  body('craftType')
    .notEmpty().withMessage('Craft type is required').bail()
    .isString().withMessage('Craft type must be a string')
    .trim(),
  body('duration')
    .notEmpty().withMessage('Duration is required').bail()
    .isInt({ min: 1 }).withMessage('Duration must be an integer of at least 1').toInt(),
  body('durationUnit')
    .optional()
    .isIn(DURATION_UNITS).withMessage(`Duration unit must be one of: ${DURATION_UNITS.join(', ')}`),
  body('maxParticipants')
    .notEmpty().withMessage('Max participants is required').bail()
    .isInt({ min: 1 }).withMessage('Max participants must be an integer of at least 1').toInt(),
  body('price')
    .notEmpty().withMessage('Price is required').bail()
    .isFloat({ min: 0 }).withMessage('Price must be a number of 0 or more').toFloat(),
  body('level')
    .optional()
    .isIn(LEVELS).withMessage(`Level must be one of: ${LEVELS.join(', ')}`),
  body('language')
    .optional()
    .isString().withMessage('Language must be a string').bail()
    .trim()
    .notEmpty().withMessage('Language cannot be empty'),
  body('images')
    .optional()
    .isArray().withMessage('Images must be an array'),
  body('images.*')
    .isString().withMessage('Images must contain only strings'),
  body('videoUrl')
    .optional()
    .isString().withMessage('Video URL must be a string'),
  body('location')
    .optional()
    .isObject().withMessage('Location must be an object').bail()
    .custom((location) => {
      if (location.type === 'online') return true;
      const requiredFields = ['venueName', 'address'];
      return requiredFields.every((field) => typeof location[field] === 'string' && location[field].trim());
    })
    .withMessage('In-person workshops need a venue name and a complete written address'),
  body('location.type')
    .optional()
    .isIn(LOCATION_TYPES).withMessage(`Location type must be one of: ${LOCATION_TYPES.join(', ')}`),
  body('location.phone')
    .optional()
    .isString().withMessage('Workshop phone must be a string'),
  body('location.alternativeLocation')
    .optional()
    .isObject().withMessage('Alternative location must be an object').bail()
    .custom((alternativeLocation) => {
      const hasName = Boolean(String(alternativeLocation.venueName || '').trim());
      const hasAddress = Boolean(String(alternativeLocation.address || '').trim());
      return hasName === hasAddress;
    })
    .withMessage('Provide both the alternative venue name and its complete address'),
  body('location.alternativeLocation.venueName')
    .optional()
    .isString().withMessage('Alternative venue name must be a string'),
  body('location.alternativeLocation.address')
    .optional()
    .isString().withMessage('Alternative address must be a string'),
  body('location.address')
    .optional()
    .isString().withMessage('Location address must be a string'),
  body('location.venueName')
    .optional()
    .isString().withMessage('Venue name must be a string'),
  body('location.unit')
    .optional()
    .isString().withMessage('Unit / door number must be a string'),
  body('location.building')
    .optional()
    .isString().withMessage('Building name must be a string'),
  body('location.landmark')
    .optional()
    .isString().withMessage('Landmark must be a string'),
  body('location.district')
    .optional()
    .isString().withMessage('District must be a string'),
  body('location.city')
    .optional()
    .isString().withMessage('Location city must be a string'),
  body('location.state')
    .optional()
    .isString().withMessage('Location state must be a string'),
  body('location.pincode')
    .optional()
    .matches(/^\d{6}$/).withMessage('PIN code must contain 6 digits'),
  body('location.country')
    .optional()
    .isString().withMessage('Country must be a string'),
  body('schedule')
    .isArray({ min: 1 }).withMessage('Add at least one scheduled session'),
  ...scheduleValidators,
  ...materialValidators
];

// WHERE USED: PUT /api/workshops/mine/:id — artisan partial update
// (protect + artisanOnly + validate in workshops.js).
// HOW USED: param id must be a MongoId; every other field is optional but
// carries the same shape and rules as create.
export const updateWorkshopValidators = [
  param('id').isMongoId().withMessage('Workshop id must be a valid id'),
  body('title')
    .optional()
    .isString().withMessage('Title must be a string').bail()
    .trim()
    .isLength({ min: 3 }).withMessage('Title must be at least 3 characters'),
  body('description')
    .optional()
    .isString().withMessage('Description must be a string')
    .trim(),
  body('craftType')
    .optional()
    .isString().withMessage('Craft type must be a string').bail()
    .trim()
    .notEmpty().withMessage('Craft type cannot be empty'),
  body('duration')
    .optional()
    .isInt({ min: 1 }).withMessage('Duration must be an integer of at least 1').toInt(),
  body('durationUnit')
    .optional()
    .isIn(DURATION_UNITS).withMessage(`Duration unit must be one of: ${DURATION_UNITS.join(', ')}`),
  body('maxParticipants')
    .optional()
    .isInt({ min: 1 }).withMessage('Max participants must be an integer of at least 1').toInt(),
  body('price')
    .optional()
    .isFloat({ min: 0 }).withMessage('Price must be a number of 0 or more').toFloat(),
  body('level')
    .optional()
    .isIn(LEVELS).withMessage(`Level must be one of: ${LEVELS.join(', ')}`),
  body('language')
    .optional()
    .isString().withMessage('Language must be a string').bail()
    .trim()
    .notEmpty().withMessage('Language cannot be empty'),
  body('images')
    .optional()
    .isArray().withMessage('Images must be an array'),
  body('images.*')
    .isString().withMessage('Images must contain only strings'),
  body('videoUrl')
    .optional()
    .isString().withMessage('Video URL must be a string'),
  body('location')
    .optional()
    .isObject().withMessage('Location must be an object').bail()
    .custom((location) => {
      if (location.type === 'online') return true;
      const requiredFields = ['venueName', 'address'];
      return requiredFields.every((field) => typeof location[field] === 'string' && location[field].trim());
    })
    .withMessage('In-person workshops need a venue name and a complete written address'),
  body('location.type')
    .optional()
    .isIn(LOCATION_TYPES).withMessage(`Location type must be one of: ${LOCATION_TYPES.join(', ')}`),
  body('location.phone')
    .optional()
    .isString().withMessage('Workshop phone must be a string'),
  body('location.alternativeLocation')
    .optional()
    .isObject().withMessage('Alternative location must be an object').bail()
    .custom((alternativeLocation) => {
      const hasName = Boolean(String(alternativeLocation.venueName || '').trim());
      const hasAddress = Boolean(String(alternativeLocation.address || '').trim());
      return hasName === hasAddress;
    })
    .withMessage('Provide both the alternative venue name and its complete address'),
  body('location.alternativeLocation.venueName')
    .optional()
    .isString().withMessage('Alternative venue name must be a string'),
  body('location.alternativeLocation.address')
    .optional()
    .isString().withMessage('Alternative address must be a string'),
  body('location.address')
    .optional()
    .isString().withMessage('Location address must be a string'),
  body('location.venueName')
    .optional()
    .isString().withMessage('Venue name must be a string'),
  body('location.unit')
    .optional()
    .isString().withMessage('Unit / door number must be a string'),
  body('location.building')
    .optional()
    .isString().withMessage('Building name must be a string'),
  body('location.landmark')
    .optional()
    .isString().withMessage('Landmark must be a string'),
  body('location.district')
    .optional()
    .isString().withMessage('District must be a string'),
  body('location.city')
    .optional()
    .isString().withMessage('Location city must be a string'),
  body('location.state')
    .optional()
    .isString().withMessage('Location state must be a string'),
  body('location.pincode')
    .optional()
    .matches(/^\d{6}$/).withMessage('PIN code must contain 6 digits'),
  body('location.country')
    .optional()
    .isString().withMessage('Country must be a string'),
  body('isActive')
    .optional()
    .isBoolean().withMessage('isActive must be a boolean').toBoolean(),
  ...scheduleValidators,
  ...materialValidators
];

// WHERE USED: POST /api/workshops/:id/book — customer books seats
// (protect + validate in workshops.js).
// HOW USED: param id must be a MongoId; body needs scheduleDate (ISO),
// participants ≥ 1, and HH:mm start/end times for the chosen session.
export const bookWorkshopValidators = [
  param('id').isMongoId().withMessage('Workshop id must be a valid id'),
  body('scheduleDate')
    .notEmpty().withMessage('Schedule date is required').bail()
    .isISO8601().withMessage('Schedule date must be a valid date'),
  body('participants')
    .notEmpty().withMessage('Participants are required').bail()
    .isInt({ min: 1 }).withMessage('Participants must be an integer of at least 1').toInt(),
  body('startTime')
    .notEmpty().withMessage('Choose a published session start time').bail()
    .matches(/^([01]\d|2[0-3]):[0-5]\d$/).withMessage('Start time must use 24-hour HH:mm format'),
  body('endTime')
    .notEmpty().withMessage('Choose a published session end time').bail()
    .matches(/^([01]\d|2[0-3]):[0-5]\d$/).withMessage('End time must use 24-hour HH:mm format')
];

// WHERE USED: GET /api/workshops/:id, DELETE /api/workshops/mine/:id,
// GET /api/workshops/mine/:id/bookings, DELETE /api/workshops/bookings/:id.
// HOW USED: single param chain — :id must be a valid MongoId before the handler runs.
export const idParamValidators = [
  param('id').isMongoId().withMessage('Workshop id must be a valid id')
];

// WHERE USED: PATCH /api/workshops/mine/:id/bookings/:bookingId — artisan
// updates one of their workshop's bookings.
// HOW USED: both params must be MongoIds; optional status in
// booked/confirmed/completed/cancelled and optional trimmed joinLink string.
export const updateBookingValidators = [
  param('id').isMongoId().withMessage('Workshop id must be a valid id'),
  param('bookingId').isMongoId().withMessage('Booking id must be a valid id'),
  body('status')
    .optional()
    .isIn(['booked', 'confirmed', 'completed', 'cancelled'])
    .withMessage('Status must be one of: booked, confirmed, completed, cancelled'),
  body('joinLink')
    .optional()
    .isString().withMessage('Join link must be a string')
    .trim()
];
