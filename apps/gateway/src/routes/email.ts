import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import {
  PROBLEM_CONTENT_TYPE,
  ProblemDetailsSchema,
  SendEmailRequestSchema,
  SendEmailResponseSchema,
} from "@website/contracts";
import { problemBody } from "../http/problem";
import type { GatewayDeps, GatewayVariables } from "../types";

const problemContent = { "application/problem+json": { schema: ProblemDetailsSchema } };

const sendEmailRoute = createRoute({
  method: "post",
  path: "/email",
  summary: "Send one e-mail (relay for web and admin)",
  security: [{ ApiKey: [] }],
  request: {
    body: { required: true, content: { "application/json": { schema: SendEmailRequestSchema } } },
  },
  responses: {
    200: {
      description: "Accepted by the SMTP server",
      content: { "application/json": { schema: SendEmailResponseSchema } },
    },
    400: { description: "Invalid body or missing Idempotency-Key", content: problemContent },
    401: { description: "Missing or invalid API key", content: problemContent },
    403: { description: "Missing scope email.send", content: problemContent },
    422: { description: "The SMTP server refused the message", content: problemContent },
    429: { description: "Rate limited", content: problemContent },
    502: { description: "The SMTP server failed", content: problemContent },
    503: { description: "E-mail is not configured", content: problemContent },
    504: { description: "The SMTP server did not answer in time", content: problemContent },
  },
});

const problemHeaders = { "Content-Type": PROBLEM_CONTENT_TYPE };
const FAILURE = {
  rejected: ["unprocessable", 422],
  timeout: ["gatewayTimeout", 504],
  provider_error: ["badGateway", 502],
} as const;

export function emailRoutes(deps: GatewayDeps) {
  const app = new OpenAPIHono<{ Variables: GatewayVariables }>();
  app.openapi(sendEmailRoute, async (c) => {
    if (!deps.email) return c.json(problemBody(c, "unavailable"), 503, problemHeaders);
    const result = await deps.email.sender.send({
      ...c.req.valid("json"),
      from: deps.email.from,
      idempotencyKey: c.req.header("idempotency-key") ?? "",
    });
    if (result.ok) return c.json({ id: result.providerMessageId }, 200);
    // Never log the recipient, subject or body: they are personal data.
    deps.logger.warn("email_relay_failed", { requestId: c.get("requestId"), error: result.error });
    const [key, status] = FAILURE[result.error];
    return c.json(problemBody(c, key), status, problemHeaders);
  });
  return app;
}
