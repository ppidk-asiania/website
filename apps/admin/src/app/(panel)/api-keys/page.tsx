import type { Metadata } from "next";
import { API_SCOPES } from "@website/apikeys";
import { can } from "@website/permissions";
import { AccessMessage } from "@/components/access-message";
import { ApiKeysPage } from "@/components/api-keys-page";
import { requireAdminViewer, signInAgainUrl } from "@/server/context";
import { adminReads } from "@/server/wiring";

export const metadata: Metadata = { title: "API keys", robots: { index: false } };

export const instant = false;

export default async function ApiKeysRoute() {
  const viewer = await requireAdminViewer("/api-keys", "apikeys.read");
  if (typeof viewer === "string") return <AccessMessage reason={viewer} />;
  if (!can(viewer.principal, "apikeys.read")) return <AccessMessage reason="no-access" />;
  const rows = await adminReads.listApiKeys();
  return (
    <ApiKeysPage
      rows={rows.map((k) => ({
        keyId: k.keyId,
        clientId: k.clientId,
        environment: k.environment,
        scopes: k.scopes.join(", "),
        rateLimit: k.rateLimitPerMinute,
        createdAt: k.createdAt.toISOString(),
        expiresAt: k.expiresAt?.toISOString() ?? null,
        revokedAt: k.revokedAt?.toISOString() ?? null,
      }))}
      scopes={[...API_SCOPES]}
      canEdit={can(viewer.principal, "apikeys.edit")}
      enabled={adminReads.apiKeysEnabled()}
      reauthUrl={signInAgainUrl("/api-keys")}
    />
  );
}
