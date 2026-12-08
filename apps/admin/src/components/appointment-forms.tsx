"use client";

import { useState } from "react";
import {
  CORE_UNIT_TYPES,
  SUGGESTED_APPOINTMENT_ROLES,
  type AppointmentRoleMap,
} from "@website/domain/organizations";
import { saveAppointmentRolesAction } from "@/app/(panel)/organizations/actions";
import { actionMessage } from "@/components/action-message";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { label, ORG_UNIT_TYPE_LABELS } from "@/labels";
import { Select } from "@/components/ui/select";

export function RoleMapModal(props: {
  open: boolean;
  current: { map: AppointmentRoleMap; version: number } | null;
  roles: { id: string; name: string }[];
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [map, setMap] = useState<AppointmentRoleMap>(
    props.current?.map ?? SUGGESTED_APPOINTMENT_ROLES,
  );
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    const result = await saveAppointmentRolesAction({
      map,
      version: props.current?.version ?? null,
    });
    setBusy(false);
    if (!result.ok) return setMessage(actionMessage(result));
    props.onDone("Roles from appointments saved");
  };

  const select = (text: string, value: string, onChange: (id: string) => void) => (
    <div className="admin-field" key={text}>
      <label className="admin-field__label" htmlFor={`role-map-${text}`}>
        {text}
      </label>
      <Select
        id={`role-map-${text}`}
        className="admin-select"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {props.roles.some((r) => r.id === value) ? null : <option value={value}>{value}</option>}
        {props.roles.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
          </option>
        ))}
      </Select>
    </div>
  );

  return (
    <Modal
      asForm
      open={props.open}
      title="Roles from appointments"
      onClose={props.onClose}
      footer={
        <div className="admin-modal__footer-row">
          <Button variant="outline" icon="chevronLeft" onClick={props.onClose}>
            Back
          </Button>
          <Button
            type="submit"
            variant="primary"
            icon="cloud"
            disabled={busy}
            onClick={() => save()}
          >
            Save
          </Button>
        </div>
      }
    >
      <p className="admin-table__sub">
        Every appointment gives the officer role; heads and secretaries also get their role for
        their unit (and the units below it); the head of a core unit gets its role for the whole
        organisation. Roles count only in the appointment&apos;s period and end with it.
      </p>
      <div className="admin-form-grid">
        {select("Every officer", map.officer, (id) => setMap((m) => ({ ...m, officer: id })))}
        {select("Unit head", map.unitHead, (id) => setMap((m) => ({ ...m, unitHead: id })))}
        {select("Unit secretary", map.unitSecretary, (id) =>
          setMap((m) => ({ ...m, unitSecretary: id })),
        )}
        {CORE_UNIT_TYPES.map((type) =>
          select(`Head of ${label(ORG_UNIT_TYPE_LABELS, type)}`, map.core[type], (id) =>
            setMap((m) => ({ ...m, core: { ...m.core, [type]: id } })),
          ),
        )}
      </div>
      {message && (
        <p role="alert" className="admin-field__error">
          {message}
        </p>
      )}
    </Modal>
  );
}
