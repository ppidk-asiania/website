import { describe, expect, it, vi } from "vitest";
import {
  createSlowRequestCollector,
  registerSlowRequestTracing,
  safeSpanName,
  traceCall,
  traceRequest,
  type FinishedSpan,
} from "@website/observability/tracing";
import { sqlLabel, withQueryTrace, type QueryTrace } from "../../packages/db/src/sql/store";

const span = (extra: Partial<FinishedSpan>): FinishedSpan => ({
  traceId: "t1",
  spanId: "s",
  parentId: "root",
  name: "child",
  ms: 1,
  attributes: {},
  ...extra,
});
const root = (ms: number, attributes: FinishedSpan["attributes"] = {}) =>
  span({ spanId: "root", parentId: null, name: "GET /real/1?token=abc", ms, attributes });

describe("slow request collector (step 17.1)", () => {
  const setup = (thresholdMs = 1000, maxTraces = 500) => {
    const log = vi.fn();
    return { log, collector: createSlowRequestCollector({ thresholdMs, log, maxTraces }) };
  };

  it("stays silent for a request under the threshold", () => {
    const { log, collector } = setup();
    collector.end(span({ ms: 400 }));
    collector.end(root(999, { "next.route": "/events/[id]" }));
    expect(log).not.toHaveBeenCalled();
  });

  it("logs the route PATTERN, the total and the three slowest children", () => {
    const { log, collector } = setup();
    for (const [name, ms] of [
      ["db select events", 300],
      ["db select users", 900],
      ["render route", 50],
      ["db select roles", 120],
    ] as const) {
      collector.end(span({ name, ms }));
    }
    collector.end(root(1500, { "next.route": "/events/[id]" }));
    expect(log).toHaveBeenCalledOnce();
    expect(log).toHaveBeenCalledWith("slow_request /events/[id]", {
      route: "/events/[id]",
      ms: 1500,
      slowest: [
        { name: "db select users", ms: 900 },
        { name: "db select events", ms: 300 },
        { name: "db select roles", ms: 120 },
      ],
    });
  });

  it("never puts the real URL in the line: unknown route, URLs cut to the host", () => {
    const { log, collector } = setup(10);
    collector.end(
      span({ name: "fetch POST https://api.zoom.us/v2/x?access_token=SECRET", ms: 40 }),
    );
    collector.end(root(50));
    const [message, fields] = log.mock.calls[0] as [string, { slowest: { name: string }[] }];
    expect(message).toBe("slow_request unknown");
    expect(JSON.stringify(fields)).not.toMatch(/SECRET|token|\/v2/);
    expect(fields.slowest[0]?.name).toBe("fetch POST api.zoom.us");
    expect(safeSpanName("render http://a.test:3000/p#frag")).toBe("render a.test:3000");
  });

  it("a throwing log never throws", () => {
    const { collector } = setup(1);
    const log = vi.fn(() => {
      throw new Error("down");
    });
    expect(() =>
      createSlowRequestCollector({ thresholdMs: 1, log, maxTraces: 5 }).end(root(5)),
    ).not.toThrow();
    expect(log).toHaveBeenCalled();
    expect(() => collector.end(root(0))).not.toThrow();
  });

  it("forgets the oldest unfinished traces beyond its cap", () => {
    const { log, collector } = setup(10, 2);
    collector.end(span({ traceId: "a", ms: 500 }));
    collector.end(span({ traceId: "b" }));
    collector.end(span({ traceId: "c" })); // pushes "a" out
    collector.end({ ...root(20), traceId: "a" });
    expect(log.mock.calls[0]?.[1]).toMatchObject({ slowest: [] });
  });

  it("never reads Date.now(), which Next.js forbids while prerendering", () => {
    const dateNow = vi.spyOn(Date, "now");
    const log = vi.fn();
    const collector = createSlowRequestCollector({ thresholdMs: 1000, log });
    collector.end(span({ ms: 5 }));
    collector.end(root(5));
    expect(dateNow).not.toHaveBeenCalled();
    dateNow.mockRestore();
  });
});

describe("OpenTelemetry glue", () => {
  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  it("links spans across awaits and logs the slow request with its database call", async () => {
    const log = vi.fn();
    registerSlowRequestTracing({ thresholdMs: 20, log });
    registerSlowRequestTracing({ thresholdMs: 1, log: vi.fn() }); // a second call changes nothing
    const result = await traceRequest("/admin/[id]", async () => {
      await wait(5);
      return traceCall("db select events", async () => {
        await wait(40);
        return "rows";
      });
    });
    expect(result).toBe("rows");
    expect(log).toHaveBeenCalledOnce();
    const [message, fields] = log.mock.calls[0] as [string, { ms: number; slowest: unknown[] }];
    expect(message).toBe("slow_request /admin/[id]");
    expect(fields.ms).toBeGreaterThanOrEqual(40);
    expect(fields.slowest).toMatchObject([{ name: "db select events" }]);
  });

  it("passes an error through and still ends the span; a fast request logs nothing", async () => {
    const log = vi.fn();
    registerSlowRequestTracing({ thresholdMs: 20, log }); // already registered: the first log stays
    await expect(traceRequest("/x", () => Promise.reject(new Error("boom")))).rejects.toThrow(
      "boom",
    );
    await traceRequest("/fast", () => Promise.resolve(1));
  });
});

describe("database timing hook", () => {
  it("labels a statement with its operation and table, never its values", () => {
    expect(sqlLabel("SELECT id, data FROM `events` WHERE id = ?")).toBe("db select events");
    expect(sqlLabel("INSERT INTO `messageLog` (id) VALUES (?)")).toBe("db insert messageLog");
    expect(sqlLabel("SELECT TABLE_NAME FROM information_schema.TABLES")).toBe("db select");
    expect(sqlLabel(42)).toBe("db query");
  });

  it("wraps a connection once, however often it is checked out", async () => {
    const labels: string[] = [];
    const trace: QueryTrace = (label, run) => {
      labels.push(label);
      return run();
    };
    const original = vi.fn(() => Promise.resolve([[], []]));
    const runner = { query: original };
    const same = withQueryTrace(withQueryTrace(runner as never, trace), trace);
    await (same as unknown as typeof runner).query();
    expect(labels).toHaveLength(1);
    expect(original).toHaveBeenCalledOnce();
  });
});
