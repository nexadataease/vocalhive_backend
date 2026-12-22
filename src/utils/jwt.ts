import jwt, {
  JwtPayload,
  SignOptions,
  VerifyErrors,
} from "jsonwebtoken";
import dotenv from "dotenv";

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_REFRESH_SECRET =
  process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET;

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET is not defined in environment variables");
}

const ACCESS_TOKEN_EXPIRES_IN = process.env.ACCESS_TOKEN_EXPIRES_IN || "7d";
const REFRESH_TOKEN_EXPIRES_IN = process.env.REFRESH_TOKEN_EXPIRES_IN || "30d";

export interface AuthTokenPayload {
  sub: string;
  phone?: string;
  user_type?: string;
  kyc_level?: number;
}

/**
 * JWT Sign (same style as jwtVerify)
 * - "access" uses JWT_SECRET
 * - "refresh" uses JWT_REFRESH_SECRET (falls back to JWT_SECRET)
 */
export const jwtSign = (
  payload: AuthTokenPayload,
  type: "access" | "refresh" = "access"
): string => {
  const secret = type === "access" ? JWT_SECRET! : JWT_REFRESH_SECRET!;
  const expiresIn =
    type === "access" ? ACCESS_TOKEN_EXPIRES_IN : REFRESH_TOKEN_EXPIRES_IN;

  const options: SignOptions = {
    expiresIn: expiresIn as SignOptions["expiresIn"],
  };

  return jwt.sign(payload, secret, options);
};

/**
 * JWT Verify (callback-based, same style as User API)
 */
export const jwtVerify = (
  token: string,
  callback: (err: VerifyErrors | null, decoded?: JwtPayload | string) => void
): void => {
  jwt.verify(token, JWT_SECRET!, callback);
};
