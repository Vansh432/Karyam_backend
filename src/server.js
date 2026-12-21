import app from './app.js';
import { dotenvConfig } from './config/env.js';
import { connectDB } from './config/db.js';
const port=dotenvConfig.port;

const startServer=()=>{
    
     connectDB();
    app.listen(port,(err)=>{
        if(err){
            console.log("Server is not runing and error ",err);
            return
        }
        console.log("Server is running on port: ",port)
    })
}

startServer();