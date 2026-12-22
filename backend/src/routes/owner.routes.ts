import express, { Router } from "express";
import {
  deleteOwnerCategory,
  getOwnerCategories,
  patchOwnerCategory,
  postOwnerCategory
} from "../controllers/category.controller";
import {
  deleteOwnerItem,
  getOwnerItems,
  patchOwnerItem,
  postOwnerItem
} from "../controllers/item.controller";
import {
  getOwnerImageKitAuth,
  postOwnerMediaCleanup,
  postOwnerMediaUpload
} from "../controllers/media.controller";
import {
  patchOwnerProfile,
  patchOwnerShopPhoto
} from "../controllers/shop.controller";
import { requireAuth } from "../middleware/auth";
import { requireShopOwner } from "../middleware/requireShopOwner";

const ownerRouter = Router();

ownerRouter.use(requireAuth, requireShopOwner, (_req, res, next) => {
  res.setHeader("Cache-Control", "private, no-store");
  next();
});

ownerRouter.get("/imagekit-auth", getOwnerImageKitAuth);
ownerRouter.post(
  "/media/upload",
  express.raw({
    type: ["image/jpeg", "image/png", "image/webp"],
    limit: "6mb"
  }),
  postOwnerMediaUpload
);
ownerRouter.post("/media/cleanup", postOwnerMediaCleanup);
ownerRouter.patch("/profile", patchOwnerProfile);
ownerRouter.patch("/shop-photo", patchOwnerShopPhoto);

ownerRouter.get("/categories", getOwnerCategories);
ownerRouter.post("/categories", postOwnerCategory);
ownerRouter.patch("/categories/:categoryId", patchOwnerCategory);
ownerRouter.delete("/categories/:categoryId", deleteOwnerCategory);

ownerRouter.get("/items", getOwnerItems);
ownerRouter.post("/items", postOwnerItem);
ownerRouter.patch("/items/:itemId", patchOwnerItem);
ownerRouter.delete("/items/:itemId", deleteOwnerItem);

export default ownerRouter;
