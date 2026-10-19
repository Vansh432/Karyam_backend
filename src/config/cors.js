import cors from 'cors';
import { dotenvConfig } from './env.js';

const allowDomainOrigin=(dotenvConfig.allowedOrigin || "").split(",") || []

const corsOptions={
    origin: (origin,callback)=>{
        if(!origin || allowDomainOrigin.include(origin)){
                  return callback(null,true)
        }
        return callback(new Error("Not allowed by CORS"))
    },
    methods: ["GET","POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials:true,
    exposedHeaders:["Content-Disposition"],
    optionsSuccessStatus:204
}

export default cors(corsOptions)