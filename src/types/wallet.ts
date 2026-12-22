export interface WalletRow {
  wallet_id: string;
  user_id: string;
  cash_balance: string | number;
  cash_pending: string | number;
  coin_purchased: number;
  coin_earned: number;
  coin_promotional: number;
  coin_pending: number;
  created_at: Date;
  updated_at: Date;
}

export interface WalletTransactionRow {
  transaction_id: string;
  user_id: string;
  type: string;
  title: string;
  subtitle: string;
  amount_cash: string | number | null;
  amount_coins: number | null;
  tone: string;
  status: string;
  reference: string | null;
  created_at: Date;
}

export interface CoinPackageRow {
  package_id: string;
  coins: number;
  price: string | number;
  bonus_percent: number;
  popular: boolean;
  active: boolean;
  sort_order: number;
}

export interface PaymentMethodInfo {
  id: string;
  label: string;
  color_value: number;
}
