import axios from "axios";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import HttpException from "../utils/httpExceptions";
import statusCodes from "../constants/statuscodes";
import { jwtSign } from "../utils/jwt";
import { PublicUser, User } from "../types/user";
import { UserService } from "./userService";

export type SocialProvider = "google" | "apple";

export interface RegisterInput {
  full_name: string;
  email: string;
  phone: string;
  date_of_birth: string;
  password: string;
  accepted_terms: boolean;
}

export interface LoginInput {
  identifier: string;
  password: string;
}

export interface AuthResult {
  access_token: string;
  refresh_token: string;
  user: PublicUser;
}

interface SocialProfile {
  providerId: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
}

const BCRYPT_ROUNDS = 10;

const normalizeEmail = (email: string): string => email.trim().toLowerCase();
const normalizePhone = (phone: string): string =>
  phone.trim().replace(/[\s-]/g, "");

const toPublicUser = (user: User): PublicUser => ({
  id: user.user_id,
  full_name: user.full_name,
  email: user.email,
  phone: user.phone_number ?? null,
  avatar_url: user.avatar_url ?? null,
  user_type: user.user_type,
  kyc_level: user.kyc_level,
});

const issueTokens = (user: User): AuthResult => {
  const payload = {
    sub: user.user_id,
    phone: user.phone_number,
    user_type: user.user_type,
    kyc_level: user.kyc_level,
  };

  return {
    access_token: jwtSign(payload, "access"),
    refresh_token: jwtSign(payload, "refresh"),
    user: toPublicUser(user),
  };
};

const verifyGoogleToken = async (token: string): Promise<SocialProfile> => {
  try {
    const { data } = await axios.get(
      "https://oauth2.googleapis.com/tokeninfo",
      { params: { id_token: token }, timeout: 8000 }
    );

    const expectedAudience = process.env.GOOGLE_CLIENT_ID;
    if (expectedAudience && data.aud !== expectedAudience) {
      throw new HttpException(
        statusCodes.UNVERIFIED,
        "Google token is not for this app"
      );
    }
    if (!data.email) {
      throw new HttpException(
        statusCodes.UNVERIFIED,
        "Google account has no email"
      );
    }

    return {
      providerId: String(data.sub),
      email: normalizeEmail(String(data.email)),
      fullName: String(data.name || data.email.split("@")[0]),
      avatarUrl: data.picture ? String(data.picture) : null,
    };
  } catch (error) {
    if (error instanceof HttpException) throw error;
    throw new HttpException(statusCodes.UNVERIFIED, "Invalid Google token");
  }
};

const verifyAppleToken = async (token: string): Promise<SocialProfile> => {
  try {
    const decoded = jwt.decode(token, { complete: true });
    if (!decoded || typeof decoded === "string") {
      throw new HttpException(statusCodes.UNVERIFIED, "Invalid Apple token");
    }

    const kid = (decoded.header as { kid?: string }).kid;
    const { data } = await axios.get("https://appleid.apple.com/auth/keys", {
      timeout: 8000,
    });
    const jwk = (data.keys as Array<{ kid?: string }>).find(
      (key) => key.kid === kid
    );
    if (!jwk) {
      throw new HttpException(statusCodes.UNVERIFIED, "Invalid Apple token");
    }

    const publicKey = crypto.createPublicKey({ key: jwk, format: "jwk" });
    const options: jwt.VerifyOptions = {
      algorithms: ["RS256"],
      issuer: "https://appleid.apple.com",
    };
    if (process.env.APPLE_CLIENT_ID) {
      options.audience = process.env.APPLE_CLIENT_ID;
    }

    // jsonwebtoken accepts a KeyObject at runtime; the type only lists strings.
    const payload = jwt.verify(
      token,
      publicKey as unknown as string,
      options
    ) as jwt.JwtPayload;
    if (!payload.sub) {
      throw new HttpException(statusCodes.UNVERIFIED, "Invalid Apple token");
    }

    const email = payload.email
      ? normalizeEmail(String(payload.email))
      : `${payload.sub}@privaterelay.appleid.com`;

    return {
      providerId: String(payload.sub),
      email,
      fullName: String(payload.name || email.split("@")[0]),
      avatarUrl: null,
    };
  } catch (error) {
    if (error instanceof HttpException) throw error;
    throw new HttpException(statusCodes.UNVERIFIED, "Invalid Apple token");
  }
};

