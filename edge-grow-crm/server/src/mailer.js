import nodemailer from 'nodemailer';

export async function sendOtpEmail(to, otp, purpose) {
  if (!process.env.SMTP_HOST) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Email service is not configured. Check SMTP_HOST in the backend environment.');
    }
    console.log(`[DEV ONLY] ${purpose} OTP for ${to}: ${otp}`);
    return;
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER ? {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    } : undefined
  });

  const subjects = {
    registration: 'Verify your EDGE GROW CRM email',
    login: 'Your EDGE GROW CRM login code',
    password_reset: 'Reset your EDGE GROW CRM password'
  };

  try {
  const result = await transporter.sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    subject: subjects[purpose] || 'Your EDGE GROW CRM verification code',
    text: `Your verification code is ${otp}. It expires in 5 minutes. You can use it only once. Do not share this code with anyone.`
  });

  console.log('OTP email accepted by SMTP:', result.messageId);
} catch (error) {
  console.error('OTP EMAIL ERROR:', error.code, error.message);
  throw error;
}
}
