import { Request, Response } from "express";
import { getTodayRates } from "../services/rates.service";

export async function getRatesToday(_req: Request, res: Response): Promise<void> {
  const rates = await getTodayRates();
  res.setHeader("Cache-Control", "public, max-age=15, stale-while-revalidate=30");
  res.status(200).json({
    success: true,
    data: rates
  });
}
