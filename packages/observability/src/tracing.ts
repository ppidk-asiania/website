import { AsyncLocalStorage } from "node:async_hooks";
import { randomBytes } from "node:crypto";
import {
  context,
  ROOT_CONTEXT,
  trace,
  type Attributes,
  type Context,
  type ContextManager,
  type Span,
  type SpanContext,
  type Tracer,
} from "@opentelemetry/api";

/** What the collector needs of a span that ended. */
export interface FinishedSpan {
  readonly traceId: string;
  readonly spanId: string;
  readonly parentId: string | null;
  readonly name: string;
  readonly ms: number;
  readonly attributes: Attributes;
}

/** Span names come from Next.js and from us: cut every URL down to its host (no path, query or token). */
export const safeSpanName = (name: string): string =>
  name.replace(/https?:\/\/([^/\s?#]+)[^\s]*/g, "$1");

const WORST = 3;
const MAX_AGE_MS = 60_000;

/**
 * Keeps the spans of each trace until its root ends; a root slower than `thresholdMs` is logged with
 * its route and its three slowest children. Nothing is sent anywhere (DEC-32).
 */
export function createSlowRequestCollector(options: {
  thresholdMs: number;
  log: (message: string, fields: Record<string, unknown>) => void;
  maxTraces?: number;
  now?: () => number;
}) {
  const maxTraces = options.maxTraces ?? 500;
  // Not Date.now: Next.js rejects it while prerendering, and ages only need a monotonic clock.
  const now = options.now ?? (() => performance.now());
  const traces = new Map<string, { at: number; spans: FinishedSpan[] }>();
  const prune = () => {
    for (const [id, entry] of traces) {
      if (traces.size <= maxTraces && now() - entry.at <= MAX_AGE_MS) break;
      traces.delete(id);
    }
  };
  return {
    end(span: FinishedSpan): void {
      try {
        if (span.parentId !== null) {
          const entry = traces.get(span.traceId) ?? { at: now(), spans: [] };
          entry.spans.push(span);
          traces.set(span.traceId, entry);
          prune();
          return;
        }
        const children = traces.get(span.traceId)?.spans ?? [];
        traces.delete(span.traceId);
        if (span.ms < options.thresholdMs) return;
        const attribute = span.attributes["next.route"] ?? span.attributes["http.route"];
        const route = typeof attribute === "string" ? attribute : "unknown";
        options.log(`slow_request ${route}`, {
          route,
          ms: Math.round(span.ms),
          slowest: [...children]
            .sort((a, b) => b.ms - a.ms)
            .slice(0, WORST)
            .map((child) => ({ name: safeSpanName(child.name), ms: Math.round(child.ms) })),
        });
      } catch {
        // Tracing never fails a request.
      }
    },
  };
}

const hex = (bytes: number) => randomBytes(bytes).toString("hex");

class CollectedSpan implements Span {
  private readonly started = performance.now();
  private readonly attributes: Attributes = {};
  private ended = false;
  constructor(
    private name: string,
    private readonly ids: { traceId: string; spanId: string; parentId: string | null },
    private readonly onEnd: (span: FinishedSpan) => void,
  ) {}
  spanContext(): SpanContext {
    return { traceId: this.ids.traceId, spanId: this.ids.spanId, traceFlags: 1 };
  }
  setAttribute(key: string, value: unknown): this {
    this.attributes[key] = value as never;
    return this;
  }
  setAttributes(attributes: Attributes): this {
    Object.assign(this.attributes, attributes);
    return this;
  }
  updateName(name: string): this {
    this.name = name;
    return this;
  }
  end(): void {
    if (this.ended) return;
    this.ended = true;
    this.onEnd({
      ...this.ids,
      name: this.name,
      ms: performance.now() - this.started,
      attributes: this.attributes,
    });
  }
  addEvent(): this {
    return this;
  }
  addLink(): this {
    return this;
  }
  addLinks(): this {
    return this;
  }
  setStatus(): this {
    return this;
  }
  isRecording(): boolean {
    return !this.ended;
  }
  recordException(): void {}
}

let registered = false;

/** Next.js already emits a span for every request; this is the provider that receives them. Once per process. */
export function registerSlowRequestTracing(options: {
  thresholdMs: number;
  log: (message: string, fields: Record<string, unknown>) => void;
}): void {
  if (registered) return;
  registered = true;
  const collector = createSlowRequestCollector(options);
  const storage = new AsyncLocalStorage<Context>();
  const manager: ContextManager = {
    active: () => storage.getStore() ?? ROOT_CONTEXT,
    with: (ctx, fn, thisArg, ...args) => storage.run(ctx, () => fn.call(thisArg, ...args)),
    bind: (ctx, target) =>
      typeof target === "function"
        ? (((...args: unknown[]) =>
            storage.run(ctx, () =>
              (target as (...a: unknown[]) => unknown)(...args),
            )) as typeof target)
        : target,
    enable() {
      return this;
    },
    disable() {
      storage.disable();
      return this;
    },
  };
  const tracer: Tracer = {
    startSpan(name, _options, ctx = context.active()) {
      const parent = trace.getSpanContext(ctx);
      return new CollectedSpan(
        name,
        { traceId: parent?.traceId ?? hex(16), spanId: hex(8), parentId: parent?.spanId ?? null },
        (finished) => collector.end(finished),
      );
    },
    startActiveSpan(name: string, ...args: unknown[]) {
      const fn = args.at(-1) as (span: Span) => unknown;
      const ctx = (args.length >= 3 ? args[1] : context.active()) as Context;
      const span = tracer.startSpan(name, undefined, ctx);
      return context.with(trace.setSpan(ctx, span), fn, undefined, span);
    },
  } as Tracer;
  context.setGlobalContextManager(manager);
  trace.setGlobalTracerProvider({ getTracer: () => tracer });
}

/** A child span around one call (a database statement). A no-op until tracing is registered. */
export function traceCall<T>(label: string, run: () => Promise<T>): Promise<T> {
  return trace.getTracer("website").startActiveSpan(label, async (span) => {
    try {
      return await run();
    } finally {
      span.end();
    }
  });
}

/**
 * A root span for servers Next.js does not trace (the gateway). `route` is the pattern, never the URL;
 * pass a function when the router only knows it after `run`.
 */
export function traceRequest<T>(route: string | (() => string), run: () => Promise<T>): Promise<T> {
  return trace.getTracer("website").startActiveSpan("request", async (span) => {
    try {
      return await run();
    } finally {
      span.setAttribute("next.route", typeof route === "string" ? route : route());
      span.end();
    }
  });
}
