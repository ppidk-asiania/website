import "server-only";
import { z } from "zod";
import type { SqlContentStore } from "@website/db/sql";
import {
  isPubliclyVisible,
  NewsInputSchema,
  publishState,
  type ContentItem,
} from "@website/domain/content";
import { RuleViolationError } from "@website/domain/shared";
import { can, type Principal } from "@website/permissions";
import { sanitizeRichText } from "@website/security/html";
import { safeId } from "@website/security/validation";
import { createGuardedAction, type AuditBuilder } from "./guarded-action";

export interface NewsDeps {
  readonly content: Pick<SqlContentStore, "write">;
  readonly now: () => Date;
}

const SaveInput = NewsInputSchema.extend({
  id: safeId.optional(),
  version: z.number().int().min(1).nullable(),
  intent: z.enum(["draft", "publish"]),
}).strict();
const RefInput = z.object({ id: safeId, version: z.number().int().min(1) }).strict();

const PUBLISH_NEEDED =
  "You can save drafts; publishing needs the Publish permission on the Article page.";
const LIVE_NEEDS_PUBLISH =
  "This article is published or scheduled; changing it needs the Publish permission on the Article page.";

const DELETE_NEEDS_PUBLISH =
  "This article is published or scheduled; deleting it needs the Publish permission on the Article page.";

const isPublicOrScheduled = (item: ContentItem, now: Date) =>
  isPubliclyVisible(item, now) || item.status === "scheduled";

const newsAudit =
  (
    audit: AuditBuilder,
    action: "CREATE" | "UPDATE" | "PUBLISH" | "UNPUBLISH" | "DELETE",
    revertible = true,
  ) =>
  (
    before: Parameters<AuditBuilder>[0]["before"],
    after: Parameters<AuditBuilder>[0]["after"],
    current: ContentItem | null,
    next: ContentItem,
  ) =>
    audit({
      module: "articles",
      action,
      resourceType: "content",
      resourceId: next.id,
      title: next.title,
      before,
      after,
      versionBefore: current?.version ?? null,
      versionAfter: next.version,
      revertible,
    });

export function createNewsActions(deps: NewsDeps) {
  const save = createGuardedAction({
    permission: "articles.edit",
    input: SaveInput,
    handler: async (input, principal: Principal, audit) => {
      const canPublish = can(principal, "articles.publish");
      if (input.intent === "publish" && !canPublish) throw new RuleViolationError(PUBLISH_NEEDED);
      const slug = input.slug;
      const now = deps.now();
      const { status, publishAt } = publishState(input.intent, input.publishAt, now);
      let action: "CREATE" | "UPDATE" | "PUBLISH" | "UNPUBLISH" = "CREATE";
      let revertible = true;
      const saved = await deps.content.write(
        input.id ?? null,
        input.version,
        (current) => {
          if (current) {
            const wasPublic = isPublicOrScheduled(current, now);
            // Saving a public article as a draft takes it offline: the same step as Make Private.
            if (wasPublic && !canPublish) throw new RuleViolationError(LIVE_NEEDS_PUBLISH);
            const publish = input.intent === "publish";
            action = publish === wasPublic ? "UPDATE" : publish ? "PUBLISH" : "UNPUBLISH";
            revertible = current.slug === slug;
          }
          return {
            kind: "news",
            slug,
            title: input.title,
            author: input.author,
            category: input.category,
            summary: input.summary,
            tags: input.tags,
            body: sanitizeRichText(input.body),
            featuredImage: input.featuredImage,
            status,
            publishAt,
            chapterId: current?.chapterId ?? null,
            deletedAt: null,
          };
        },
        (before, after, current, next) =>
          newsAudit(audit, action, revertible)(before, after, current, next),
        now,
      );
      return { id: saved.id, slug: saved.slug, version: saved.version, status: saved.status };
    },
  });

  const setPublished = createGuardedAction({
    permission: "articles.publish",
    input: RefInput.extend({ published: z.boolean() }).strict(),
    handler: async ({ id, version, published }, _principal, audit) => {
      const now = deps.now();
      const saved = await deps.content.write(
        id,
        version,
        (current) => {
          const item = current as ContentItem;
          if (!published) return { ...item, status: "draft" };
          // A date already reached stays, so publishing again does not move the article to the top.
          const publishAt = item.publishAt && item.publishAt <= now ? item.publishAt : now;
          return { ...item, status: "published", publishAt };
        },
        newsAudit(audit, published ? "PUBLISH" : "UNPUBLISH"),
        now,
      );
      return { version: saved.version, status: saved.status };
    },
  });

  const remove = createGuardedAction({
    permission: "articles.edit",
    input: RefInput,
    handler: async ({ id, version }, principal, audit) => {
      const now = deps.now();
      const canPublish = can(principal, "articles.publish");
      await deps.content.write(
        id,
        version,
        (current) => {
          const item = current as ContentItem;
          if (!canPublish && isPublicOrScheduled(item, now))
            throw new RuleViolationError(DELETE_NEEDS_PUBLISH);
          return { ...item, deletedAt: now };
        },
        newsAudit(audit, "DELETE"),
        now,
      );
      return { id };
    },
  });

  return { save, setPublished, remove };
}
