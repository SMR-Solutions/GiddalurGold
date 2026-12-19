import { Router } from "express";
import {
  getMyShop,
  getPublicShop,
  getPublicShopItem,
  getPublicShops,
  registerShop
} from "../controllers/shop.controller";
import { requireAuth } from "../middleware/auth";

const shopRouter = Router();

shopRouter.get("/public", getPublicShops);
shopRouter.get("/public/:slug", getPublicShop);
shopRouter.get("/public/:slug/items/:itemId", getPublicShopItem);
shopRouter.post("/register", requireAuth, registerShop);
shopRouter.get("/me", requireAuth, getMyShop);

export default shopRouter;
