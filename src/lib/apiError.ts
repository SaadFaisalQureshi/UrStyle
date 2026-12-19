import { NextResponse } from "next/server";
import { resolveApiErrorPayload } from "./apiErrorCore";

export {
  ApiDomainError,
  BadRequestError,
  ForbiddenError,
  ConflictError,
  NotFoundError,
  logServerError,
  resolveApiErrorPayload,
  type ApiErrorPayload,
} from "./apiErrorCore";

export function handleApiError(err: unknown, context = "API error"): NextResponse {
  const { status, body } = resolveApiErrorPayload(err, context);
  return NextResponse.json(body, { status });
}
