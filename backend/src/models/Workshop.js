import mongoose from 'mongoose';

// WHERE USED: controllers/workshopController.js (public list/detail, artisan
// CRUD, booking seat updates) mounted by routes/workshops.js.
// HOW USED: workshop schema — session schedule with ≥1-session validator,
// participant seat counters, location (online/offline/hybrid), materials,
// level/language, denormalized rating fields.

const workshopSchema = new mongoose.Schema({
  artisan: { type: mongoose.Schema.Types.ObjectId, ref: 'Artisan', required: true },
  title: { type: String, required: true },
  description: { type: String, required: true },
  craftType: { type: String, required: true },
  duration: { type: Number, required: true },
  durationUnit: { type: String, enum: ['minutes', 'hours', 'days'], default: 'hours' },
  maxParticipants: { type: Number, required: true, min: 1 },
  currentParticipants: { type: Number, default: 0 },
  price: { type: Number, required: true, min: 0 },
  images: [{ type: String }],
  videoUrl: { type: String },
  schedule: {
    type: [{
      date: Date,
      startTime: String,
      endTime: String,
      isBooked: { type: Boolean, default: false }
    }],
    // HOW USED: schema validator — every workshop must have at least one session.
    validate: {
      validator: (sessions) => Array.isArray(sessions) && sessions.length > 0,
      message: 'A workshop must have at least one scheduled session'
    }
  },
  materials: [{ name: String, description: String }],
  level: { type: String, enum: ['beginner', 'intermediate', 'advanced', 'all'], default: 'all' },
  language: { type: String, default: 'English' },
  location: {
    type: { type: String, enum: ['online', 'offline', 'hybrid'], default: 'online' },
    venueName: { type: String, trim: true },
    phone: { type: String, trim: true },
    alternativeLocation: {
      venueName: { type: String, trim: true },
      address: { type: String, trim: true }
    },
    unit: { type: String, trim: true },
    building: { type: String, trim: true },
    address: { type: String, trim: true },
    district: { type: String, trim: true },
    landmark: { type: String, trim: true },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    pincode: { type: String, trim: true },
    country: { type: String, trim: true, default: 'India' }
  },
  isActive: { type: Boolean, default: true },
  rating: { type: Number, default: 0 },
  totalReviews: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

const Workshop = mongoose.model('Workshop', workshopSchema);
export default Workshop;
