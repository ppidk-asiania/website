import "server-only";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { lazyEnv } from "@website/config/env";
import { createLogger } from "@website/observability";
import type { WebCacheTag } from "@website/security";
import { getAdminEnv } from "./env";
import { createWebRefresh } from "./web-refresh";

const webRefresh = lazyEnv(() => {
  const env = getAdminEnv();
  const logger = createLogger({ service: "admin", level: env.LOG_LEVEL });
  return createWebRefresh({
    webUrl: env.WEB_URL,
    secret: env.SESSION_SECRET,
    fetch,
    now: () => new Date(),
    onError: (error) => logger.warn("web_refresh_failed", { error }),
  });
});

/** After a change: this admin page and, once the answer is sent, the public pages that show the same data. */
export function refreshPages(path: string, tags: readonly WebCacheTag[]): void {
  revalidatePath(path, "layout");
  after(() => webRefresh()(tags));
}
