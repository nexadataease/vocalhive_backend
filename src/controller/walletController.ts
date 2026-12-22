import { Request, Response } from "express";
import WalletService from "../service/walletService";
import {
  purchaseCoinsSchema,
  transactionsQuerySchema,
  transferCashToCoinsSchema,
} from "../validations/walletValidation";
import { successResponse } from "../utils/successresponse";
import statusCodes from "../constants/statuscodes";
import HttpException from "../utils/httpExceptions";

const requireUserId = (req: Request): string => {
  const userId = req.user?._id;
  if (!userId) {
    throw new HttpException(statusCodes.UNVERIFIED, "Unauthorized");
  }
  return userId;
};

const walletController = {
  summary: async (req: Request, res: Response) => {
    const summary = await WalletService.getSummary(requireUserId(req));

    return successResponse(
      res,
      summary,
      "Wallet summary fetched successfully",
      statusCodes.SUCCESS
    );
  },

  transactions: async (req: Request, res: Response) => {
    const { scope } = transactionsQuerySchema.parse(req.query);
    const transactions = await WalletService.getTransactions(
      requireUserId(req),
      scope
    );

    return successResponse(
      res,
      { transactions },
      "Transactions fetched successfully",
      statusCodes.SUCCESS
    );
  },

  coinStore: async (req: Request, res: Response) => {
    requireUserId(req);
    const store = await WalletService.getCoinStore();

    return successResponse(
      res,
      store,
      "Coin packages fetched successfully",
      statusCodes.SUCCESS
    );
  },

  purchaseCoins: async (req: Request, res: Response) => {
    const payload = purchaseCoinsSchema.parse(req.body);
    const result = await WalletService.purchaseCoins(
      requireUserId(req),
      payload
    );

    return successResponse(
      res,
      result,
      "Coins purchased successfully",
      statusCodes.CREATED
    );
  },

  transferCashToCoins: async (req: Request, res: Response) => {
    const payload = transferCashToCoinsSchema.parse(req.body);
    const result = await WalletService.transferCashToCoins(
      requireUserId(req),
      payload.amount
    );

    return successResponse(
      res,
      result,
      "Transfer successful",
      statusCodes.SUCCESS
    );
  },
};

export default walletController;
