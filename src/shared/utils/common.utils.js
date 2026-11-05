import argon from 'argon2'

export const filterResponseData=(data,fields=["_id","createdAt","updatedAt","__v","isDelete"])=>{
     return Object.keys(data).reduce((acc,key)=>{
        if(!fields.includes(key)){
            acc[key]=data[key]
        }
        return acc;
    }, {})  
}

export const convertToHash=(value)=>{
     const hashValue=argon.hash(value);
     return hashValue;
}