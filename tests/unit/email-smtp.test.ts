import { describe, expect, it } from "vitest";
import { createSmtpSender } from "@website/email";

const message = {
  to: "ana@ppiasiania.example",
  from: "PPIDK (noreply) <noreply@ppiasiania.id>",
  subject: "Pendaftaran Simposium PPIDK Asiania",
  text: "Halo Ana, pendaftaranmu untuk Simposium PPIDK Asiania sudah kami terima.",
  html: "<p>Halo Ana, pendaftaranmu untuk Simposium PPIDK Asiania sudah kami terima.</p>",
  idempotencyKey: "event:1:registered:u1",
};
const config = { host: "smtp.gmail.com", port: 587, secure: false, user: "u", password: "p" };

function sender(sendMail: (mail: Record<string, unknown>) => Promise<{ messageId: string }>) {
  return createSmtpSender({
    ...config,
    replyTo: "kesekretariatan@ppiasiania.id",
    transport: { sendMail },
  });
}

describe("SMTP e-mail sender", () => {
  it("sends the message with the Reply-To and returns the message id", async () => {
    const sent: Record<string, unknown>[] = [];
    const result = await sender((mail) => {
      sent.push(mail);
      return Promise.resolve({ messageId: "<abc@mail>" });
    }).send(message);
    expect(result).toEqual({ ok: true, providerMessageId: "<abc@mail>" });
    expect(sent[0]).toMatchObject({
      from: message.from,
      to: message.to,
      subject: "Pendaftaran Simposium PPIDK Asiania",
      text: "Halo Ana, pendaftaranmu untuk Simposium PPIDK Asiania sudah kami terima.",
      html: "<p>Halo Ana, pendaftaranmu untuk Simposium PPIDK Asiania sudah kami terima.</p>",
      replyTo: "kesekretariatan@ppiasiania.id",
    });
  });

  it.each([
    [{ responseCode: 550 }, "rejected"],
    [{ code: "ETIMEDOUT" }, "timeout"],
    [{ code: "ECONNECTION" }, "provider_error"],
    [{ responseCode: 421 }, "provider_error"],
  ])("maps the SMTP error %j to %s", async (failure, error) => {
    const result = await sender(() => Promise.reject(Object.assign(new Error("x"), failure))).send(
      message,
    );
    expect(result).toEqual({ ok: false, error });
  });
});
