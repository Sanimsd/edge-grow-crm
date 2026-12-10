import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Client from '../models/Client.js';
import { makeOtp, hashOtp, normalizeEmail, signAccessToken } from '../utils.js';
import { sendOtpEmail } from '../mailer.js';
import { requireAuth, requireSuperAdmin } from '../middleware/auth.js';

const router = Router();
const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_RESEND_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;

const publicUser = user => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  clientId: user.clientId,
  status: user.status
});

function validOtp(user, otp, purpose) {
  return Boolean(
    user &&
    user.otpPurpose === purpose &&
    user.otpExpiresAt &&
    user.otpExpiresAt > Date.now() &&
    (user.otpAttempts || 0) < OTP_MAX_ATTEMPTS &&
    user.otpHash === hashOtp(otp)
  );
}

function hasResendCooldown(user) {
  return user.otpLastSentAt &&
    Date.now() - new Date(user.otpLastSentAt).getTime() < OTP_RESEND_MS;
}

async function issueOtp(user, purpose) {
  if (hasResendCooldown(user)) {
    const seconds = Math.ceil((OTP_RESEND_MS - (Date.now() - new Date(user.otpLastSentAt).getTime())) / 1000);
    const error = new Error(`Please wait ${seconds} seconds before requesting another OTP.`);
    error.status = 429;
    throw error;
  }

  const otp = makeOtp();
  user.otpHash = hashOtp(otp);
  user.otpPurpose = purpose;
  user.otpExpiresAt = new Date(Date.now() + OTP_TTL_MS);
  user.otpAttempts = 0;
  user.otpLastSentAt = new Date();
  await user.save();
  try {
    await sendOtpEmail(user.email, otp, purpose);
  } catch (error) {
    user.otpHash = undefined;
    user.otpPurpose = undefined;
    user.otpExpiresAt = undefined;
    user.otpLastSentAt = undefined;
    user.otpAttempts = 0;
    await user.save();
    throw error;
  }
  return otp;
}

function accountAccessError(user) {
  if (!user.emailVerified) return 'Please verify your email before logging in';
  if (user.status === 'pending') return 'Your business account is awaiting Super Admin approval';
  if (user.status !== 'active') return `Your account is ${user.status}. Contact support.`;
  return null;
}

router.post('/register', async (req, res) => {
  try {
    const { name, businessName, industry, email, password } = req.body;
    const normalized = normalizeEmail(email);

    if (!name || !businessName || !normalized || !/^\S+@\S+\.\S+$/.test(normalized) || !password || password.length < 8) {
      return res.status(400).json({ message: 'Enter your name, business, valid email and a password of at least 8 characters' });
    }
    if (await User.exists({ email: normalized })) {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }

    const otp = makeOtp();
    const client = await Client.create({
      businessName,
      industry: industry || 'Other',
      ownerName: name,
      email: normalized,
      status: 'pending'
    });

    let createdUser;
    try {
      const user = await User.create({
        name,
        email: normalized,
        passwordHash: await bcrypt.hash(password, 12),
        role: 'client_admin',
        clientId: client._id,
        emailVerified: false,
        status: 'pending',
        otpHash: hashOtp(otp),
        otpPurpose: 'registration',
        otpExpiresAt: new Date(Date.now() + OTP_TTL_MS),
        otpAttempts: 0,
        otpLastSentAt: new Date()
      });
      createdUser = user;
      await sendOtpEmail(normalized, otp, 'registration');

      const response = { message: 'Verification code sent. Verify your email to submit your application.' };
      if (process.env.NODE_ENV !== 'production' && !process.env.SMTP_HOST) response.devOtp = otp;
      return res.status(201).json(response);
    } catch (error) {
      if (createdUser) await User.findByIdAndDelete(createdUser._id);
      await Client.findByIdAndDelete(client._id);
      throw error;
    }
  } catch (error) {
    console.error(error);
    return res.status(error.status || 500).json({ message: error.message || 'Could not register. Please try again.' });
  }
});

router.post('/verify-registration-otp', async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const otp = String(req.body.otp || '');
    const user = await User.findOne({ email });

    if (!user) return res.status(404).json({ message: 'Registration not found' });
    if (user.emailVerified && user.status === 'pending') {
      return res.json({ message: 'Email already verified. Your application is awaiting Super Admin approval.' });
    }
    if (!validOtp(user, otp, 'registration')) {
      user.otpAttempts = (user.otpAttempts || 0) + 1;
      await user.save();
      return res.status(400).json({ message: 'Invalid or expired OTP. Request a new code if needed.' });
    }

    user.emailVerified = true;
    user.otpHash = undefined;
    user.otpPurpose = undefined;
    user.otpExpiresAt = undefined;
    user.otpAttempts = 0;
    await user.save();

    return res.json({ message: 'Email verified. Your business application is now pending Super Admin approval.' });
  } catch (error) {
    return res.status(500).json({ message: 'Could not verify OTP' });
  }
});

