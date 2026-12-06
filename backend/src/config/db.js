import mongoose from 'mongoose';

// WHERE USED: called by server.js before app.listen (seed scripts reuse the same pattern).
// HOW USED: connects to MONGO_URI (default mongodb://localhost:27017/craftveda),
// logs success, rethrows so the caller can exit.
const connectDB = async () => {
  const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/craftveda';

  try {
    await mongoose.connect(MONGO_URI);
    console.log('MongoDB connected successfully');
  } catch (error) {
    console.error('MongoDB connection error:', error.message);
    throw error;
  }
};

// WHERE USED: fires whenever the driver drops the connection.
// HOW USED: logs a disconnect notice for ops visibility.
mongoose.connection.on('disconnected', () => {
  console.log('MongoDB disconnected');
});

// WHERE USED: fires on driver-level Mongo errors.
// HOW USED: logs the error; the server keeps running.
mongoose.connection.on('error', (err) => {
  console.error('MongoDB error:', err);
});

export default connectDB;
