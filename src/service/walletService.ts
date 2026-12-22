import pool from "../config/db";
import statusCodes from "../constants/statuscodes";
import { generateUniqueReference } from "../utils/helper";
import HttpException from "../utils/httpExceptions";
import {
  CoinPackageRow,
  PaymentMethodInfo,
  WalletRow,
  WalletTransactionRow,
} from "../types/wallet";

const PAYMENT_METHODS: PaymentMethodInfo[] = [
  { id: "visa", label: "Visa", color_value: 0xff1558e8 },
  { id: "mastercard", label: "Mastercard", color_value: 0xffeb1c24 },
  { id: "verve", label: "Verve", color_value: 0xff10b981 },
  { id: "bank", label: "Bank Transfer", color_value: 0xff0b1f4b },
  { id: "usd", label: "+737 USD", color_value: 0xff6c4cf1 },
  { id: "mobile", label: "Mobile Money", color_value: 0xffff8a1c },
  { id: "apple", label: "Apple Pay", color_value: 0xff0b1f4b },
  { id: "google", label: "Google Pay", color_value: 0xff1558e8 },
];

const COIN_RATE = (): number => Number(process.env.COIN_RATE) || 0.95;
const NGN_PER_USD = (): number => Number(process.env.NGN_PER_USD) || 1482;

const round2 = (value: number): number => Math.round(value * 100) / 100;

const formatDate = (date: Date): string => {
  const text = date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return text.replace(",", " ·");
};

const toPublicSummary = (wallet: WalletRow) => {
  const cash = Number(wallet.cash_balance);
  const cashPending = Number(wallet.cash_pending);
  const purchased = Number(wallet.coin_purchased);
  const earned = Number(wallet.coin_earned);
  const promotional = Number(wallet.coin_promotional);
  const pending = Number(wallet.coin_pending);
  const total = purchased + earned + promotional + pending;
  const available = purchased + earned + promotional;
  const rate = COIN_RATE();

  return {
    cash_balance: round2(cash),
    cash_pending: round2(cashPending),
    cash_withdrawable: round2(cash),
    usd_equivalent: round2(cash / NGN_PER_USD()),
    currency_count: 4,
    coin_total: total,
    coin_available: available,
    coin_pending: pending,
    coin_purchased: purchased,
    coin_earned: earned,
    coin_promotional: promotional,
    coin_ngn_equivalent: round2(total * rate),
    coin_rate: rate,
  };
};

const toPublicTransaction = (row: WalletTransactionRow) => ({
  id: row.transaction_id,
  type: row.type,
  title: row.title,
  subtitle: row.subtitle,
  amount_cash:
    row.amount_cash === null || row.amount_cash === undefined
      ? null
      : round2(Number(row.amount_cash)),
  amount_coins:
    row.amount_coins === null || row.amount_coins === undefined
      ? null
      : Number(row.amount_coins),
  tone: row.tone,
  status: row.status,
  created_at: row.created_at,
});

export default class WalletService {
  /** Return the user wallet, or create an empty one on first use. */
  static async getOrCreateWallet(userId: string): Promise<WalletRow> {
    const existing = await pool.query<WalletRow>(
      `SELECT * FROM wallets WHERE user_id = $1`,
      [userId]
    );
    if (existing.rows[0]) return existing.rows[0];

    const created = await pool.query<WalletRow>(
      `INSERT INTO wallets (user_id)
       VALUES ($1)
       ON CONFLICT (user_id) DO UPDATE SET updated_at = wallets.updated_at
       RETURNING *`,
      [userId]
    );
    return created.rows[0];
  }

  /** GET /wallet/summary */
  static async getSummary(userId: string) {
    const wallet = await this.getOrCreateWallet(userId);
    return toPublicSummary(wallet);
  }

  /** GET /wallet/transactions?scope=recent|cash|coin */
  static async getTransactions(userId: string, scope: string) {
    let filter = "";
    if (scope === "cash") {
      filter = "AND type IN ('cash_added', 'withdrawal')";
    } else if (scope === "coin") {
      filter =
        "AND type IN ('coin_purchase', 'coins_earned', 'coins_sent', 'cash_to_coins')";
    }

    const result = await pool.query<WalletTransactionRow>(
      `SELECT *
       FROM wallet_transactions
       WHERE user_id = $1 ${filter}
       ORDER BY created_at DESC
       LIMIT 25`,
      [userId]
    );

    return result.rows.map(toPublicTransaction);
  }

