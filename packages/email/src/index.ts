export interface EmailMessage {
  readonly to: string;
  /** Set by the sender that owns the mailbox (the gateway), not by the caller. */
  readonly from?: string;
  readonly subject: string;
  readonly html: string;
  readonly text: string;
  readonly idempotencyKey: string;
  readonly headers?: Readonly<Record<string, string>>;
}

export type SendResult =
  | { readonly ok: true; readonly providerMessageId: string }
  | { readonly ok: false; readonly error: "timeout" | "rejected" | "provider_error" };

export interface EmailSender {
  send(message: EmailMessage): Promise<SendResult>;
}

export interface SmtpOptions {
  host: string;
  port: number;
  /** true = implicit TLS (port 465, MAIL_SCHEME=smtps); false = STARTTLS (587, smtp). */
  secure: boolean;
  user: string;
  password: string;
  replyTo?: string;
  timeoutMs?: number;
  /** Tests inject a fake; by default a nodemailer transport is created on first send. */
  transport?: { sendMail(mail: Record<string, unknown>): Promise<{ messageId: string }> };
}

export function createSmtpSender(options: SmtpOptions): EmailSender {
  let transport = options.transport;
  return {
    async send(message) {
      try {
        const timeout = options.timeoutMs ?? 10_000;
        transport ??= (await import("nodemailer")).createTransport({
          host: options.host,
          port: options.port,
          secure: options.secure,
          auth: { user: options.user, pass: options.password },
          connectionTimeout: timeout,
          greetingTimeout: timeout,
          socketTimeout: timeout,
        });
        const info = await transport.sendMail({
          from: message.from,
          to: message.to,
          subject: message.subject,
          html: message.html,
          text: message.text,
          replyTo: options.replyTo,
          headers: message.headers,
        });
        return { ok: true, providerMessageId: info.messageId };
      } catch (error) {
        const { code, responseCode } = error as { code?: string; responseCode?: number };
        if (code === "ETIMEDOUT") return { ok: false, error: "timeout" };
        return {
          ok: false,
          error: responseCode !== undefined && responseCode >= 500 ? "rejected" : "provider_error",
        };
      }
    },
  };
}

/** Web and admin send through the gateway, which holds the SMTP account (DEC-35). */
export function createGatewaySender(options: {
  baseUrl: string;
  apiKey: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}): EmailSender {
  const doFetch = options.fetchImpl ?? fetch;
  const url = `${options.baseUrl.replace(/\/+$/, "")}/v1/email`;
  return {
    async send(message) {
      try {
        // Message keys may hold "@" and be long; the gateway accepts only a short plain key.
        const digest = await crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode(message.idempotencyKey),
        );
        const idempotencyKey = Array.from(new Uint8Array(digest), (b) =>
          b.toString(16).padStart(2, "0"),
        ).join("");
        const response = await doFetch(url, {
          method: "POST",
          signal: AbortSignal.timeout(options.timeoutMs ?? 15_000),
          headers: {
            Authorization: `Bearer ${options.apiKey}`,
            "Content-Type": "application/json",
            "Idempotency-Key": idempotencyKey,
          },
          body: JSON.stringify({
            to: message.to,
            subject: message.subject,
            text: message.text,
            html: message.html,
          }),
        });
        if (response.status === 504) return { ok: false, error: "timeout" };
        if (response.status === 429 || response.status >= 500)
          return { ok: false, error: "provider_error" };
        if (!response.ok) return { ok: false, error: "rejected" };
        const body = (await response.json()) as { id?: unknown };
        return typeof body.id === "string"
          ? { ok: true, providerMessageId: body.id }
          : { ok: false, error: "provider_error" };
      } catch (error) {
        return {
          ok: false,
          error:
            error instanceof DOMException && error.name === "TimeoutError"
              ? "timeout"
              : "provider_error",
        };
      }
    },
  };
}

export function createMemorySender(): EmailSender & { readonly sent: EmailMessage[] } {
  const sent: EmailMessage[] = [];
  return {
    sent,
    send(message) {
      sent.push(message);
      return Promise.resolve({ ok: true, providerMessageId: `memory-${sent.length}` });
    },
  };
}
export { emailChannel } from "./channel";
export { wahaChannel, whatsappChatId, whatsappText, type WahaConfig } from "./whatsapp";
