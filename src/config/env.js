import dotenv from 'dotenv'
dotenv.config();

const dotenvConfig={
    port:process.env.PORT || 8000,
    dbUrl:process.env.DB_URL || "mongodb://localhost:27017/test",
    dbName:process.env.DB_NAME || "test",
    // ALLOWED_ORIGIN is the documented name; `allowedOrigin` is kept as a legacy fallback.
    allowedOrigin:process.env.ALLOWED_ORIGIN || process.env.allowedOrigin || "*",
    jwtSecret:process.env.JWT_SECRET || "productivity_jwt_secret_key_2026_xyz",
    // Protects the feedback admin page. Admin access is disabled while this is unset.
    adminPassword:process.env.ADMIN_PASSWORD || "",
    accessExpiresIn:process.env.ACCESS_EXPIRES_IN || "15m",
    refreshExpiresIn:process.env.REFRESH_EXPIRES_IN || "7d",
    cookieSameSite:process.env.SAME_SITE || "lax",
    cookieSecure:process.env.SECURE === 'true',
    accessMaxAge:process.env.ACCESS_MAX_AGE || 900000,
    referseMaxAge:process.env.REFERSE_MAX_AGE || 604800000
}

export { dotenvConfig };
