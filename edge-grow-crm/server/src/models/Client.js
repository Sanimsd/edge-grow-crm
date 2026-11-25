import mongoose from 'mongoose';
const clientSchema = new mongoose.Schema({businessName:{type:String,required:true,trim:true},industry:{type:String,default:'Other'},ownerName:{type:String,required:true},email:{type:String,required:true,lowercase:true,trim:true,unique:true},status:{type:String,enum:['pending','active','rejected','suspended'],default:'pending'},plan:{type:String,enum:['Starter','Professional','Enterprise'],default:'Starter'}},{timestamps:true});
export default mongoose.model('Client',clientSchema);
