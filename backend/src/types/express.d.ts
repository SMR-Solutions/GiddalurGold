import type { ShopRecord, UserRecord } from "../services/shop.service";

export interface AuthenticatedFirebaseUser {
  uid: string;
  email: string;
  name?: string;
}

export interface ShopOwnerContext {
  user: UserRecord;
  shop: ShopRecord;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedFirebaseUser;
      ownerContext?: ShopOwnerContext;
    }
  }
}
