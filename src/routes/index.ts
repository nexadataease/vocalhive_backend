import express from "express";
import authRoutes from "./userRoutes";
import walletRoutes from "./walletRoutes";

const indexRouter = express.Router();

indexRouter.use("/auth", authRoutes);
indexRouter.use("/wallet", walletRoutes);

export default indexRouter;
