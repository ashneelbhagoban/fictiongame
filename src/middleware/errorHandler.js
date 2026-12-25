
import { AppError, mapPrismaError } from "../errors.js";

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof AppError) {
    return res.status(err.status).json({
      error: err.message,
      ...(err.details === undefined
        ? {}
        : { details: err.details })
    });
  }

  if (err.type === "entity.parse.failed") {
    return res.status(400).json({
      error: "invalid JSON"
    });
  }

  const mapped = mapPrismaError(err);

  if (mapped) {
    return res.status(mapped.status).json({
      error: mapped.message,
      ...(mapped.details === undefined
        ? {}
        : { details: mapped.details })
    });
  }

  console.error(err);

  return res.status(500).json({
    error: "internal server error"
  });
}