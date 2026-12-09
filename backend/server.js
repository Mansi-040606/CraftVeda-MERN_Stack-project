import dotenv from 'dotenv';
dotenv.config();
import app from './src/app.js';
import connectDB from './src/config/db.js';
import { verifyMailer } from './src/utils/mailer.js';
import { ensureDefaultProductCategories } from './src/utils/productCategories.js';

const PORT = process.env.PORT || 5000;

// WHERE USED: process entry point — `node server.js` / npm start.
// HOW USED: connect Mongo first, run one-shot SMTP health check, then
// app.listen; exits on DB failure or EADDRINUSE port conflict.
connectDB().then(async () => {
  await ensureDefaultProductCategories();
  await verifyMailer();
  const server = app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `Port ${PORT} is already in use — another CraftVeda backend is still running.\n` +
        `Find and stop it with:\n` +
        `  netstat -ano | findstr :${PORT}\n` +
        `  taskkill /PID <pid> /F`
      );
      process.exit(1);
    }
    throw err;
  });
}).catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
