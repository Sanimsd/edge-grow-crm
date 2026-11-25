import nodemailer from 'nodemailer';
export async function sendOtpEmail(to,otp,purpose){
 if(!process.env.SMTP_HOST){if(process.env.NODE_ENV==='production')throw new Error('Email service is not configured');console.log(`[DEV ONLY] ${purpose} OTP for ${to}: ${otp}`);return;}
 const transporter=nodemailer.createTransport({host:process.env.SMTP_HOST,port:Number(process.env.SMTP_PORT||587),secure:process.env.SMTP_SECURE==='true',auth:process.env.SMTP_USER?{user:process.env.SMTP_USER,pass:process.env.SMTP_PASS}:undefined});
 await transporter.sendMail({from:process.env.MAIL_FROM||process.env.SMTP_USER,to,subject:purpose==='registration'?'Verify your EDGE GROW CRM email':'Your EDGE GROW CRM login code',text:`Your verification code is ${otp}. It expires in 5 minutes. Do not share this code.`});
}
