
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

export async function sendOtpEmail(to, otp, purpose) {
  if (!process.env.RESEND_API_KEY) {
    throw new Error('Email service is not configured. Check RESEND_API_KEY.');
  }

  const subjects = {
    registration: 'Verify your EDGE GROW CRM email',
    login: 'Your EDGE GROW CRM login code',
    password_reset: 'Reset your EDGE GROW CRM password'
  };

  try {
    const { data, error } = await resend.emails.send({
      from: process.env.MAIL_FROM || 'EDGE GROW CRM <onboarding@resend.dev>',
      to: [to],
      subject: subjects[purpose] || 'Your EDGE GROW CRM verification code',
      text: `Your verification code is ${otp}. It expires in 5 minutes. You can use it only once. Do not share this code with anyone.`
    });

    if (error) {
      console.error('RESEND EMAIL ERROR:', error);
      throw new Error(error.message || 'Failed to send OTP email');
    }

    console.log('OTP email accepted by Resend:', data?.id);
  } catch (error) {
    console.error('OTP EMAIL ERROR:', error.message);
    throw error;
  }
}
