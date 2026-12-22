import express from "express";
import { errorHandler } from "../utils/errorHandle";
import { authMiddleware } from "../middleware/authMiddleware";
import WalletController from "../controller/walletController";

const walletRouter = express.Router();

walletRouter.use(authMiddleware);

walletRouter.get("/summary", errorHandler(WalletController.summary));
walletRouter.get("/transactions", errorHandler(WalletController.transactions));
walletRouter.get("/coin-packages", errorHandler(WalletController.coinStore));
walletRouter.post(
  "/coins/purchase",
  errorHandler(WalletController.purchaseCoins)
);
walletRouter.post(
  "/transfer-cash-to-coins",
  errorHandler(WalletController.transferCashToCoins)
);

export default walletRouter;
