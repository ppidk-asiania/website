import { describe, expect, it } from "vitest";
import { createGatewaySender } from "@website/email";

const message = {
  to: "ana@ppiasiania.example",
  subject: "Pendaftaran Simposium PPIDK Asiania",
  text: "Halo Ana, pendaftaranmu untuk Simposium PPIDK Asiania sudah kami terima.",
  html: "<p>Halo Ana, pendaftaranmu untuk Simposium PPIDK Asiania sudah kami terima.</p>",
  idempotencyKey: "event:1:registered:ana@ppiasiania.example",
};

function sender(respond: () => Promise<Response>, calls: Request[] = []) {
  return createGatewaySender({
    baseUrl: "https://api.example.org/",
    apiKey: "pk_live_abc",
    fetchImpl: (input, init) => {
      calls.push(new Request(input, init));
      return respond();
    },
  });
}
const json = (status: number, body: unknown = {}) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

describe("gateway e-mail sender (web/admin → gateway)", () => {
  it("posts the message with the key and a header-safe idempotency key, and no From", async () => {
    const calls: Request[] = [];
    const result = await sender(() => json(200, { id: "<abc@mail>" }), calls).send(message);
    expect(result).toEqual({ ok: true, providerMessageId: "<abc@mail>" });
    const request = calls[0]!;
    expect(request.url).toBe("https://api.example.org/v1/email");
    expect(request.method).toBe("POST");
    expect(request.headers.get("authorization")).toBe("Bearer pk_live_abc");
    expect(request.headers.get("idempotency-key")).toMatch(/^[a-f0-9]{64}$/);
    expect(await request.json()).toEqual({
      to: message.to,
      subject: "Pendaftaran Simposium PPIDK Asiania",
      text: "Halo Ana, pendaftaranmu untuk Simposium PPIDK Asiania sudah kami terima.",
      html: "<p>Halo Ana, pendaftaranmu untuk Simposium PPIDK Asiania sudah kami terima.</p>",
    });
  });

  it.each([
    [400, "rejected"],
    [401, "rejected"],
    [403, "rejected"],
    [422, "rejected"],
    [429, "provider_error"],
    [500, "provider_error"],
    [502, "provider_error"],
    [503, "provider_error"],
    [504, "timeout"],
  ])("maps HTTP %i to %s", async (status, error) => {
    expect(await sender(() => json(status)).send(message)).toEqual({ ok: false, error });
  });

  it("fails cleanly when the answer is malformed or the gateway is unreachable", async () => {
    expect(await sender(() => json(200, { nope: 1 })).send(message)).toEqual({
      ok: false,
      error: "provider_error",
    });
    expect(await sender(() => Promise.reject(new Error("down"))).send(message)).toEqual({
      ok: false,
      error: "provider_error",
    });
    expect(
      await sender(() => Promise.reject(new DOMException("slow", "TimeoutError"))).send(message),
    ).toEqual({ ok: false, error: "timeout" });
  });
});
