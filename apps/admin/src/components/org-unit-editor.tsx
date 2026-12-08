"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { DragEvent } from "react";
import type { FeaturedImage } from "@website/domain/content";
import {
  CORE_UNIT_TYPES,
  DIVISION_ROLES,
  ORG_UNIT_INPUT_TYPES,
  type OrgUnitType,
  UNIT_ROLES,
} from "@website/domain/organizations";
import {
  lookupUnitAccountAction,
  moveOrgUnitAction,
  saveOrgUnitAction,
} from "@/app/(panel)/organizations/actions";
import { actionMessage } from "@/components/action-message";
import { publicImage, useImageUpload } from "@/components/image-upload";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";
import { Icon } from "@/components/ui/icon";
import { ToastBanner, useToastMessage } from "@/components/ui/toast";
import { label, ORG_UNIT_TYPE_LABELS } from "@/labels";
import { ORG_SUBTITLE } from "./organizations-page";
import { parentChoices, type OrgUnitItem } from "./org-units-model";
import { Select } from "@/components/ui/select";
import { UploadBar } from "@website/ui";

interface MemberRow {
  key: number;
  name: string;
  role: string;
  head: boolean;
  photo: FeaturedImage | null;
  chapterId: string | null;
  userId: string | null;
}
interface DivisionRow {
  key: number;
  name: string;
  members: MemberRow[];
}
type ListId = number | null;

/** A core unit (Sekjen, Bendahara ...) is one seat: just a photo and a name. */
const isCore = (type: OrgUnitType | ""): boolean =>
  (CORE_UNIT_TYPES as readonly string[]).includes(type);

let nextKey = 1;
const newMember = (): MemberRow => ({
  key: nextKey++,
  name: "",
  role: "",
  head: false,
  photo: null,
  chapterId: null,
  userId: null,
});
const toRows = (members: OrgUnitItem["members"]): MemberRow[] =>
  members.map((m) => ({
    ...m,
    chapterId: m.chapterId ?? null,
    userId: m.userId ?? null,
    key: nextKey++,
  }));
const fromRows = (rows: MemberRow[]) =>
  rows.map(({ name, role, head, photo, chapterId, userId }) => ({
    name,
    role,
    head,
    photo,
    chapterId,
    userId,
  }));

function moved<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  if (item !== undefined) next.splice(to, 0, item);
  return next;
}

