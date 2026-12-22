export interface User {
  user_id: string;
  full_name: string;
  balance: number;
  email: string;
  phone_number: string;
  user_type: string;
  kyc_level: number;
  bvn?: string;
  nin?: string;
  created_at: Date;

  // Auth columns. See init-scripts/001_schema.sql.
  password_hash?: string | null;
  date_of_birth?: string | Date | null;
  accepted_terms?: boolean;
  avatar_url?: string | null;
  auth_provider?: string;
  provider_id?: string | null;
  updated_at?: Date;
}

/** User object returned to the mobile app. */
export interface PublicUser {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  avatar_url: string | null;
  user_type: string;
  kyc_level: number;
}

export interface UserProfile {
  user_id: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  image?: string;
}

export interface KycStatus {
  tier: number;
  status: "pending" | "approved" | "rejected";
}
