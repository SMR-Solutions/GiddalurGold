import { Request, Response } from "express";
import { checkDatabaseConnection } from "../db/pool";

export async function getHealth(_req: Request, res: Response): Promise<void> {
  const db = await checkDatabaseConnection();
  const isHealthy = !db.configured || db.connected;

  res.status(isHealthy ? 200 : 503).json({
    status: isHealthy ? "ok" : "degraded",
    service: "gid-gold-backend",
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    database: {
      configured: db.configured,
      connected: db.connected
    }
  });
}
