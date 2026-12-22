import { Request, Response } from "express";
import type { UploadApiOptions, UploadApiResponse } from "cloudinary";
import cloudinary, { isCloudinaryConfigured } from "../config/cloudinary";
import { parseSingleFile } from "../middleware/uploadMiddleware";
import { successResponse } from "../utils/successresponse";
import statusCodes from "../constants/statuscodes";
import HttpException from "../utils/httpExceptions";

/** Cloudinary folders the app may upload to. */
export const UPLOAD_FOLDERS = [
  "avatars",
  "posts",
  "stories",
  "messages",
  "kyc",
  "uploads",
] as const;

type UploadFolder = (typeof UPLOAD_FOLDERS)[number];

const resolveFolder = (raw: unknown): UploadFolder => {
  if (typeof raw !== "string" || raw.trim() === "") return "uploads";
  const folder = raw.trim().toLowerCase() as UploadFolder;
  if (!UPLOAD_FOLDERS.includes(folder)) {
    throw new HttpException(400, "Validation Error", {
      folder: [`Folder must be one of: ${UPLOAD_FOLDERS.join(", ")}.`],
    });
  }
  return folder;
};

const uploadBuffer = (
  buffer: Buffer,
  options: UploadApiOptions
): Promise<UploadApiResponse> =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      options,
      (error, result) => {
        if (error || !result) {
          reject(
            new HttpException(
              502,
              "File upload failed. Try again in a moment."
            )
          );
          return;
        }
        resolve(result);
      }
    );
    stream.end(buffer);
  });

const uploadController = {
  /** POST /uploads — multipart form with one file in the `file` field. */
  upload: async (req: Request, res: Response) => {
    if (!req.user?._id) {
      throw new HttpException(statusCodes.UNVERIFIED, "Unauthorized");
    }
    if (!isCloudinaryConfigured()) {
      throw new HttpException(
        503,
        "File uploads are not configured on the server."
      );
    }

    await parseSingleFile(req, res);

    const file = req.file;
    if (!file) {
      throw new HttpException(
        statusCodes.BAD_REQUEST,
        "No file was uploaded. Send the file in the \"file\" field.",
        { file: ["Choose a file to upload."] }
      );
    }

    const folder = resolveFolder(req.body?.folder);

    const result = await uploadBuffer(file.buffer, {
      folder: `vocalhive/${folder}`,
      resource_type: "auto",
    });

    return successResponse(
      res,
      {
        url: result.secure_url,
        secure_url: result.secure_url,
        public_id: result.public_id,
        resource_type: result.resource_type,
        format: result.format ?? null,
        bytes: result.bytes,
        width: result.width ?? null,
        height: result.height ?? null,
        original_filename: file.originalname,
      },
      "File uploaded successfully",
      statusCodes.CREATED
    );
  },
};

export default uploadController;
