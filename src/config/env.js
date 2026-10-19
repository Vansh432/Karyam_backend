import dotenv from 'dotenv'
dotenv.config();


const dotenvConfig={
    port:process.env.PORT || 8000,
    dbUrl:process.env.DB_URL || "mongodb://localhost:27017/test",
    dbName:process.env.DB_NAME || "test",
    allowedOrigin:process.env.allowedOrigin || "*"
}

export { dotenvConfig };