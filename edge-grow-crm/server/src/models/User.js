import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, lowercase: true, trim: true, unique: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['super_admin', 'client_admin', 'manager', 'employee'], default: 'client_admin' },
  clientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', default: null },
  emailVerified: { type: Boolean, default: false },
  status: { type: String, enum: ['pending', 'active', 'rejected', 'suspended'], default: 'pending' },
  otpHash: String,
  otpPurpose: String,
  otpExpiresAt: Date,
  otpAttempts: { type: Number, default: 0 },
  otpLastSentAt: Date,
  loginOtpVerifiedAt: Date
}, { timestamps: true });

export default mongoose.model('User', userSchema);
