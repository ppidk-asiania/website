import { randomBytes } from "node:crypto";
import { keyEnvironmentFor } from "@website/apikeys";
import {
  baseEnv,
  databaseEnv,
  gatewayEnv,
  loadEnv,
  mailEnv,
  rateLimitEnv,
} from "@website/config/env";
import { createMemoryGatewayRepositories } from "@website/db/memory";
import {
  createSqlApiKeyStore,
  createSqlGatewayEventReader,
  createSqlRateLimitStore,
  getDatabaseForRole,
} from "@website/db/sql";
import { createSmtpSender } from "@website/email";
import { createLogger } from "@website/observability";
import { createMemoryRateLimitStore } from "@website/security";
import type { GatewayDeps } from "./types";

const gatewayEnvSchema = baseEnv
  .extend(gatewayEnv.shape)
  .extend(rateLimitEnv.shape)
  .extend(
    mailEnv.partial({
      MAIL_USERNAME: true,
      MAIL_PASSWORD: true,
      EMAIL_FROM_TRANSACTIONAL: true,
    }).shape,
  )
  .extend(databaseEnv.pick({ DATABASE_URL: true }).partial().shape);

export function createDepsFromEnv(
  source: Readonly<Record<string, string | undefined>>,
): GatewayDeps {
  const env = loadEnv(gatewayEnvSchema, source);
  const deployed = env.APP_ENV === "staging" || env.APP_ENV === "production";
  // Passenger runs several processes: counters and the IP hash must be shared, not per process.
  if (deployed && (!env.DATABASE_URL || !env.RATE_LIMIT_SECRET)) {
    throw new Error(`DATABASE_URL and RATE_LIMIT_SECRET are required for APP_ENV=${env.APP_ENV}.`);
  }
  const db = env.DATABASE_URL
    ? getDatabaseForRole({
        role: "gateway_rw",
        url: env.DATABASE_URL,
        connectionLimit: env.GATEWAY_DB_MAX_CONNECTIONS,
      })
    : null;
  const now = () => new Date();
  const repos = db
    ? { apiKeys: createSqlApiKeyStore(db), events: createSqlGatewayEventReader(db, now) }
    : createMemoryGatewayRepositories();
  const email =
    env.MAIL_USERNAME && env.MAIL_PASSWORD && env.EMAIL_FROM_TRANSACTIONAL
      ? {
          sender: createSmtpSender({
            host: env.MAIL_HOST,
            port: env.MAIL_PORT,
            secure: env.MAIL_SCHEME === "smtps",
            user: env.MAIL_USERNAME,
            password: env.MAIL_PASSWORD,
            ...(env.MAIL_REPLY_TO_ADDRESS && { replyTo: env.MAIL_REPLY_TO_ADDRESS }),
          }),
          from: env.EMAIL_FROM_TRANSACTIONAL,
        }
      : undefined;
  return {
    logger: createLogger({ service: "gateway", level: env.LOG_LEVEL }),
    apiKeys: repos.apiKeys,
    events: repos.events,
    ...(email && { email }),
    rateLimitStore: db ? createSqlRateLimitStore(db) : createMemoryRateLimitStore(),
    rateLimitSecret: env.RATE_LIMIT_SECRET ?? randomBytes(32).toString("hex"),
    apiKeyPepper: env.API_KEY_PEPPER,
    keyEnvironment: keyEnvironmentFor(env.APP_ENV),
    defaultRateLimitPerMinute: env.GATEWAY_RATE_LIMIT_PER_MINUTE,
    now,
  };
}
