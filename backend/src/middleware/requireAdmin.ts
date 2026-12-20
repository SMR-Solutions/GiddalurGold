import { NextFunction, Request, Response } from "express";
import { env } from "../config/env";

export function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const email = req.authUser?.email?.trim().toLowerCase();
  if (!email || email !== env.adminEmail) {
    res.status(403).json({
      success: false,
      error: { message: "Admin access is restricted." }
    });
    return;
  }

  next();
}
