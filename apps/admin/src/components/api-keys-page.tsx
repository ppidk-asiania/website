"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { actionMessage } from "@/components/action-message";
import { ActionError } from "@/components/action-error";
import { formatUtc } from "@/components/format";
import { text } from "@/components/program-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable } from "@/components/ui/data-table";
import { Modal } from "@/components/ui/modal";
import { ToastBanner, useToastMessage } from "@/components/ui/toast";
import { createApiKeyAction, revokeApiKeyAction } from "@/app/(panel)/api-keys/actions";

export interface ApiKeyItem {
  keyId: string;
  clientId: string;
  environment: string;
  scopes: string;
  rateLimit: number | null;
  createdAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
}

const date = (iso: string | null) => (iso ? formatUtc(new Date(iso)) : "—");

function status(key: ApiKeyItem) {
  if (key.revokedAt) return <Badge tone="danger">Revoked</Badge>;
  if (key.expiresAt && new Date(key.expiresAt) <= new Date()) return <Badge>Expired</Badge>;
  return <Badge tone="success">Active</Badge>;
}

export function ApiKeysPage(props: {
  rows: ApiKeyItem[];
  scopes: string[];
  canEdit: boolean;
  enabled: boolean;
  reauthUrl: string | null;
}) {
  const router = useRouter();
  const toast = useToastMessage();
  const [creating, setCreating] = useState(false);
  const [revoking, setRevoking] = useState<ApiKeyItem | null>(null);
  const [issued, setIssued] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const limit = text(form, "rateLimitPerMinute");
    setBusy(true);
    const result = await createApiKeyAction({
      clientId: text(form, "clientId"),
      scopes: form.getAll("scopes").filter((s) => typeof s === "string"),
      expiresOn: text(form, "expiresOn") || null,
      rateLimitPerMinute: limit ? Number(limit) : null,
    });
    setBusy(false);
    if (!result.ok) return setError(actionMessage(result));
    setError(null);
    setCreating(false);
    setIssued(result.data.plaintext);
    router.refresh();
  };

  const revoke = async (key: ApiKeyItem) => {
    setBusy(true);
    const result = await revokeApiKeyAction({ keyId: key.keyId });
    setBusy(false);
    setRevoking(null);
    if (!result.ok) return toast.show(actionMessage(result));
    router.refresh();
    toast.show(`Key for ${key.clientId} revoked`);
  };

  return (
    <div>
      <div className="admin-page-header">
        <div>
          <h1 className="admin-page-header__title">API keys</h1>
          <p className="admin-page-header__desc">
            Keys for partner systems that read the public API (/v1). A key is shown once when it is
            created; only a hash is stored. Revoking takes effect on the next request.
            {props.enabled ? "" : " Set API_KEY_PEPPER on the admin and the gateway to issue keys."}
          </p>
        </div>
        {props.canEdit && props.enabled ? (
          <div>
            <Button icon="plus" onClick={() => setCreating(true)}>
              New key
            </Button>
          </div>
        ) : null}
      </div>
      <Card className="admin-list-card">
        <CardBody flush>
          <DataTable
            rowKey={(k) => k.keyId}
            rows={props.rows}
            emptyText="No API keys yet"
            columns={[
              {
                key: "client",
                header: "Client",
                render: (k) => (
                  <>
                    <span className="admin-table__title">{k.clientId}</span>
                    <span className="admin-table__sub">
                      pk_{k.environment}_{k.keyId}_… · created {date(k.createdAt)}
                    </span>
                  </>
                ),
              },
              { key: "scopes", header: "Scopes", render: (k) => k.scopes },
              {
                key: "limit",
                header: "Limit / min",
                render: (k) => (k.rateLimit === null ? "Default" : String(k.rateLimit)),
              },
              { key: "expires", header: "Expires", render: (k) => date(k.expiresAt) },
              { key: "status", header: "Status", render: status },
              {
                key: "actions",
                header: "",
                align: "right",
                render: (k) =>
                  props.canEdit && !k.revokedAt ? (
                    <Button size="sm" variant="danger" icon="x" onClick={() => setRevoking(k)}>
                      Revoke
                    </Button>
                  ) : null,
              },
            ]}
          />
        </CardBody>
        <ToastBanner message={toast.message} />
      </Card>

      <Modal
        asForm
        open={creating}
        title="New API key"
        subtitle="For one partner system. Give each system its own key so you can revoke it alone."
        onClose={() => setCreating(false)}
        onSubmit={(event) => void create(event)}
        footer={
          <div className="admin-modal__footer-row">
            <Button variant="outline" icon="chevronLeft" onClick={() => setCreating(false)}>
              Back
            </Button>
            <Button type="submit" icon="key" disabled={busy}>
              Create key
            </Button>
          </div>
        }
      >
        <div className="admin-field">
          <label className="admin-field__label" htmlFor="api-key-client">
            Client (who uses the key) *
          </label>
          <input
            id="api-key-client"
            name="clientId"
            required
            maxLength={100}
            className="admin-input"
          />
        </div>
        <fieldset className="admin-field">
          <legend className="admin-field__label">Scopes *</legend>
          {props.scopes.map((scope) => (
            <label key={scope}>
              <input type="checkbox" name="scopes" value={scope} defaultChecked /> {scope}
            </label>
          ))}
        </fieldset>
        <div className="admin-field">
          <label className="admin-field__label" htmlFor="api-key-expires">
            Expires on (00:00 UTC, empty = never)
          </label>
          <input id="api-key-expires" name="expiresOn" type="date" className="admin-input" />
        </div>
        <div className="admin-field">
          <label className="admin-field__label" htmlFor="api-key-limit">
            Requests per minute (empty = gateway default)
          </label>
          <input
            id="api-key-limit"
            name="rateLimitPerMinute"
            type="number"
            min={1}
            max={600}
            className="admin-input"
          />
        </div>
        <ActionError text={error} reauthUrl={props.reauthUrl} />
      </Modal>

      <Modal
        open={issued !== null}
        title="Copy the key now"
        subtitle="It is not stored and cannot be shown again. Send it to the partner over a private channel."
        onClose={() => setIssued(null)}
        footer={
          <div className="admin-modal__footer-row">
            <Button
              variant="outline"
              icon="copy"
              onClick={() => void navigator.clipboard.writeText(issued ?? "")}
            >
              Copy
            </Button>
            <Button onClick={() => setIssued(null)}>Done</Button>
          </div>
        }
      >
        <input
          readOnly
          aria-label="New API key"
          className="admin-input"
          value={issued ?? ""}
          onFocus={(e) => e.currentTarget.select()}
        />
      </Modal>

      <ConfirmDialog
        open={revoking !== null}
        title="Revoke this key?"
        confirmLabel="Revoke"
        pending={busy}
        onConfirm={() => revoking && void revoke(revoking)}
        onCancel={() => setRevoking(null)}
      >
        {revoking?.clientId} stops working at once. This cannot be undone; issue a new key instead.
      </ConfirmDialog>
    </div>
  );
}
