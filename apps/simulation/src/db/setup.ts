import { Client } from "pg";
import { execSync } from "node:child_process";
import path from "node:path";
import { SIM_DB_NAME, SIM_DATABASE_URL } from "../config";

export async function setupDatabase(): Promise<void> {
  console.log(`[DB] Setting up simulation database: ${SIM_DB_NAME}`);

  // Connect to default postgres database to create our sim DB
  const client = new Client({
    host: "localhost",
    port: 5432,
    user: "postgres",
    password: "password",
    database: "postgres",
  });

  await client.connect();

  // Check if database exists
  const result = await client.query(
    `SELECT 1 FROM pg_database WHERE datname = $1`,
    [SIM_DB_NAME],
  );

  if (result.rows.length === 0) {
    console.log(`[DB] Creating database ${SIM_DB_NAME}...`);
    await client.query(`CREATE DATABASE ${SIM_DB_NAME}`);
  } else {
    console.log(`[DB] Database ${SIM_DB_NAME} already exists`);
  }

  await client.end();

  // Run Prisma migrations against the sim DB
  console.log("[DB] Running Prisma migrations...");
  const schemaPath = path.resolve(
    __dirname,
    "../../../../packages/database/prisma/schema.prisma",
  );

  execSync(`npx prisma migrate deploy --schema="${schemaPath}"`, {
    env: { ...process.env, DATABASE_URL: SIM_DATABASE_URL },
    stdio: "pipe",
    cwd: path.resolve(__dirname, "../../../../"),
  });

  console.log("[DB] Migrations complete");
}

export async function teardownDatabase(): Promise<void> {
  console.log(`[DB] Tearing down simulation database: ${SIM_DB_NAME}`);

  const client = new Client({
    host: "localhost",
    port: 5432,
    user: "postgres",
    password: "password",
    database: "postgres",
  });

  await client.connect();

  // Terminate active connections
  await client.query(
    `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`,
    [SIM_DB_NAME],
  );

  await client.query(`DROP DATABASE IF EXISTS ${SIM_DB_NAME}`);
  await client.end();

  console.log("[DB] Database dropped");
}
