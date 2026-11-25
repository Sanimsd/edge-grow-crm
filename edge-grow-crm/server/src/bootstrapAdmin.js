import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from './models/User.js';
const {MONGODB_URI,ADMIN_NAME,ADMIN_EMAIL,ADMIN_PASSWORD}=process.env;
if(!MONGODB_URI||!ADMIN_NAME||!ADMIN_EMAIL||!ADMIN_PASSWORD){console.error('Set MONGODB_URI, ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD in server/.env first');process.exit(1)}
if(ADMIN_PASSWORD.length<12){console.error('ADMIN_PASSWORD must be at least 12 characters');process.exit(1)}
await mongoose.connect(MONGODB_URI);
const email=ADMIN_EMAIL.trim().toLowerCase();
const existing=await User.findOne({email});
if(existing){console.error('A user with this email already exists. Bootstrap stopped without changing it.');await mongoose.disconnect();process.exit(1)}
await User.create({name:ADMIN_NAME,email,passwordHash:await bcrypt.hash(ADMIN_PASSWORD,12),role:'super_admin',emailVerified:true,status:'active',clientId:null});
console.log(`Super Admin created: ${email}`);
await mongoose.disconnect();
