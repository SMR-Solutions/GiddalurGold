import { HttpError } from "../middleware/errorHandler";

export function createHttpError(message: string, statusCode: number): HttpError {
  const err = new Error(message) as HttpError;
  err.statusCode = statusCode;
  return err;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function assertValidUuid(value: string, label = "ID"): string {
  if (!UUID_REGEX.test(value)) {
    throw createHttpError(`Invalid ${label}.`, 400);
  }
  return value;
}

export function isPgErrorWithCode(
  err: unknown,
  code: string
): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: unknown }).code === code
  );
}
