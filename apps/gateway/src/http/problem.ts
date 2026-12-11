import type { Context } from "hono";
import type { GatewayVariables } from "../types";
import { PROBLEM_CONTENT_TYPE, ProblemTypes, type ProblemDetails } from "@website/contracts";

type ProblemKey = keyof typeof ProblemTypes;

const TITLES: Record<ProblemKey, string> = {
  validation: "Request validation failed",
  unauthorized: "Missing or invalid API key",
  forbidden: "API key lacks the required scope",
  originNotAllowed: "Browser requests from other websites are not allowed",
  notFound: "Resource not found",
  rateLimited: "Rate limit exceeded",
  idempotencyKeyRequired: "Idempotency-Key header required",
  unprocessable: "The e-mail server refused the message",
  badGateway: "The e-mail server failed",
  unavailable: "E-mail is not configured",
  gatewayTimeout: "The e-mail server did not answer in time",
  internal: "Internal server error",
};

const STATUS: Record<ProblemKey, 400 | 401 | 403 | 404 | 422 | 429 | 500 | 502 | 503 | 504> = {
  validation: 400,
  unauthorized: 401,
  forbidden: 403,
  originNotAllowed: 403,
  notFound: 404,
  rateLimited: 429,
  idempotencyKeyRequired: 400,
  unprocessable: 422,
  badGateway: 502,
  unavailable: 503,
  gatewayTimeout: 504,
  internal: 500,
};

/** The body only: OpenAPI route handlers answer through `c.json` so their responses stay typed. */
export function problemBody(
  c: Context<{ Variables: GatewayVariables }>,
  key: ProblemKey,
  extra: Partial<Pick<ProblemDetails, "detail" | "errors">> = {},
): ProblemDetails {
  return {
    type: ProblemTypes[key],
    title: TITLES[key],
    status: STATUS[key],
    instance: c.req.path,
    requestId: c.get("requestId"),
    ...extra,
  };
}

export function problem(
  c: Context<{ Variables: GatewayVariables }>,
  key: ProblemKey,
  extra: Partial<Pick<ProblemDetails, "detail" | "errors">> = {},
): Response {
  return c.body(JSON.stringify(problemBody(c, key, extra)), STATUS[key], {
    "Content-Type": PROBLEM_CONTENT_TYPE,
  });
}
