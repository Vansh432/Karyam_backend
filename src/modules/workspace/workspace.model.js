import mongoose from 'mongoose'
import { STATUS } from '../../shared/constants/common.js'
import { generateWorkspaceId } from '../../shared/utils/workspaceId.js'

const systemSchema=new mongoose.Schema({
    ipAddress:{
        type:String,
        required:[true,"System Ip Address is required"],
        trim:true
    },
    origin:{
        type:String,
        required:[true,"System origin is required"],
        trim:true
    },
})

const workspaceSchema=new mongoose.Schema({
    workspaceId:{
        type:String,
        required:[true,"WorkspaceId is required"],
        trim:true,
        unique:[true,"WorkspaceId must be unique"],
        default:generateWorkspaceId
    },
    status:{
        type:String,
        enum:Object.values(STATUS),
        default:STATUS.active
    },
    systemDetails:systemSchema,
    isDelete:{
        type:Boolean,
        default:false
    },
  
},{timestamps:true})

const Workspace=mongoose.model('workspace',workspaceSchema)

export {Workspace}

