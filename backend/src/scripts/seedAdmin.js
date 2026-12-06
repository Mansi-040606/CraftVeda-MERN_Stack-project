import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from '../models/User.js';

dotenv.config();

// WHERE USED: called by seedAdmin() before any query.
// HOW USED: connects with MONGO_URI, exits the process on connection failure.
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('MongoDB connected');
  } catch (error) {
    console.error('MongoDB connection error:', error.message);
    process.exit(1);
  }
};

// WHERE USED: script entry — `node src/scripts/seedAdmin.js` bootstraps the
// first admin account for the CraftVeda admin panel.
// HOW USED: ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME env overrides with
// defaults admin@craftveda.com / Admin@123456 / Admin; no-ops if one exists.
const seedAdmin = async () => {
  await connectDB();

  const adminEmail = process.env.ADMIN_EMAIL || 'admin@craftveda.com';
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@123456';
  const adminName = process.env.ADMIN_NAME || 'Admin';

  // QUERY: main — check whether this admin email already exists.
  const existingAdmin = await User.findOne({ email: adminEmail });
  if (existingAdmin) {
    console.log('Admin user already exists');
    process.exit(0);
  }

  // QUERY: insert the ACTIVE ADMIN account used for /admin login.
  const admin = await User.create({
    name: adminName,
    email: adminEmail,
    password: adminPassword,
    role: 'ADMIN',
    status: 'ACTIVE'
  });

  console.log(`Admin created successfully:`);
  console.log(`Email: ${adminEmail}`);
  console.log(`Password: ${adminPassword}`);
  console.log(`Role: ${admin.role}`);

  await mongoose.connection.close();
  console.log('MongoDB connection closed');
};

seedAdmin();
