import express from "express";
import { errorHandler } from "../utils/errorHandle";
import { authMiddleware } from "../middleware/authMiddleware";
import UserController from "../controller/userController";

const userRouter = express.Router();

userRouter.post("/register", errorHandler(UserController.register));
userRouter.post("/login", errorHandler(UserController.login));
userRouter.post("/social/:provider", errorHandler(UserController.socialLogin));
userRouter.get("/me", authMiddleware, errorHandler(UserController.me));
userRouter.post("/logout", authMiddleware, errorHandler(UserController.logout));

export default userRouter;