export default class AuthService {
  /** Create a local account with an email and phone number. */
  static async register(input: RegisterInput): Promise<AuthResult> {
    const email = normalizeEmail(input.email);
    const phone = normalizePhone(input.phone);

    const existingEmail = await UserService.findByEmail(email);
    if (existingEmail) {
      throw new HttpException(
        statusCodes.CONFLICT,
        "An account with this email already exists",
        { email: ["The email has already been taken."] }
      );
    }

    const existingPhone = await UserService.findByPhoneWithPassword(phone);
    if (existingPhone) {
      throw new HttpException(
        statusCodes.CONFLICT,
        "An account with this phone number already exists",
        { phone: ["The phone number has already been taken."] }
      );
    }

    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);

    const user = await UserService.createUser({
      fullName: input.full_name.trim(),
      email,
      phoneNumber: phone,
      passwordHash,
      dateOfBirth: input.date_of_birth,
      acceptedTerms: input.accepted_terms,
      authProvider: "local",
    });

    return issueTokens(user);
  }

  /** Sign in with an email address or a phone number and a password. */
  static async login(input: LoginInput): Promise<AuthResult> {
    const identifier = input.identifier.trim();
    const isEmail = identifier.includes("@");

    const user = isEmail
      ? await UserService.findByEmail(normalizeEmail(identifier))
      : await UserService.findByPhoneWithPassword(normalizePhone(identifier));

    const invalid = new HttpException(
      statusCodes.UNVERIFIED,
      "The email/phone or password is not correct"
    );

    if (!user || !user.password_hash) throw invalid;

    const passwordMatches = await bcrypt.compare(
      input.password,
      user.password_hash
    );
    if (!passwordMatches) throw invalid;

    return issueTokens(user);
  }

  /**
   * Sign in with a Google or Apple token and create the account on first use.
   * When SOCIAL_DEV_BYPASS=true, a missing token uses a demo account per
   * provider so the mobile app can be tested before the SDKs are connected.
   */
  static async socialLogin(
    provider: SocialProvider,
    token?: string
  ): Promise<AuthResult> {
    let profile: SocialProfile;

    if (token) {
      profile =
        provider === "google"
          ? await verifyGoogleToken(token)
          : await verifyAppleToken(token);
    } else if (process.env.SOCIAL_DEV_BYPASS === "true") {
      profile = {
        providerId: `dev-${provider}`,
        email: `${provider}.user@vocalhive.test`,
        fullName: provider === "google" ? "Google User" : "Apple User",
        avatarUrl: null,
      };
    } else {
      throw new HttpException(
        statusCodes.BAD_REQUEST,
        "A Google or Apple token is required"
      );
    }

    let user =
      (await UserService.findByProvider(provider, profile.providerId)) ??
      (await UserService.findByEmail(profile.email));

    if (!user) {
      user = await UserService.createUser({
        fullName: profile.fullName,
        email: profile.email,
        phoneNumber: null,
        passwordHash: null,
        acceptedTerms: true,
        avatarUrl: profile.avatarUrl,
        authProvider: provider,
        providerId: profile.providerId,
      });
    } else if (user.auth_provider === "local" || !user.provider_id) {
      user = await UserService.linkSocialProvider(
        user.user_id,
        provider,
        profile.providerId,
        profile.avatarUrl
      );
    }

    return issueTokens(user);
  }

  /** Profile of the signed-in user for GET /auth/me. */
  static async getProfile(userId: string): Promise<PublicUser> {
    const user = await UserService.findById(userId);
    if (!user) {
      throw new HttpException(statusCodes.NOT_FOUND, "User not found");
    }
    return toPublicUser(user);
  }
}
