import { NextFunction, Request, Response } from "express";
import { verifyFirebaseIdToken } from "../config/firebase";

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({
      success: false,
      error: { message: "Missing or invalid Authorization header." }
    });
    return;
  }

  const idToken = authHeader.slice("Bearer ".length).trim();
  if (!idToken) {
    res.status(401).json({
      success: false,
      error: { message: "Firebase ID token is required." }
    });
    return;
  }

  try {
    const decoded = await verifyFirebaseIdToken(idToken, true);
    if (!decoded.email || decoded.email_verified !== true) {
      res.status(401).json({
        success: false,
        error: { message: "A verified Google account email is required." }
      });
      return;
    }

    req.authUser = {
      uid: decoded.uid,
      email: decoded.email,
      name: decoded.name
    };
    next();
  } catch (err) {
    console.warn(
      "Firebase token verification failed:",
      err instanceof Error ? err.message : err
    );
    res.status(401).json({
      success: false,
      error: { message: "Invalid or expired authentication token." }
    });
  }
}
