import { Request, Response } from "express";
import AuthService, { SocialProvider } from "../service/authService";
import {
  loginSchema,
  registerUserSchema,
  socialLoginSchema,
  socialProviderSchema,
} from "../validations/authValidation";
import { successResponse } from "../utils/successresponse";
import statusCodes from "../constants/statuscodes";
import HttpException from "../utils/httpExceptions";

const authController = {
  register: async (req: Request, res: Response) => {
    const payload = registerUserSchema.parse(req.body);
    const result = await AuthService.register(payload);

    return successResponse(
      res,
      result,
      "Account created successfully",
      statusCodes.CREATED
    );
  },

  login: async (req: Request, res: Response) => {
    const payload = loginSchema.parse(req.body);
    const result = await AuthService.login(payload);

    return successResponse(
      res,
      result,
      "Login successful",
      statusCodes.SUCCESS
    );
  },

  socialLogin: async (req: Request, res: Response) => {
    const provider = socialProviderSchema.parse(
      req.params.provider
    ) as SocialProvider;
    const { token } = socialLoginSchema.parse(req.body ?? {});
    const result = await AuthService.socialLogin(provider, token);

    return successResponse(
      res,
      result,
      "Login successful",
      statusCodes.SUCCESS
    );
  },

  me: async (req: Request, res: Response) => {
    const userId = req.user?._id;
    if (!userId) {
      throw new HttpException(statusCodes.UNVERIFIED, "Unauthorized");
    }

    const user = await AuthService.getProfile(userId);
    return successResponse(
      res,
      user,
      "User fetched successfully",
      statusCodes.SUCCESS
    );
  },

  logout: async (_req: Request, res: Response) => {
    // Tokens are stateless. The app deletes its local tokens after this call.
    return successResponse(
      res,
      null,
      "Logged out successfully",
      statusCodes.SUCCESS
    );
  },
};

export default authController;
