
export class AppError extends Error {
  constructor(status, message, details = undefined) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.details = details;
  }
}

export function badRequest(message, details) {
  return new AppError(400, message, details);
}

export function notFound(message = "not found") {
  return new AppError(404, message);
}

export function conflict(message, details) {
  return new AppError(409, message, details);
}

export function mapPrismaError(error) {
  if (!error || typeof error.code !== "string") {
    return null;
  }

  switch (error.code) {
    case "P2002":
      return new AppError(409, "a record with these values already exists");

    case "P2025":
      return new AppError(404, "not found");

    case "P2003":
      return new AppError(409, "this operation conflicts with related records");

    default:
      return null;
  }
}