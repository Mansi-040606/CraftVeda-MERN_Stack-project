import express from 'express';
import { body } from 'express-validator';
import ArtisanApplication from '../models/ArtisanApplication.js';
import User from '../models/User.js';
import Artisan from '../models/Artisan.js';
import { protect, adminOnly, allowRoles } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import catchAsync from '../utils/catchAsync.js';
import ApiError from '../utils/ApiError.js';

// UI USED IN:
// /become-artisan (submit + track own application) and
// /admin/applications (review queue: approve/reject).
// HOW USED: protect gates login; allowRoles('CUSTOMER') for submitter routes,
// adminOnly for review routes; express-validator + validate on create body;
// approve flow promotes User role and seeds an Artisan profile.
// MAIN QUERY PURPOSE: find/create applications, approve → role upgrade + profile.
const router = express.Router();

// HOW USED: express-validator chain for POST / body validation.
// WHERE USED: /become-artisan application form.
const applicationValidators = [
  body('businessName')
    .notEmpty().withMessage('Business name is required').bail()
    .isString().withMessage('Business name must be a string').bail()
    .trim()
    .isLength({ min: 2 }).withMessage('Business name must be at least 2 characters'),
  body('craftTypes')
    .notEmpty().withMessage('Craft types are required').bail()
    .isArray({ min: 1 }).withMessage('Craft types must be a non-empty array'),
  body('craftTypes.*')
    .isString().withMessage('Craft types must contain only strings').bail()
    .trim()
    .notEmpty().withMessage('Craft types cannot contain empty values'),
  body('skills')
    .notEmpty().withMessage('Skills are required').bail()
    .isArray({ min: 1 }).withMessage('Skills must be a non-empty array'),
  body('skills.*')
    .isString().withMessage('Skills must contain only strings').bail()
    .trim()
    .notEmpty().withMessage('Skills cannot contain empty values')
];

// WHERE USED: POST /api/artisan-applications — /become-artisan form submit.
// HOW USED: protect + allowRoles('CUSTOMER') + applicationValidators + validate;
// one open application per user enforced by the lookup below.
router.post('/', protect, allowRoles('CUSTOMER'), applicationValidators, validate, catchAsync(async (req, res) => {

  // QUERY: main — block a second application while one already exists for this user.
  const existingApplication = await ArtisanApplication.findOne({ user: req.user._id });
  if (existingApplication) {
    throw new ApiError(400, 'You already have a pending application');
  }

  // QUERY: main — insert the new application document (status defaults to PENDING).
  const application = await ArtisanApplication.create({
    ...req.body,
    user: req.user._id
  });

  res.status(201).json({
    success: true,
    message: 'Application submitted successfully',
    application
  });
}));

// WHERE USED: GET /api/artisan-applications — /admin/applications review table.
// HOW USED: protect + adminOnly; optional ?status= filter; reviewer + applicant populated.
router.get('/', protect, adminOnly, catchAsync(async (req, res) => {
  const { status } = req.query;
  const query = status ? { status } : {};

  // QUERY: main — list applications (optionally filtered) with applicant and reviewer names.
  const applications = await ArtisanApplication.find(query)
    .populate('user', 'name email phone avatar')
    .populate('reviewedBy', 'name')
    .sort('-createdAt');

  res.json({
    success: true,
    count: applications.length,
    applications
  });
}));

// WHERE USED: GET /api/artisan-applications/my-application — /become-artisan
// status tracker for the logged-in customer.
// HOW USED: protect + allowRoles('CUSTOMER'); 404 when none exists.
router.get('/my-application', protect, allowRoles('CUSTOMER'), catchAsync(async (req, res) => {

  // QUERY: main — fetch the caller's own application with reviewer name.
  const application = await ArtisanApplication.findOne({ user: req.user._id })
    .populate('reviewedBy', 'name');

  if (!application) {
    throw new ApiError(404, 'No application found');
  }

  res.json({
    success: true,
    application
  });
}));

// WHERE USED: GET /api/artisan-applications/:id — application detail (admin review drawer).
// HOW USED: protect (any logged-in user); populated applicant + reviewer; 404 when missing.
router.get('/:id', protect, catchAsync(async (req, res) => {

  // QUERY: main — load one application with applicant and reviewer details.
  const application = await ArtisanApplication.findById(req.params.id)
    .populate('user', 'name email phone avatar')
    .populate('reviewedBy', 'name');

  if (!application) {
    throw new ApiError(404, 'Application not found');
  }

  res.json({
    success: true,
    application
  });
}));

// WHERE USED: PUT /api/artisan-applications/:id/approve — Approve button on
// /admin/applications.
// HOW USED: protect + adminOnly; only PENDING can be approved; promotes user to
// ARTISAN and seeds an unverified Artisan profile when none exists.
router.put('/:id/approve', protect, adminOnly, catchAsync(async (req, res) => {

  // QUERY: main — load application to check current status before approving.
  const application = await ArtisanApplication.findById(req.params.id);
  if (!application) {
    throw new ApiError(404, 'Application not found');
  }

  if (application.status !== 'PENDING') {
    throw new ApiError(400, 'Application is not pending');
  }

  application.status = 'APPROVED';
  application.adminNotes = req.body.adminNotes || 'Approved';
  application.reviewedAt = new Date();
  application.reviewedBy = req.user._id;

  // QUERY: main — persist approval state on the application document.
  await application.save();

  // QUERY: main — promote the applicant's User role to ARTISAN.
  await User.findByIdAndUpdate(application.user, { role: 'ARTISAN' });

  // QUERY: check whether an artisan profile already exists for this user.
  const existingArtisan = await Artisan.findOne({ user: application.user });
  if (!existingArtisan) {

    // QUERY: main — seed a new (unverified) Artisan profile from the application.
    await Artisan.create({
      user: application.user,
      businessName: application.businessName,
      description: application.description,
      craftTypes: application.craftTypes,
      skills: application.skills,
      yearsOfExperience: application.yearsOfExperience,
      location: application.location,
      isVerified: false
    });
  }

  res.json({
    success: true,
    message: 'Application approved. User is now an artisan.',
    application
  });
}));

// WHERE USED: PUT /api/artisan-applications/:id/reject — Reject button on
// /admin/applications.
// HOW USED: protect + adminOnly; only PENDING can be rejected; user role unchanged.
router.put('/:id/reject', protect, adminOnly, catchAsync(async (req, res) => {

  // QUERY: main — load application to check current status before rejecting.
  const application = await ArtisanApplication.findById(req.params.id);
  if (!application) {
    throw new ApiError(404, 'Application not found');
  }

  if (application.status !== 'PENDING') {
    throw new ApiError(400, 'Application is not pending');
  }

  application.status = 'REJECTED';
  application.adminNotes = req.body.adminNotes || 'Rejected';
  application.reviewedAt = new Date();
  application.reviewedBy = req.user._id;

  // QUERY: main — persist rejection state on the application document.
  await application.save();

  res.json({
    success: true,
    message: 'Application rejected.',
    application
  });
}));

export default router;