import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import authRoutes from './routes/auth.js';
import productRoutes from './routes/products.js';
import productCategoryRoutes from './routes/productCategories.js';
import artisanRoutes from './routes/artisans.js';
import artisanApplicationRoutes from './routes/artisanApplications.js';
import workshopRoutes from './routes/workshops.js';
import orderRoutes from './routes/orders.js';
import cartRoutes from './routes/cart.js';
import wishlistRoutes from './routes/wishlist.js';
import paymentRoutes from './routes/payments.js';
import reviewRoutes from './routes/reviews.js';
import donationRoutes from './routes/donations.js';
import certificateRoutes from './routes/certificates.js';
import giTagRoutes from './routes/giTags.js';
import craftStoryRoutes from './routes/craftStories.js';
import adminRoutes from './routes/admin.js';
import errorHandler from './middleware/errorHandler.js';

const app = express();

// WHERE USED: every incoming request (global middleware, registered before routes).
// HOW USED: helmet = secure response headers; cors = allow CLIENT_URL origins
// with credentials; express.json = parse JSON bodies; morgan('dev') = logging.
app.use(helmet());
app.use(cors({
  origin: (origin, callback) => {
    const allowed = (process.env.CLIENT_URL || '')
      .split(',')
      .map((url) => url.trim())
      .filter(Boolean);

    if (!origin || allowed.includes(origin)) {
      return callback(null, true);
    }
    callback(null, false);
  },
  credentials: true
}));
app.use('/api/payments/webhook', express.raw({ type: 'application/json', limit: '100kb' }));
app.use(express.json());
app.use(morgan('dev'));

// HOW USED: NODE_ENV read lazily because app.js evaluates before dotenv.config() in server.js.
const isDev = () => process.env.NODE_ENV !== 'production';

// WHERE USED: all /api/* requests — general API rate limit.
// HOW USED: 100 req per 15 min in production; dev allows 100000 and skips GETs.
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: () => (isDev() ? 100000 : 100),
  skip: (req) => isDev() && req.method === 'GET',
  message: { message: 'Too many requests, please try again later.' }
});
app.use('/api/', limiter);

// WHERE USED: POST /api/auth/login, /api/auth/register, /api/auth/google.
// HOW USED: strict 20 attempts per 15 min per IP — credential endpoints only,
// profile reads are never throttled.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { message: 'Too many authentication attempts, please try again later.' }
});
app.use(['/api/auth/login', '/api/auth/register', '/api/auth/google'], authLimiter);

// WHERE USED: POST /api/auth/forgot-password, /api/auth/verify-otp,
// POST /api/auth/reset-password.
// HOW USED: same 20 per 15 min strictness as authLimiter but keyed by
// IP + email so one shared IP cannot lock out other accounts; the per-email
// cooldown (60 s) and hourly cap (5) are enforced in the controller.
const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  keyGenerator: (req) => `${req.ip}:${String(req.body?.email || '').toLowerCase()}`,
  message: { message: 'Too many attempts, please try again later.' }
});
app.use(
  ['/api/auth/forgot-password', '/api/auth/verify-otp', '/api/auth/reset-password'],
  otpLimiter
);

// WHERE USED: mounts every API router — all client pages call these /api paths.
// HOW USED: express Router modules; auth/validators run inside each route file.
app.use('/api/auth', authRoutes);
app.use('/api/product-categories', productCategoryRoutes);
app.use('/api/products', productRoutes);
app.use('/api/artisans', artisanRoutes);
app.use('/api/artisan-applications', artisanApplicationRoutes);
app.use('/api/workshops', workshopRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/donations', donationRoutes);
app.use('/api/certificates', certificateRoutes);
app.use('/api/gi-tags', giTagRoutes);
app.use('/api/craft-stories', craftStoryRoutes);
app.use('/api/admin', adminRoutes);

// WHERE USED: GET /api/health — uptime/monitoring probe.
// HOW USED: returns { status: 'ok', timestamp } as JSON.
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// WHERE USED: any handler that throws ApiError or a validation error.
// HOW USED: global error handler converts thrown errors to JSON responses.
app.use(errorHandler);

// WHERE USED: any request that matched no route above.
// HOW USED: JSON 404 response for unknown paths.
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

export default app;
