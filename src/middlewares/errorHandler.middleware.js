import {sendError} from "../shared/response/response.js";
export const errorHandler=(err,req,res,next)=>{
    const statusCode=err.statusCode || 500;

    const message=err.message || "Something went wrong";

    return sendError(res,{statusCode,message,errors:err?.errors||[]});
}