// Existing password login remains password + email OTP (two-step verification).
router.post('/login', async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || '');
    const user = await User.findOne({ email });

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ message: 'Incorrect email or password' });
    }

    const accessError = accountAccessError(user);
    if (accessError) return res.status(403).json({ message: accessError });

    const otp = await issueOtp(user, 'login');
    const response = { message: 'Login verification code sent to your email.' };
    if (process.env.NODE_ENV !== 'production' && !process.env.SMTP_HOST) response.devOtp = otp;
    return res.json(response);
  } catch (error) {
    console.error(error);
    return res.status(error.status || 500).json({
      message: error.message || 'Could not start login. Check email service configuration.'
    });
  }
});

// Passwordless email OTP login.
router.post('/login-otp', async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const user = await User.findOne({ email });

    // Use the same response for unknown/ineligible accounts to reduce account enumeration.
    if (!user || accountAccessError(user)) {
      return res.json({ message: 'If this email belongs to an eligible account, a login code will be sent.' });
    }

    const otp = await issueOtp(user, 'login');
    const response = { message: 'If this email belongs to an eligible account, a login code will be sent.' };
    if (process.env.NODE_ENV !== 'production' && !process.env.SMTP_HOST) response.devOtp = otp;
    return res.json(response);
  } catch (error) {
    console.error(error);
    return res.status(error.status || 500).json({ message: error.message || 'Could not send login OTP. Please try again.' });
  }
});

router.post('/verify-login-otp', async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const otp = String(req.body.otp || '');
    const user = await User.findOne({ email });

    if (!user || !validOtp(user, otp, 'login')) {
      if (user) {
        user.otpAttempts = (user.otpAttempts || 0) + 1;
        await user.save();
      }
      return res.status(400).json({ message: 'Invalid or expired OTP. Request a new code if needed.' });
    }

    const accessError = accountAccessError(user);
    if (accessError) return res.status(403).json({ message: accessError });

    user.otpHash = undefined;
    user.otpPurpose = undefined;
    user.otpExpiresAt = undefined;
    user.otpAttempts = 0;
    await user.save();

    return res.json({ accessToken: signAccessToken(user), user: publicUser(user) });
  } catch (error) {
    return res.status(500).json({ message: 'Could not complete login' });
  }
});

// Request a password-reset code. The response does not reveal whether an email exists.
router.post('/forgot-password', async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const user = await User.findOne({ email });
    const message = 'If an eligible account exists for this email, a password reset code will be sent.';

    if (!user || !user.emailVerified || user.status !== 'active') {
      return res.json({ message });
    }

    const otp = await issueOtp(user, 'password_reset');
    const response = { message };
    if (process.env.NODE_ENV !== 'production' && !process.env.SMTP_HOST) response.devOtp = otp;
    return res.json(response);
  } catch (error) {
    console.error(error);
    return res.status(error.status || 500).json({ message: error.message || 'Could not request password reset.' });
  }
});

// Verify the reset code and replace the password in one operation.
router.post('/reset-password', async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const otp = String(req.body.otp || '');
    const newPassword = String(req.body.newPassword || '');

    if (newPassword.length < 8) {
      return res.status(400).json({ message: 'Your new password must be at least 8 characters.' });
    }

    const user = await User.findOne({ email });
    if (!user || !validOtp(user, otp, 'password_reset')) {
      if (user) {
        user.otpAttempts = (user.otpAttempts || 0) + 1;
        await user.save();
      }
      return res.status(400).json({ message: 'Invalid or expired reset code. Request a new code if needed.' });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.otpHash = undefined;
    user.otpPurpose = undefined;
    user.otpExpiresAt = undefined;
    user.otpAttempts = 0;
    await user.save();

    return res.json({ message: 'Password reset successfully. You can now sign in with your new password.' });
  } catch (error) {
    return res.status(500).json({ message: 'Could not reset password. Please try again.' });
  }
});

router.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

router.get('/admin/pending', requireAuth, requireSuperAdmin, async (req, res) => {
  const users = await User.find({ role: 'client_admin', status: 'pending', emailVerified: true })
    .populate('clientId')
    .select('-passwordHash -otpHash');
  res.json({
    applications: users.map(user => ({
      id: user._id,
      name: user.name,
      email: user.email,
      businessName: user.clientId?.businessName,
      industry: user.clientId?.industry,
      submittedAt: user.createdAt
    }))
  });
});

router.post('/admin/:userId/decision', requireAuth, requireSuperAdmin, async (req, res) => {
  const { decision } = req.body;
  if (!['approve', 'reject'].includes(decision)) {
    return res.status(400).json({ message: 'Decision must be approve or reject' });
  }

  const user = await User.findOne({ _id: req.params.userId, role: 'client_admin' });
  if (!user) return res.status(404).json({ message: 'Application not found' });

  user.status = decision === 'approve' ? 'active' : 'rejected';
  await user.save();
  if (user.clientId) await Client.findByIdAndUpdate(user.clientId, { status: user.status });

  res.json({ message: `Business application ${decision}d`, user: publicUser(user) });
});

export default router;
