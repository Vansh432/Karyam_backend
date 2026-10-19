import mongoose from 'mongoose';
import { asyncHandler } from '../shared/utils/asyncHandler.js';
import { dotenvConfig } from './env.js';


export const connectDB=asyncHandler(async(req,res,next)=>{
   const {dbUrl,dbName}=dotenvConfig

   if(!dbUrl || !dbName){
    return next("Database config is missing")
   }

   await mongoose.connect(dbUrl,{
    dbName:dbName,
    serverSelectionTimeoutMS:10000
   });

    console.log("Database connected successfully")

})