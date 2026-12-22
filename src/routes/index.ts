import express from "express";
import authRoutes from "./userRoutes";
import walletRoutes from "./walletRoutes";
import uploadRoutes from "./uploadRoutes";

const indexRouter = express.Router();

indexRouter.use("/auth", authRoutes);
indexRouter.use("/wallet", walletRoutes);
indexRouter.use("/uploads", uploadRoutes);

export default indexRouter;
