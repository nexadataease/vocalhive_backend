import { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import HttpException from "../utils/httpExceptions";
import Logger from "../middleware/log";

/**
 * Format Zod validation errors as a field map:
 * `{ email: ["Invalid email"] }`, which the mobile app shows under inputs.
 */
const formatZodErrors = (error: ZodError): Record<string, string[]> => {
  const errors: Record<string, string[]> = {};

  for (const issue of error.errors) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "form";
    if (!errors[key]) errors[key] = [];
    errors[key].push(issue.message);
  }

  return errors;
};

/** Turn an HttpException `details` object into a field map when possible. */
const toFieldErrors = (details: unknown): Record<string, string[]> | null => {
  if (!details || typeof details !== "object" || Array.isArray(details)) {
    return null;
  }

  const entries = Object.entries(details as Record<string, unknown>);
  if (entries.length === 0) return null;

  const result: Record<string, string[]> = {};
  for (const [key, value] of entries) {
    if (Array.isArray(value)) {
      result[key] = value.map((item) => String(item));
    } else if (typeof value === "string") {
      result[key] = [value];
    } else {
      return null;
    }
  }

  return result;
};

/**
 * Async error handler wrapper
 */
const errorHandler =
  (
    method: (req: Request, res: Response, next: NextFunction) => Promise<any>
  ) =>
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await method(req, res, next);
    } catch (error: unknown) {
      Logger.logger.error("Error caught in errorHandler:", error);

      let status = 500;
      let message = "Internal Server Error";
      let details: any = null;
      let errors: Record<string, string[]> | null = null;

      if (error instanceof HttpException) {
        status = error.status;
        message = error.message;
        details = error.details;
        errors = toFieldErrors(error.details);
      } else if (error instanceof ZodError) {
        status = 400;
        message = "Validation Error";
        errors = formatZodErrors(error);
        details = error.errors;
      } else if (error instanceof Error) {
        switch (error.message) {
          case "Authorization denied":
            status = 401;
            message = "Authorization denied";
            break;
          case "Not Authorized":
            status = 403;
            message = "Not Authorized";
            break;
          case "Not Found":
            status = 404;
            message = "Resource Not Found";
            break;
          case "Bad Request":
            status = 400;
            message = "Bad Request";
            break;
          default:
            message = error.message || "Internal Server Error";
            details = error;
            break;
        }
      } else {
        details = error;
      }

      res.status(status).json({
        status,
        success: false,
        message,
        errors,
        details,
      });

      Logger.logger.error(
        `Error Response Sent: ${JSON.stringify({
          status,
          message,
          errors,
        })}`
      );
    }
  };

export { errorHandler };
