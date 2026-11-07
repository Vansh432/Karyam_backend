import mongoose from 'mongoose'

const projectSchema=new mongoose.Schema({
    workspaceId:{
        type:mongoose.Schema.Types.ObjectId,
        ref:'workspace',
        required:[true,"workspaceId is required"]
    }
})