import { afterEach, describe, expect, it, vi } from "vitest";
import { readWebRefresh, signLink, signWebRefresh } from "@website/security";
import { createWebRefresh } from "../../apps/admin/src/server/web-refresh";
import { createWebRefreshRoute } from "../../apps/web/src/server/web-refresh";

const SECRET = "s".repeat(32);
const now = new Date("2026-10-18T05:00:00Z");
const later = (ms: number) => new Date(now.getTime() + ms);

afterEach(() => vi.unstubAllEnvs());

describe("the message admin sends to web after a change", () => {
  it("carries known tags only, for one minute", () => {
    const token = signWebRefresh(["news", "events"], SECRET, now);
    expect(readWebRefresh(token, SECRET, later(59_000))).toEqual(["events", "news"]);
    expect(readWebRefresh(token, SECRET, later(61_000))).toBeNull();
    expect(readWebRefresh(token, "x".repeat(32), now)).toBeNull();
    const unknown = signLink({ use: "web-refresh", tags: "news,_N_T_/layout" }, SECRET);
    expect(readWebRefresh(unknown, SECRET, now)).toEqual(["news"]);
    expect(readWebRefresh(signLink({ use: "web-refresh" }, SECRET), SECRET, now)).toEqual([]);
  });

  it("refuses a session or any other token signed with the same secret", () => {
    expect(readWebRefresh(signLink({ uid: "u1", tags: "news" }, SECRET), SECRET, now)).toBeNull();
    expect(readWebRefresh("rubbish", SECRET, now)).toBeNull();
  });
});

describe("POST /api/revalidate (web)", () => {
  const call = async (body: string) => {
    const expire = vi.fn();
    const route = createWebRefreshRoute({ secret: () => SECRET, now: () => now, expire });
    const response = await route(new Request("https://w.example/x", { method: "POST", body }));
    return { status: response.status, tags: expire.mock.calls.map(([tag]) => tag as string) };
  };

  it("expires the tags of a signed message and nothing for anyone else", async () => {
    expect(await call(signWebRefresh(["sponsors"], SECRET, now))).toEqual({
      status: 204,
      tags: ["sponsors"],
    });
    expect(await call("news")).toEqual({ status: 403, tags: [] });
    expect(await call("a".repeat(5000))).toEqual({ status: 403, tags: [] });
  });

  it("passes the request guard without a browser origin; other API paths still need one", async () => {
    vi.stubEnv("APP_ENV", "test");
    const { guardRequest } = await import("../../apps/web/src/server/request-guard");
    const post = (path: string) =>
      guardRequest(new Request(`https://w.example${path}`, { method: "POST" }));
    expect((await post("/api/revalidate")).blocked).toBeNull();
    expect((await post("/api/session")).blocked?.status).toBe(403);
  });
});

describe("the admin side", () => {
  const notifier = (webUrl: string | undefined, fetch: typeof globalThis.fetch) => {
    const onError = vi.fn();
    return {
      onError,
      send: createWebRefresh({ webUrl, secret: SECRET, fetch, now: () => now, onError }),
    };
  };

  it("posts the signed tags to web", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(() =>
      Promise.resolve(new Response(null, { status: 204 })),
    );
    const { send, onError } = notifier("https://w.example", fetch);
    await send(["gallery"]);
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect((url as URL).href).toBe("https://w.example/api/revalidate");
    expect(readWebRefresh(init?.body as string, SECRET, now)).toEqual(["gallery"]);
    expect(onError).not.toHaveBeenCalled();
  });

  it("never fails the change: a refusal or an unreachable web is only reported", async () => {
    const refused = notifier("https://w.example", () =>
      Promise.resolve(new Response(null, { status: 503 })),
    );
    await refused.send(["news"]);
    expect(refused.onError).toHaveBeenCalledWith("HTTP 503");
    const down = notifier("https://w.example", () => Promise.reject(new Error("down")));
    await down.send(["news"]);
    expect(down.onError).toHaveBeenCalledWith("Error: down");
    const fetch = vi.fn<typeof globalThis.fetch>();
    await notifier(undefined, fetch).send(["news"]);
    expect(fetch).not.toHaveBeenCalled();
  });
});
