import { Request, Response } from "express";
import { getTodayRates } from "../services/rates.service";

export async function getRatesToday(_req: Request, res: Response): Promise<void> {
  const rates = await getTodayRates();
  res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
  res.status(200).json({
    success: true,
    data: rates
  });
}