export function OrgUnitEditor({
  periodId,
  unit,
  units,
}: {
  periodId: string;
  unit: OrgUnitItem | null;
  units: OrgUnitItem[];
}) {
  const router = useRouter();
  const toast = useToastMessage();
  const [name, setName] = useState(unit?.name ?? "");
  const [code, setCode] = useState(unit?.code ?? "");
  const [type, setType] = useState<OrgUnitType | "">(unit?.type ?? "");
  const [parentId, setParentId] = useState(unit?.parentId ?? "");
  const [members, setMembers] = useState<MemberRow[]>(() =>
    unit && isCore(unit.type) && unit.members.length === 0
      ? [newMember()]
      : toRows(unit?.members ?? []),
  );
  const [divisions, setDivisions] = useState<DivisionRow[]>(() =>
    (unit?.divisions ?? []).map((d) => ({
      key: nextKey++,
      name: d.name,
      members: toRows(d.members),
    })),
  );
  const [errors, setErrors] = useState<Readonly<Record<string, string>>>({});
  const [busy, setBusy] = useState(false);
  // a core unit is named by its type (the person is in the card below); every other unit has a name
  const showName = type !== "" && !isCore(type);
  const nameLabel =
    type === "direktorat" ? "Directorate name" : type === "biro" ? "Bureau name" : "Name";
  const namePlaceholder =
    type === "direktorat"
      ? "e.g Direktorat Komunikasi Digital"
      : type === "biro"
        ? "e.g Biro Jaminan Mutu Organisasi"
        : "Unit name";
  const photo = useImageUpload("cabinet");
  const photoInput = useRef<HTMLInputElement>(null);
  const photoFor = useRef<{ list: ListId; index: number } | null>(null);
  const dragged = useRef<{ list: ListId; index: number } | { division: number } | null>(null);
  const backPath = `/organizations/periods/${periodId}`;

  const listOf = (list: ListId) => (list === null ? members : (divisions[list]?.members ?? []));
  const setList = (list: ListId, update: (rows: MemberRow[]) => MemberRow[]) => {
    if (list === null) setMembers(update);
    else
      setDivisions((ds) =>
        ds.map((d, i) => (i === list ? { ...d, members: update(d.members) } : d)),
      );
  };
  const setMember = (list: ListId, index: number, change: Partial<MemberRow>) =>
    setList(list, (rows) => rows.map((m, i) => (i === index ? { ...m, ...change } : m)));

  const dropOn = (target: { list: ListId; index: number } | { division: number }) => {
    const from = dragged.current;
    dragged.current = null;
    if (!from) return;
    if ("division" in from && "division" in target) {
      setDivisions((ds) => moved(ds, from.division, target.division));
    } else if ("list" in from && "list" in target && from.list === target.list) {
      setList(from.list, (rows) => moved(rows, from.index, target.index));
    }
  };
  /** The drag preview is the whole card, not just the handle. */
  const dragCard = (e: DragEvent) => {
    const card = (e.currentTarget as HTMLElement).closest<HTMLElement>(".admin-unit-card");
    if (card) e.dataTransfer.setDragImage(card, 24, 24);
  };
  const dropZone = (target: { list: ListId; index: number } | { division: number }) => ({
    onDragOver: (e: DragEvent) => e.preventDefault(),
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      dropOn(target);
    },
  });

  const save = async () => {
    if (!type) return setErrors({ type: "Choose the unit type." });
    const core = isCore(type);
    const holder = members[0];
    setBusy(true);
    let version = unit?.version ?? null;
    if (unit && (parentId || null) !== unit.parentId) {
      // save never changes the parent: Move does, and rewrites the paths of the units below
      const move = await moveOrgUnitAction({
        id: unit.id,
        version: unit.version,
        parentId: parentId || null,
      });
      if (!move.ok) {
        setBusy(false);
        setErrors(move.fields ?? {});
        return toast.show(actionMessage(move));
      }
      version = move.data.version;
    }
    const result = await saveOrgUnitAction({
      ...(unit ? { id: unit.id } : {}),
      version,
      periodId,
      parentId: parentId || null,
      description: unit?.description ?? "",
      sort: unit?.sort ?? 0,
      active: unit?.active ?? true,
      name: core ? label(ORG_UNIT_TYPE_LABELS, type, "id") : name,
      code,
      type,
      members:
        core && holder?.name.trim()
          ? fromRows([{ ...holder, role: label(ORG_UNIT_TYPE_LABELS, type, "id"), head: true }])
          : core
            ? []
            : fromRows(members),
      divisions: core ? [] : divisions.map((d) => ({ name: d.name, members: fromRows(d.members) })),
    });
    setBusy(false);
    if (!result.ok) {
      setErrors(result.fields ?? {});
      return toast.show(actionMessage(result));
    }
    router.push(backPath);
    router.refresh();
  };

  const memberCard = (m: MemberRow, list: ListId, index: number, simple = false) => {
    const linked = m.userId !== null;
    const link = async (email: string) => {
      if (!email.trim()) return;
      const result = await lookupUnitAccountAction({ email });
      if (!result.ok) return toast.show(actionMessage(result));
      setMember(list, index, result.data);
    };
    const account = (
      <div className="admin-field">
        <label className="admin-field__label" htmlFor={`member-${m.key}-account`}>
          Account e-mail
        </label>
        {linked ? (
          <div className="admin-unit-account">
            <span>Linked account</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setMember(list, index, { userId: null })}
            >
              Unlink
            </Button>
          </div>
        ) : (
          <input
            id={`member-${m.key}-account`}
            type="email"
            className="admin-input"
            placeholder="Fills name and PPI Country"
            onBlur={(e) => void link(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              void link(e.currentTarget.value);
            }}
          />
        )}
      </div>
    );
    return (
      <div
        key={m.key}
        className={`admin-unit-member${list === null ? " admin-unit-card" : ""}${simple ? " admin-unit-member--simple" : ""}`}
        {...dropZone({ list, index })}
      >
        {list === null && !simple ? (
          <span
            className="admin-unit-grip"
            draggable
            onDragStart={(e) => {
              dragged.current = { list, index };
              dragCard(e);
            }}
            aria-label="Drag to reorder"
            title="Drag to reorder"
          >
            <Icon name="gripBold" size={28} />
          </span>
        ) : null}
        <button
          type="button"
          className="admin-unit-photo"
          aria-label={m.photo ? `Change the photo of ${m.name || "this member"}` : "Add a photo"}
          disabled={photo.busy}
          onClick={() => {
            photoFor.current = { list, index };
            photoInput.current?.click();
          }}
          onDragStart={(e) => e.preventDefault()}
        >
          {m.photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- Storage thumbnail (WebP)
            <img src={m.photo.thumbUrl} alt="" width={80} height={80} loading="lazy" />
          ) : (
            <Icon name="user" size={32} />
          )}
        </button>
        {account}
        <div className="admin-field">
          <label className="admin-field__label" htmlFor={`member-${m.key}-name`}>
            Name *
          </label>
          <input
            id={`member-${m.key}-name`}
            required
            className="admin-input"
            placeholder="Name"
            readOnly={linked}
            value={m.name}
            onChange={(e) => setMember(list, index, { name: e.target.value })}
          />
          <FieldError id={`member-${m.key}-name-error`} />
        </div>
        {simple ? null : (
          <>
            <div className="admin-field">
              <label className="admin-field__label" htmlFor={`member-${m.key}-role`}>
                Role *
              </label>
              <Select
                id={`member-${m.key}-role`}
                required
                className="admin-select"
                value={
                  (list === null ? UNIT_ROLES : DIVISION_ROLES).some((r) => r === m.role)
                    ? m.role
                    : ""
                }
                onChange={(e) =>
                  setMember(list, index, {
                    role: e.target.value,
                    head: e.target.value === "Kepala",
                  })
                }
              >
                <option value="" disabled>
                  Select...
                </option>
                {(list === null ? UNIT_ROLES : DIVISION_ROLES).map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </Select>
              <FieldError id={`member-${m.key}-role-error`} />
            </div>
            <Button
              variant="danger"
              size="sm"
              icon="trash"
              onClick={() => setList(list, (rows) => rows.filter((_, i) => i !== index))}
            >
              Delete
            </Button>
          </>
        )}
      </div>
    );
  };

  return (
    <div>
      <div className="admin-page-header admin-unit-header">
        <div>
          <h1 className="admin-page-header__title">
            Organizations &gt; Period &gt; Structure &gt; {unit ? "Edit Unit" : "Create Unit"}
          </h1>
          <p className="admin-page-header__desc">{ORG_SUBTITLE}</p>
        </div>
      </div>

      <div className="admin-unit-fields">
        <div className="admin-field">
          <label className="admin-field__label" htmlFor="unit-type">
            Type *
          </label>
          <Select
            id="unit-type"
            required
            className="admin-select"
            value={type}
            onChange={(e) => {
              const next = e.target.value as OrgUnitType;
              setType(next);
              if (isCore(next) && members.length === 0) setMembers([newMember()]);
            }}
            aria-invalid={errors["type"] ? true : undefined}
            aria-describedby="unit-type-error"
          >
            <option value="" disabled>
              Select...
            </option>
            {ORG_UNIT_INPUT_TYPES.map((t) => (
              <option key={t} value={t}>
                {label(ORG_UNIT_TYPE_LABELS, t, "id")}
              </option>
            ))}
          </Select>
          <FieldError id="unit-type-error" message={errors["type"]} />
        </div>
        <div className="admin-field">
          <label className="admin-field__label" htmlFor="unit-parent">
            Reports to
          </label>
          <Select
            id="unit-parent"
            className="admin-select"
            value={parentId}
            onChange={(e) => setParentId(e.target.value)}
          >
            <option value="">None (top unit)</option>
            {parentChoices(units, unit).map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="admin-field">
          <label className="admin-field__label" htmlFor="unit-code">
            Code *
          </label>
          <input
            id="unit-code"
            required
            className="admin-input"
            placeholder="e.g Koor"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            aria-invalid={errors["code"] ? true : undefined}
            aria-describedby="unit-code-error"
          />
          <FieldError id="unit-code-error" message={errors["code"]} />
        </div>
        {showName ? (
          <div className="admin-field">
            <label className="admin-field__label" htmlFor="unit-name">
              {nameLabel} *
            </label>
            <input
              id="unit-name"
              required
              className="admin-input"
              placeholder={namePlaceholder}
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={errors["name"] ? true : undefined}
              aria-describedby="unit-name-error"
            />
            <FieldError id="unit-name-error" message={errors["name"]} />
          </div>
        ) : null}
      </div>

      {isCore(type) && members[0] ? (
        <section className="admin-unit-section">
          {memberCard(members[0], null, 0, true)}
          <FieldError id="unit-members-error" message={errors["members"]} />
        </section>
      ) : null}

      {type === "direktorat" || type === "biro" ? (
        <>
          <section className="admin-unit-section">
            <div className="admin-unit-section__head">
              <div>
                <h2 className="admin-unit-section__title">Core Members</h2>
                <p className="admin-unit-section__desc">
                  Heads of unit and members without divisions
                </p>
              </div>
              <Button
                variant="primary"
                size="sm"
                icon="plus"
                onClick={() => setMembers((rows) => [...rows, newMember()])}
              >
                Add New Member
              </Button>
            </div>
            {members.length === 0 ? (
              <p className="admin-unit-empty">There are no members of the unit yet.</p>
            ) : (
              members.map((m, i) => memberCard(m, null, i))
            )}
            <FieldError id="unit-members-error" message={errors["members"]} />
          </section>

          <section className="admin-unit-section">
            <div className="admin-unit-section__head">
              <div>
                <h2 className="admin-unit-section__title">Divisions</h2>
                <p className="admin-unit-section__desc">Add a division if the unit has division</p>
              </div>
              <Button
                variant="primary"
                size="sm"
                icon="plus"
                onClick={() =>
                  setDivisions((ds) => [...ds, { key: nextKey++, name: "", members: [] }])
                }
              >
                Add New Division
              </Button>
            </div>
            {divisions.length === 0 ? (
              <p className="admin-unit-empty">
                There are no divisions. Click &quot;Add New Division&quot; if this unit has a
                division.
              </p>
            ) : (
              divisions.map((d, di) => (
                <div
                  key={d.key}
                  className="admin-unit-card admin-unit-division"
                  {...dropZone({ division: di })}
                >
                  <span
                    className="admin-unit-grip"
                    draggable
                    onDragStart={(e) => {
                      dragged.current = { division: di };
                      dragCard(e);
                    }}
                    aria-label="Drag to reorder"
                    title="Drag to reorder"
                  >
                    <Icon name="gripBold" size={28} />
                  </span>
                  <div className="admin-unit-division__body">
                    <div className="admin-unit-division__name">
                      <div className="admin-field">
                        <label className="admin-field__label" htmlFor={`division-${d.key}`}>
                          Division Name *
                        </label>
                        <input
                          id={`division-${d.key}`}
                          required
                          className="admin-input"
                          placeholder="Division Name"
                          value={d.name}
                          onChange={(e) =>
                            setDivisions((ds) =>
                              ds.map((x, i) => (i === di ? { ...x, name: e.target.value } : x)),
                            )
                          }
                        />
                        <FieldError id={`division-${d.key}-error`} />
                      </div>
                      <Button
                        variant="danger"
                        size="sm"
                        icon="trash"
                        onClick={() => setDivisions((ds) => ds.filter((_, i) => i !== di))}
                      >
                        Delete Division
                      </Button>
                    </div>
                    {d.members.length === 0 ? (
                      <p className="admin-unit-empty">There are no members in this division yet.</p>
                    ) : (
                      d.members.map((m, mi) => memberCard(m, di, mi))
                    )}
                    <button
                      type="button"
                      className="admin-unit-add"
                      onClick={() => setList(di, (rows) => [...rows, newMember()])}
                    >
                      <Icon name="plus" size={16} /> Add New Member
                    </button>
                  </div>
                </div>
              ))
            )}
            <FieldError id="unit-divisions-error" message={errors["divisions"]} />
          </section>
        </>
      ) : null}

      <input
        ref={photoInput}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          const target = photoFor.current;
          e.target.value = "";
          if (!file || !target) return;
          void photo.upload(file).then((image) => {
            const uploaded = image ? publicImage(image) : null;
            if (uploaded && listOf(target.list)[target.index]) {
              setMember(target.list, target.index, { photo: uploaded });
            }
          });
        }}
      />
      <UploadBar upload={photo} />
      <FieldError id="unit-photo-error" message={photo.error ?? undefined} />

      <div className="admin-unit-footer">
        <Button variant="outline" size="sm" icon="chevronLeft" href={backPath}>
          Back
        </Button>
        <Button
          variant="outline"
          size="sm"
          icon="cloud"
          disabled={busy || photo.busy}
          onClick={() => save()}
        >
          Save
        </Button>
      </div>
      <ToastBanner message={toast.message} />
    </div>
  );
}
