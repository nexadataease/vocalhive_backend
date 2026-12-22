import { Request, Response } from "express";
import multer from "multer";
import HttpException from "../utils/httpExceptions";

/** Largest accepted file: 25 MB. */
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

const ALLOWED_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".gif",
  ".webp",
  ".heic",
  ".heif",
  ".mp4",
  ".mov",
  ".webm",
  ".mkv",
  ".mp3",
  ".m4a",
  ".wav",
  ".aac",
  ".ogg",
  ".flac",
  ".pdf",
]);

const ALLOWED_MIME_PREFIXES = ["image/", "audio/", "video/"];

const extensionOf = (filename: string): string => {
  const dot = filename.lastIndexOf(".");
  return dot >= 0 ? filename.slice(dot).toLowerCase() : "";
};

const isAllowedFile = (mimetype: string, originalname: string): boolean => {
  const mime = (mimetype || "").toLowerCase();
  if (ALLOWED_MIME_PREFIXES.some((prefix) => mime.startsWith(prefix))) {
    return true;
  }
  if (mime === "application/pdf") return true;

  // Generic uploads from mobile clients often arrive as octet-stream.
  // Fall back to the file extension in that case.
  if (mime === "" || mime === "application/octet-stream") {
    return ALLOWED_EXTENSIONS.has(extensionOf(originalname));
  }
  return false;
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (isAllowedFile(file.mimetype, file.originalname)) {
      cb(null, true);
      return;
    }
    cb(
      new HttpException(400, "Unsupported file type. Use an image, audio, video or PDF file.")
    );
  },
});

const singleFile = upload.single("file");

/**
 * Reads one multipart file from the `file` field into `req.file.buffer`.
 * Throws an HttpException so the route's errorHandler formats the response.
 */
export const parseSingleFile = (req: Request, res: Response): Promise<void> =>
  new Promise((resolve, reject) => {
    singleFile(req, res, (err: unknown) => {
      if (!err) {
        resolve();
        return;
      }

      if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
          reject(
            new HttpException(
              400,
              `File is too large. The maximum size is ${MAX_UPLOAD_BYTES / (1024 * 1024)} MB.`
            )
          );
          return;
        }
        if (err.code === "LIMIT_UNEXPECTED_FILE") {
          reject(
            new HttpException(
              400,
              'Unexpected file field. Send the file in the "file" field.'
            )
          );
          return;
        }
        reject(new HttpException(400, err.message));
        return;
      }

      if (err instanceof HttpException) {
        reject(err);
        return;
      }

      reject(new HttpException(400, "Could not read the uploaded file."));
    });
  });
