import type { ApiKeyRecord, ApiKeyStore, KeyEnvironment } from "@website/apikeys";
import type { EventReader } from "@website/domain/events";
import type { EmailSender } from "@website/email";
import type { Logger } from "@website/observability";
import type { RateLimitStore } from "@website/security";

/** The SMTP account the gateway sends through, and the From address it owns. */
export interface EmailRelay {
  readonly sender: EmailSender;
  readonly from: string;
}

export interface GatewayDeps {
  readonly logger: Logger;
  readonly apiKeys: ApiKeyStore;
  readonly events: EventReader;
  /** Absent = `POST /v1/email` answers 503. */
  readonly email?: EmailRelay;
  readonly rateLimitStore: RateLimitStore;
  readonly rateLimitSecret: string;
  readonly apiKeyPepper: string;
  readonly keyEnvironment: KeyEnvironment;
  readonly defaultRateLimitPerMinute: number;
  readonly now: () => Date;
}

export interface GatewayVariables {
  requestId: string;
  apiKey: ApiKeyRecord;
}
