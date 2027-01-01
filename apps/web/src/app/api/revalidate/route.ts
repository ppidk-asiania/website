import { revalidateTag } from "next/cache";
import { getWebEnv } from "@/server/env";
import { createWebRefreshRoute } from "@/server/web-refresh";

export const POST = createWebRefreshRoute({
  secret: () => getWebEnv().SESSION_SECRET,
  now: () => new Date(),
  expire: (tag) => revalidateTag(tag, { expire: 0 }),
});
