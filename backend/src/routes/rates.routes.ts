import { Router } from "express";
import { getRatesToday } from "../controllers/rates.controller";

const ratesRouter = Router();

ratesRouter.get("/today", getRatesToday);

export default ratesRouter;
