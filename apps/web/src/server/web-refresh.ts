import "server-only";
import { jsonError, readBodyLimited, readWebRefresh } from "@website/security";

/** `POST /api/revalidate`: the admin app says which cached data changed; the next visitor gets it fresh. */
export function createWebRefreshRoute(deps: {
  readonly secret: () => string;
  readonly now: () => Date;
  readonly expire: (tag: string) => void;
}) {
  return async (request: Request): Promise<Response> => {
    const body = await readBodyLimited(request, 2048);
    const tags = body && readWebRefresh(new TextDecoder().decode(body), deps.secret(), deps.now());
    if (!tags) return jsonError("forbidden");
    for (const tag of tags) deps.expire(tag);
    return new Response(null, { status: 204 });
  };
}