  /** GET /wallet/coin-packages */
  static async getCoinStore() {
    const result = await pool.query<CoinPackageRow>(
      `SELECT *
       FROM coin_packages
       WHERE active = TRUE
       ORDER BY sort_order ASC, coins ASC`
    );

    const packages = result.rows.map((row) => ({
      package_id: row.package_id,
      coins: Number(row.coins),
      price: round2(Number(row.price)),
      bonus_percent: Number(row.bonus_percent),
      popular: row.popular,
    }));

    const bonusPercent =
      packages.length > 0
        ? Math.max(...packages.map((item) => item.bonus_percent))
        : 0;

    return {
      packages,
      payment_methods: PAYMENT_METHODS,
      bonus_percent: bonusPercent,
      coin_rate: COIN_RATE(),
    };
  }

  /** POST /wallet/coins/purchase */
  static async purchaseCoins(
    userId: string,
    input: { package_id: string; payment_method: string }
  ) {
    const method = PAYMENT_METHODS.find(
      (item) => item.id === input.payment_method.toLowerCase()
    );
    if (!method) {
      throw new HttpException(
        statusCodes.BAD_REQUEST,
        "Unknown payment method",
        { payment_method: ["Choose a valid payment method."] }
      );
    }

    const packageResult = await pool.query<CoinPackageRow>(
      `SELECT *
       FROM coin_packages
       WHERE package_id = $1 AND active = TRUE`,
      [input.package_id]
    );
    const pkg = packageResult.rows[0];
    if (!pkg) {
      throw new HttpException(
        statusCodes.NOT_FOUND,
        "Coin package not found"
      );
    }

    const coins = Number(pkg.coins);
    const bonus = Math.floor((coins * Number(pkg.bonus_percent)) / 100);
    const totalCoins = coins + bonus;

    await this.getOrCreateWallet(userId);

    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const updated = await client.query<WalletRow>(
        `UPDATE wallets
         SET coin_purchased = coin_purchased + $1,
             updated_at = NOW()
         WHERE user_id = $2
         RETURNING *`,
        [totalCoins, userId]
      );

      const transaction = await client.query<WalletTransactionRow>(
        `INSERT INTO wallet_transactions
           (user_id, type, title, subtitle, amount_cash, amount_coins,
            tone, status, reference)
         VALUES ($1, 'coin_purchase', 'Coin Purchase', $2, $3, $4,
                 'coin', 'Completed', $5)
         RETURNING *`,
        [
          userId,
          `${method.label} · ${formatDate(new Date())}`,
          -round2(Number(pkg.price)),
          totalCoins,
          generateUniqueReference("VH-COIN"),
        ]
      );

      await client.query("COMMIT");

      return {
        summary: toPublicSummary(updated.rows[0]),
        transaction: toPublicTransaction(transaction.rows[0]),
        coins_added: totalCoins,
        bonus_coins: bonus,
      };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  /** POST /wallet/transfer-cash-to-coins */
  static async transferCashToCoins(userId: string, amount: number) {
    const wallet = await this.getOrCreateWallet(userId);
    const cash = Number(wallet.cash_balance);
    const rate = COIN_RATE();
    const roundedAmount = round2(amount);

    if (roundedAmount > cash) {
      throw new HttpException(
        statusCodes.BAD_REQUEST,
        "Amount is more than your available cash balance",
        { amount: ["Amount is more than your available cash balance."] }
      );
    }

    const coins = Math.floor(roundedAmount / rate);
    if (coins <= 0) {
      throw new HttpException(statusCodes.BAD_REQUEST, "Amount is too small", {
        amount: ["Enter a larger amount."],
      });
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const updated = await client.query<WalletRow>(
        `UPDATE wallets
         SET cash_balance = cash_balance - $1,
             coin_purchased = coin_purchased + $2,
             updated_at = NOW()
         WHERE user_id = $3
         RETURNING *`,
        [roundedAmount, coins, userId]
      );

      const transaction = await client.query<WalletTransactionRow>(
        `INSERT INTO wallet_transactions
           (user_id, type, title, subtitle, amount_cash, amount_coins,
            tone, status, reference)
         VALUES ($1, 'cash_to_coins', 'Transfer to Coins', $2, $3, $4,
                 'coin', 'Completed', $5)
         RETURNING *`,
        [
          userId,
          `Cash Wallet · ${formatDate(new Date())}`,
          -roundedAmount,
          coins,
          generateUniqueReference("VH-XFER"),
        ]
      );

      await client.query("COMMIT");

      return {
        summary: toPublicSummary(updated.rows[0]),
        transaction: toPublicTransaction(transaction.rows[0]),
        coins_received: coins,
        rate,
        amount: roundedAmount,
      };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
}
