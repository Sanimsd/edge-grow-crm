import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
export const normalizeEmail = value => String(value || '').trim().toLowerCase();
export const makeOtp = () => String(crypto.randomInt(100000,1000000));
export const hashOtp = value => crypto.createHash('sha256').update(String(value)).digest('hex');
export const signAccessToken = user => jwt.sign({sub:user._id.toString(),role:user.role,clientId:user.clientId?.toString()||null},process.env.JWT_SECRET,{expiresIn:'15m'});
export const signRefreshToken = user => jwt.sign({sub:user._id.toString(),type:'refresh'},process.env.JWT_REFRESH_SECRET,{expiresIn:'7d'});
