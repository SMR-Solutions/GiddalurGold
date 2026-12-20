import { Router } from "express";
import {
  getOverview,
  patchShopStatus,
  putRates
} from "../controllers/admin.controller";
import { requireAdmin } from "../middleware/requireAdmin";
import { requireAuth } from "../middleware/auth";

const adminRouter = Router();

adminRouter.use(requireAuth, requireAdmin);

adminRouter.get("/overview", getOverview);
adminRouter.put("/rates", putRates);
adminRouter.patch("/shops/:shopId/status", patchShopStatus);

export default adminRouter;
