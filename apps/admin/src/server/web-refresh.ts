import "server-only";
import { signWebRefresh, type WebCacheTag } from "@website/security";

/** Tells the web app which cached data changed. Never throws: web reads it again within minutes anyway. */
export function createWebRefresh(deps: {
  readonly webUrl: string | undefined;
  readonly secret: string;
  readonly fetch: typeof fetch;
  readonly now: () => Date;
  readonly onError: (error: string) => void;
}) {
  return async (tags: readonly WebCacheTag[]): Promise<void> => {
    if (!deps.webUrl) return;
    try {
      const response = await deps.fetch(new URL("/api/revalidate", deps.webUrl), {
        method: "POST",
        body: signWebRefresh(tags, deps.secret, deps.now()),
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) deps.onError(`HTTP ${response.status}`);
    } catch (error) {
      deps.onError(String(error));
    }
  };
}
