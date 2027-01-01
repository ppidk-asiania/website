import { z } from "zod";

/** One e-mail for the gateway to relay. The From address belongs to the gateway, never the caller. */
export const SendEmailRequestSchema = z
  .object({
    to: z.email().max(254),
    // One line: a line break in a header would let a caller add headers.
    subject: z
      .string()
      .trim()
      .min(1)
      .max(200)
      .regex(/^[^\r\n]+$/, "one line"),
    text: z.string().min(1).max(20_000),
    html: z.string().min(1).max(30_000),
  })
  .meta({ id: "SendEmailRequest" });
export type SendEmailRequest = z.infer<typeof SendEmailRequestSchema>;

export const SendEmailResponseSchema = z.object({ id: z.string() }).meta({ id: "SendEmail" });
export type SendEmailResponse = z.infer<typeof SendEmailResponseSchema>;
