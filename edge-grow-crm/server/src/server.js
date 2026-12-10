import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import authRoutes from './routes/auth.js';
const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({origin:(process.env.CLIENT_ORIGIN||'http://localhost:5173').split(','),credentials:true}));
app.use(express.json({limit:'20kb'}));
app.get('/api/health',(req,res)=>res.json({status:'ok',service:'EDGE GROW CRM API'}));
app.use('/api/auth',rateLimit({windowMs:15*60*1000,limit:60,standardHeaders:true,legacyHeaders:false}),authRoutes);
app.use((err,req,res,next)=>{console.error(err);res.status(500).json({message:'Internal server error'})});
const port=Number(process.env.PORT||5000);
if(!process.env.MONGODB_URI||!process.env.JWT_SECRET||!process.env.JWT_REFRESH_SECRET){console.error('Missing MONGODB_URI, JWT_SECRET or JWT_REFRESH_SECRET in server/.env');process.exit(1)}
mongoose.connect(process.env.MONGODB_URI).then(()=>app.listen(port,()=>console.log(`EDGE GROW API listening on http://localhost:${port}`))).catch(err=>{console.error('MongoDB connection failed:',err.message);process.exit(1)});
