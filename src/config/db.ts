import { Pool, type PoolConfig } from "pg";
import dotenv from "dotenv";

dotenv.config();

const { DATABASE_URL, DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME } =
  process.env;

// Hosted databases (Render, Supabase, Neon...) need DB_SSL=true.
// Local and Docker databases need DB_SSL=false (the default).
// rejectUnauthorized: false encrypts traffic but does not verify the certificate.
const ssl =
  process.env.DB_SSL?.trim().toLowerCase() === "true"
    ? { rejectUnauthorized: false }
    : false;

// Use DATABASE_URL when it is set, otherwise the separate DB_* values.
const config: PoolConfig = DATABASE_URL
  ? { connectionString: DATABASE_URL, ssl }
  : {
      host: DB_HOST,
      port: Number(DB_PORT) || 5432,
      user: DB_USER,
      password: DB_PASSWORD,
      database: DB_NAME,
      ssl,
    };

if (!DATABASE_URL) {
  const missing = Object.entries({ DB_HOST, DB_USER, DB_PASSWORD, DB_NAME })
    .filter(([, value]) => !value)
    .map(([name]) => name);

  if (missing.length > 0) {
    console.error(
      `Database config missing: ${missing.join(", ")}. ` +
        `Set these (or DATABASE_URL) in ${process.cwd()}/.env`
    );
    process.exit(1);
  }
}

const pool: Pool = new Pool(config);

// Without this handler, a dropped idle connection crashes the whole server.
pool.on("error", (err) => {
  console.error("PostgreSQL idle client error:", err.message);
});

// Test the connection on startup
(async () => {
  try {
    const client = await pool.connect();
    console.log("PostgreSQL connected successfully");
    client.release();
  } catch (err: any) {
    const source = DATABASE_URL
      ? "DATABASE_URL"
      : `${DB_HOST}:${config.port}/${DB_NAME}`;
    // Some connection errors have an empty message, so fall back to the code.
    console.error(
      `Database connection failed (${source}):`,
      err.message || err.code || err
    );
    process.exit(1);
  }
})();

export default pool;