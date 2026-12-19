import { ZodError } from "zod";

export class ApiDomainError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "ApiDomainError";
    this.statusCode = statusCode;
  }
}

export class NotFoundError extends ApiDomainError {
  constructor(message = "Resource not found") {
    super(message, 404);
    this.name = "NotFoundError";
  }
}

export class ForbiddenError extends ApiDomainError {
  constructor(message = "Access denied") {
    super(message, 403);
    this.name = "ForbiddenError";
  }
}

export class BadRequestError extends ApiDomainError {
  constructor(message = "Invalid request") {
    super(message, 400);
    this.name = "BadRequestError";
  }
}

export class ConflictError extends ApiDomainError {
  constructor(message = "Conflicting request") {
    super(message, 409);
  }
}

export function logServerError(operation: string, error: unknown) {
  console.error(operation, {
    kind: error instanceof Error ? "Error" : "Unknown thrown value",
    ...(
      error && typeof error === "object" && "code" in error &&
      typeof error.code === "string" && /^P\d{4}$/.test(error.code)
        ? { code: error.code }
        : {}
    ),
  });
}

export interface ApiErrorPayload {
  status: number;
  body: {
    error: string;
    details?: Array<{ path: string; message: string }>;
  };
}

export function resolveApiErrorPayload(
  err: unknown,
  context = "API error"
): ApiErrorPayload {
  if (err instanceof ZodError) {
    return {
      status: 400,
      body: {
        error: "Validation failed",
        details: err.errors.map((issue) => ({
          path: issue.path.join("."),
          message: issue.code === "invalid_type" ? "Missing or invalid field type" : "Invalid field value",
        })),
      },
    };
  }

  if (err instanceof ApiDomainError) {
    return {
      status: err.statusCode,
      body: { error: err.message },
    };
  }

  if (err instanceof SyntaxError) {
    return { status: 400, body: { error: "Invalid request body" } };
  }

  logServerError(context, err);
  return {
    status: 500,
    body: { error: "Internal server error" },
  };
}
