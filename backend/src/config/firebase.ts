import { App, cert, getApp, getApps, initializeApp } from "firebase-admin/app";
import { DecodedIdToken, getAuth } from "firebase-admin/auth";
import { env } from "./env";

function getFirebaseAdminApp(): App {
  if (getApps().length > 0) {
    return getApp();
  }

  if (
    !env.firebaseProjectId ||
    !env.firebaseClientEmail ||
    !env.firebasePrivateKey
  ) {
    throw new Error("Firebase Admin SDK credentials are not configured.");
  }

  return initializeApp({
    credential: cert({
      projectId: env.firebaseProjectId,
      clientEmail: env.firebaseClientEmail,
      privateKey: env.firebasePrivateKey
    })
  });
}

// Cache recent revocation checks per UID for 60s so rapid consecutive
// requests verify locally in <2ms without repeated remote Firebase HTTP calls.
const REVOCATION_CACHE_TTL_MS = 60_000;
const recentRevocationChecks = new Map<string, number>();

export async function verifyFirebaseIdToken(
  idToken: string,
  checkRevoked = true
): Promise<DecodedIdToken> {
  const app = getFirebaseAdminApp();
  const auth = getAuth(app);

  if (!checkRevoked) {
    return auth.verifyIdToken(idToken, false);
  }

  const decoded = await auth.verifyIdToken(idToken, false);
  const lastChecked = recentRevocationChecks.get(decoded.uid) ?? 0;
  if (Date.now() - lastChecked < REVOCATION_CACHE_TTL_MS) {
    return decoded;
  }

  const verifiedWithRevocation = await auth.verifyIdToken(idToken, true);
  recentRevocationChecks.set(verifiedWithRevocation.uid, Date.now());
  return verifiedWithRevocation;
}
