import net from "node:net";
import { Pool, QueryResult, QueryResultRow } from "pg";
import { env } from "../config/env";

// Prevent Node's 250ms default Happy Eyeballs timeout from triggering AggregateError
// against multi-IP Neon endpoints over higher-latency networks.
if (typeof net.setDefaultAutoSelectFamilyAttemptTimeout === "function") {
  net.setDefaultAutoSelectFamilyAttemptTimeout(3000);
}

let pool: Pool | null = null;

const TRANSIENT_CODES = new Set([
  "ECONNRESET",
  "ETIMEDOUT",
  "EPIPE",
  "ENOTFOUND",
  "ECONNREFUSED"
]);

function isTransientConnectionError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;

  const code = "code" in err ? String((err as { code?: unknown }).code) : "";
  if (TRANSIENT_CODES.has(code)) {
    return true;
  }

  if (err instanceof AggregateError && Array.isArray(err.errors)) {
    if (err.errors.some((inner) => isTransientConnectionError(inner))) {
      return true;
    }
  }

  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    return (
      msg.includes("connection terminated") ||
      msg.includes("timeout exceeded when trying to connect") ||
      msg.includes("econnreset") ||
      msg.includes("etimedout") ||
      msg.includes("epipe")
    );
  }

  return false;
}

const delay = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Returns the shared PostgreSQL connection pool, initializing it lazily
 * so the server can boot and report health status before DB configuration.
 */
export function getPool(): Pool {
  if (!env.databaseUrl) {
    throw new Error("DATABASE_URL environment variable is not configured.");
  }

  if (!pool) {
    const hasExplicitSslMode = env.databaseUrl.includes("sslmode=");
    pool = new Pool({
      connectionString: env.databaseUrl,
      ssl:
        !hasExplicitSslMode && env.nodeEnv === "production"
          ? { rejectUnauthorized: false }
          : undefined,
      max: 5,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 25_000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10_000
    });

    pool.on("error", (err) => {
      console.warn("PostgreSQL pool idle client error:", err.message);
    });
  }

  return pool;
}

/**
 * Executes a parameterized SQL query using the shared connection pool.
 * Retries up to 2 times on transient connection errors for read-only SELECT queries.
 */
export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<QueryResult<T>> {
  const activePool = getPool();
  const isReadOnlySelect = /^\s*SELECT\b/i.test(text);
  const maxAttempts = isReadOnlySelect ? 3 : 1;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await activePool.query<T>(text, params);
    } catch (err) {
      if (attempt < maxAttempts && isTransientConnectionError(err)) {
        const reason =
          err instanceof Error && err.message
            ? err.message
            : (err as { code?: string }).code ?? "transient network error";
        console.warn(
          `Retrying SELECT (attempt ${attempt + 1}/${maxAttempts}) after DB error: ${reason}`
        );
        await delay(350 * attempt);
        continue;
      }
      throw err;
    }
  }

  throw new Error("Query failed unexpectedly.");
}

export async function checkDatabaseConnection(): Promise<{
  configured: boolean;
  connected: boolean;
  error?: string;
}> {
  if (!env.databaseUrl) {
    return { configured: false, connected: false };
  }

  try {
    await query("SELECT 1 AS ok");
    return { configured: true, connected: true };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      error: err instanceof Error ? err.message : "Unknown database error"
    };
  }
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
