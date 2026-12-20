import { Router } from "express";
import adminRouter from "./admin.routes";
import healthRouter from "./health.routes";
import ownerRouter from "./owner.routes";
import ratesRouter from "./rates.routes";
import shopRouter from "./shop.routes";

const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/rates", ratesRouter);
apiRouter.use("/shops", shopRouter);
apiRouter.use("/owner", ownerRouter);
apiRouter.use("/admin", adminRouter);

export default apiRouter;
