import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from './models/User.js';

const { MONGODB_URI, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

if (!MONGODB_URI || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error('Missing required environment variables.');
  process.exit(1);
}

if (ADMIN_PASSWORD.length < 12) {
  console.error('ADMIN_PASSWORD must be at least 12 characters.');
  process.exit(1);
}

try {
  await mongoose.connect(MONGODB_URI);

  const email = ADMIN_EMAIL.trim().toLowerCase();
  const user = await User.findOne({ email });

  if (!user) {
    throw new Error(`No account found for ${email}`);
  }

  user.passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
  user.role = 'super_admin';
  user.emailVerified = true;
  user.status = 'active';
  user.clientId = null;

  user.otpHash = undefined;
  user.otpPurpose = undefined;
  user.otpExpiresAt = undefined;
  user.otpLastSentAt = undefined;
  user.otpAttempts = 0;

  await user.save();

  console.log(`Super Admin successfully activated: ${email}`);
} catch (error) {
  console.error('Admin setup failed:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}