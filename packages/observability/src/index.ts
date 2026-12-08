import { createHash } from "node:crypto";

export type LogLevel = "debug" | "info" | "warn" | "error";
const ORDER: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };

const SENSITIVE_KEY =
  /pass(word)?|secret|token|authorization|cookie|api[-_]?key|private[-_]?key|session/i;

export function redact(value: unknown, depth = 0): unknown {
  if (depth > 6) return "[depth]";
  if (Array.isArray(value)) return value.map((item) => redact(item, depth + 1));
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, inner]) => [
        key,
        SENSITIVE_KEY.test(key) ? "[redacted]" : redact(inner, depth + 1),
      ]),
    );
  }
  return value;
}

export interface Logger {
  debug(message: string, fields?: Record<string, unknown>): void;
  info(message: string, fields?: Record<string, unknown>): void;
  warn(message: string, fields?: Record<string, unknown>): void;
  error(message: string, fields?: Record<string, unknown>): void;
  child(fields: Record<string, unknown>): Logger;
}

/** A warning or error, as the log viewer (step 16.3) stores it: one row per `signature`. */
export interface LogSinkEntry {
  readonly signature: string;
  readonly level: "warn" | "error";
  readonly message: string;
  /** Redacted fields as JSON, capped. */
  readonly context: string;
}

const MESSAGE_CAP = 300;
const CONTEXT_CAP = 4000;
const FIRST_FRAME = /^\s*at .+$/m;
let inSink = false;

function toSinkEntry(
  level: "warn" | "error",
  message: string,
  fields: Record<string, unknown>,
): LogSinkEntry {
  const stack = typeof fields["stack"] === "string" ? fields["stack"] : "";
  const frame = FIRST_FRAME.exec(stack)?.[0].trim() ?? "";
  return {
    signature: createHash("sha256").update(`${level}\n${message}\n${frame}`).digest("hex"),
    level,
    message: message.slice(0, MESSAGE_CAP),
    context: JSON.stringify(fields).slice(0, CONTEXT_CAP),
  };
}

export function createLogger(options: {
  service: string;
  level?: LogLevel;
  base?: Record<string, unknown>;
  write?: (line: string) => void;
  /** Gets every warning and error too. Its failure goes to stderr only: it never throws or logs. */
  sink?: (entry: LogSinkEntry) => void | Promise<void>;
}): Logger {
  const min = ORDER[options.level ?? "info"];
  const write = options.write ?? ((line: string) => process.stdout.write(`${line}\n`));
  const toStderr = (error: unknown) => process.stderr.write(`log sink failed: ${String(error)}\n`);
  const log = (level: LogLevel, message: string, fields?: Record<string, unknown>) => {
    if (ORDER[level] < min) return;
    const redacted = redact({ ...options.base, ...fields }) as Record<string, unknown>;
    write(
      JSON.stringify({
        time: new Date().toISOString(),
        level,
        service: options.service,
        message,
        ...redacted,
      }),
    );
    if (options.sink && (level === "warn" || level === "error") && !inSink) {
      inSink = true;
      try {
        Promise.resolve(options.sink(toSinkEntry(level, message, redacted))).catch(toStderr);
      } catch (error) {
        toStderr(error);
      } finally {
        inSink = false;
      }
    }
  };
  return {
    debug: (m, f) => log("debug", m, f),
    info: (m, f) => log("info", m, f),
    warn: (m, f) => log("warn", m, f),
    error: (m, f) => log("error", m, f),
    child: (fields) => createLogger({ ...options, base: { ...options.base, ...fields } }),
  };
}

export function resolveRequestId(inbound: string | null | undefined): string {
  if (inbound && /^[A-Za-z0-9._-]{8,128}$/.test(inbound)) return inbound;
  return crypto.randomUUID();
}

export interface SecurityEvent {
  readonly type:
    | "staff.login"
    | "staff.login_failed"
    | "staff.role_changed"
    | "staff.created"
    | "audit.revert"
    | "apikey.created"
    | "apikey.revoked"
    | "apikey.rejected"
    | "data.export"
    // a person changing how they sign in or what is signed in their name (web settings)
    | "account.passkey_added"
    | "account.passkey_removed"
    | "account.email_changed"
    | "account.google_disconnected"
    | "account.closed";
  readonly actorId: string | null;
  readonly details?: Record<string, unknown>;
}

export function logSecurityEvent(logger: Logger, event: SecurityEvent): void {
  logger.warn("security_event", {
    securityEvent: event.type,
    actorId: event.actorId,
    ...event.details,
  });
}
