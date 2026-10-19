export const sendSucces=(res,{status="200",data={},message="Successfully done"})=>{
     return res.status(status ).json({status:true,data,message});
}

export const sendError=(res,{status=500,errors=[],message})=>{
   return res.status(status).json({status:false,message,errors})
}