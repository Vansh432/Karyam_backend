export const sendSucces=(res,{status="200",data={},message="Successfully done"})=>{
     return res.status(status ).json({status:true,data,message});
}

export const sendError=(res,{status=500,statusCode,errors=[],message})=>{
   const httpStatus = statusCode || status;
   return res.status(httpStatus).json({status:false,message,errors})
}
