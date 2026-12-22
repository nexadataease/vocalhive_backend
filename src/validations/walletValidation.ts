import { z } from "zod";

export const purchaseCoinsSchema = z.object({
  package_id: z
    .string({ message: "Package is required" })
    .trim()
    .min(1, "Package is required"),
  payment_method: z
    .string({ message: "Payment method is required" })
    .trim()
    .min(1, "Payment method is required"),
});

export const transferCashToCoinsSchema = z.object({
  amount: z
    .number({
      required_error: "Amount is required",
      invalid_type_error: "Amount must be a number",
    })
    .positive("Amount must be greater than zero"),
});

export const transactionsQuerySchema = z.object({
  scope: z
    .enum(["recent", "cash", "coin"], {
      message: "Scope must be recent, cash or coin",
    })
    .optional()
    .default("recent"),
});
