import dotenv from 'dotenv'
dotenv.config();

const dotenvConfig={
    port:process.env.PORT || 8000,
    dbUrl:process.env.DB_URL || "mongodb://localhost:27017/test",
    dbName:process.env.DB_NAME || "test",
    allowedOrigin:process.env.allowedOrigin || "*",
    jwtSecret:process.env.JWT_SECRET || "productivity_jwt_secret_key_2026_xyz",
    accessExpiresIn:process.env.ACCESS_EXPIRES_IN || "15m",
    refreshExpiresIn:process.env.REFRESH_EXPIRES_IN || "7d",
    cookieSameSite:process.env.sameSite || "lax",
    cookieSecure:process.env.secure === 'true'
}

export { dotenvConfig };
