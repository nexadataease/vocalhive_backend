import express from "express";
import { errorHandler } from "../utils/errorHandle";
import { authMiddleware } from "../middleware/authMiddleware";
import UploadController from "../controller/uploadController";

const uploadRouter = express.Router();

// All uploads need a signed-in user. The body is multipart/form-data:
// `file` (required) and `folder` (optional).
uploadRouter.post("/", authMiddleware, errorHandler(UploadController.upload));

export default uploadRouter;
