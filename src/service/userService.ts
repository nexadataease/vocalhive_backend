import pool from "../config/db";
import { User, UserProfile, KycStatus } from "../types/user";

export interface CreateUserInput {
  fullName: string;
  email: string;
  phoneNumber: string | null;
  passwordHash: string | null;
  dateOfBirth?: string | null;
  acceptedTerms: boolean;
  avatarUrl?: string | null;
  authProvider?: string;
  providerId?: string | null;
}

export class UserService {
  /** Check if user exists */
  static async findById(userId: string): Promise<User | null> {
    const result = await pool.query<User>(
      `SELECT * FROM users WHERE user_id = $1`,
      [userId]
    );

    return result.rows[0] || null;
  }

  /** Used for phone-based transfers */
  static async findByPhone(phone: string): Promise<User | null> {
    const result = await pool.query<User>(
      `SELECT user_id, full_name, email, phone_number, user_type, kyc_level
       FROM users WHERE phone_number = $1`,
      [phone]
    );

    return result.rows[0] || null;
  }

  /** Used for login with a phone number (includes the password hash). */
  static async findByPhoneWithPassword(phone: string): Promise<User | null> {
    const result = await pool.query<User>(
      `SELECT * FROM users WHERE phone_number = $1`,
      [phone]
    );

    return result.rows[0] || null;
  }

  /** Used for registration checks and login with an email. */
  static async findByEmail(email: string): Promise<User | null> {
    const result = await pool.query<User>(
      `SELECT * FROM users WHERE LOWER(email) = LOWER($1)`,
      [email]
    );

    return result.rows[0] || null;
  }

  /** Used by social login to find a linked provider account. */
  static async findByProvider(
    provider: string,
    providerId: string
  ): Promise<User | null> {
    const result = await pool.query<User>(
      `SELECT * FROM users WHERE auth_provider = $1 AND provider_id = $2`,
      [provider, providerId]
    );

    return result.rows[0] || null;
  }

  /** Create a new user and return the full row. */
  static async createUser(input: CreateUserInput): Promise<User> {
    const result = await pool.query<User>(
      `INSERT INTO users
         (full_name, email, phone_number, password_hash, date_of_birth,
          accepted_terms, avatar_url, auth_provider, provider_id,
          user_type, kyc_level, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'user', 0, NOW(), NOW())
       RETURNING *`,
      [
        input.fullName,
        input.email,
        input.phoneNumber,
        input.passwordHash,
        input.dateOfBirth ?? null,
        input.acceptedTerms,
        input.avatarUrl ?? null,
        input.authProvider ?? "local",
        input.providerId ?? null,
      ]
    );

    return result.rows[0];
  }

  /** Link a Google or Apple account to an existing user with the same email. */
  static async linkSocialProvider(
    userId: string,
    provider: string,
    providerId: string,
    avatarUrl?: string | null
  ): Promise<User> {
    const result = await pool.query<User>(
      `UPDATE users
       SET auth_provider = $1,
           provider_id = $2,
           avatar_url = COALESCE($3, avatar_url),
           updated_at = NOW()
       WHERE user_id = $4
       RETURNING *`,
      [provider, providerId, avatarUrl ?? null, userId]
    );

    return result.rows[0];
  }

  /** KYC check before transactions */
  static async getKycStatus(userId: string): Promise<KycStatus> {
    const result = await pool.query<KycStatus>(
      `SELECT kyc_level FROM users WHERE user_id = $1`,
      [userId]
    );

    return result.rows[0] || { kyc_level: 0 };
  }

  /** Optional: profile data */
  static async getUserProfile(userId: string): Promise<UserProfile | null> {
    const result = await pool.query<UserProfile>(
      `SELECT up.*
       FROM user_profiles up
       WHERE up.user_id = $1`,
      [userId]
    );

    return result.rows[0] || null;
  }
}
