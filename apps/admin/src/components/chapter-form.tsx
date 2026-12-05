"use client";

import { useRef, useState, type InputHTMLAttributes } from "react";
import type { FeaturedImage } from "@website/domain/content";
import { CountryMap, UploadBar } from "@website/ui";
import {
  CHAPTER_RISKS,
  EVENT_FEED_TYPES,
  chapterRegion,
  type ChapterRisk,
  type EventFeedType,
  type SocialLink,
} from "@website/domain/organizations";
import { saveChapterAction, setChapterActiveAction } from "@/app/(panel)/organizations/actions";
import { actionMessage } from "@/components/action-message";
import { publicImage, useImageUpload } from "@/components/image-upload";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { CHAPTER_REGION_LABELS, CHAPTER_RISK_LABELS, label } from "@/labels";
import type { ChapterItem } from "./chapters-model";
import { Select } from "@/components/ui/select";

interface Form {
  name: string;
  countryCode: string;
  timezone: string;
  logo: FeaturedImage | null;
  scenery: FeaturedImage | null;
  contactName: string;
  contactPublic: string;
  description: string;
  role: string;
  phone: string;
  website: string;
  email: string;
  instagram: string;
  facebook: string;
  x: string;
  youtube: string;
  linkedin: string;
  socials: SocialLink[];
  slug: string;
  memberCount: string;
  conditions: string;
  risk: ChapterRisk;
  active: boolean;
  eventsFeedUrl: string;
  eventsFeedType: EventFeedType;
}

const FEED_TYPE_LABELS: Record<EventFeedType, string> = {
  ics: "Calendar feed (.ics)",
  "next-page": "PPI Tiongkok events page",
};

const TIMEZONES = Intl.supportedValuesOf("timeZone");
const MAX_LINKS = 2;

/** One image as the album does it: a dropzone while empty, a removable tile once filled. */
function ImageField(props: {
  label: string;
  noun: string;
  upload: ReturnType<typeof useImageUpload>;
  value: FeaturedImage | null;
  disabled?: boolean | undefined;
  error?: string | undefined;
  onChange: (image: FeaturedImage | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const pick = (file: File | undefined) => {
    if (!file || props.disabled) return;
    void props.upload.upload(file).then((image) => {
      const uploaded = image ? publicImage(image) : null;
      if (uploaded) props.onChange(uploaded);
    });
  };
  return (
    <div className="admin-field admin-form-grid__full admin-image-field">
      <span className="admin-field__label">{props.label}</span>
      {props.value ? (
        <div className="admin-gallery-grid">
          <div className="admin-gallery-tile">
            <button
              type="button"
              className="admin-pick"
              aria-label={`Replace ${props.noun}`}
              disabled={props.disabled}
              onClick={() => input.current?.click()}
            />
            {/* eslint-disable-next-line @next/next/no-img-element -- Storage thumbnail (WebP) */}
            <img src={props.value.thumbUrl} alt="" className="admin-gallery-tile__img" />
            {!props.disabled && (
              <button
                type="button"
                className="admin-gallery-tile__clear"
                aria-label={`Remove ${props.noun}`}
                onClick={() => props.onChange(null)}
              >
                <Icon name="x" size={14} />
              </button>
            )}
          </div>
        </div>
      ) : (
        <div
          className="admin-dropzone"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            pick(e.dataTransfer.files[0]);
          }}
        >
          <button
            type="button"
            className="admin-pick"
            aria-label={`Upload ${props.noun}`}
            disabled={props.disabled}
            onClick={() => input.current?.click()}
          />
          <Icon name="upload" size={34} />
          <span className="admin-dropzone__title">
            Drag &amp; drop the {props.noun} or click to browse
          </span>
          <span className="admin-card__subtitle">
            JPEG, PNG or WebP • Converted to WebP • Max 5MB
          </span>
        </div>
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        style={{ display: "none" }}
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <UploadBar upload={props.upload} />
      <FieldError id={`chapter-${props.noun}-error`} message={props.upload.error ?? props.error} />
    </div>
  );
}

const fromChapter = (c: ChapterItem | null): Form => ({
  name: c?.name ?? "",
  countryCode: c?.countryCode ?? "",
  timezone: c?.timezone ?? "",
  logo: c?.logo ?? null,
  scenery: c?.scenery ?? null,
  contactName: c?.contactName ?? "",
  contactPublic: c?.contactPublic ?? "",
  description: c?.description ?? "",
  role: c?.role ?? "",
  phone: c?.phone ?? "",
  website: c?.website ?? "",
  email: c?.email ?? "",
  instagram: c?.instagram ?? "",
  facebook: c?.facebook ?? "",
  x: c?.x ?? "",
  youtube: c?.youtube ?? "",
  linkedin: c?.linkedin ?? "",
  socials: c?.socials ?? [],
  slug: c?.slug ?? "",
  memberCount: String(c?.memberCount ?? 0),
  conditions: c?.conditions.join("\n") ?? "",
  risk: c?.risk ?? "none",
  active: c?.active ?? true,
  eventsFeedUrl: c?.eventsFeedUrl ?? "",
  eventsFeedType: c?.eventsFeedType ?? "ics",
});

export function ChapterForm(props: {
  chapter: ChapterItem | null;
  contactOnly?: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [form, setForm] = useState<Form>(() => fromChapter(props.chapter));
  const [errors, setErrors] = useState<Readonly<Record<string, string>>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const logo = useImageUpload("logo");
  const scenery = useImageUpload("scenery");

  const set = <K extends keyof Form>(key: K, value: Form[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const field = (
    key: keyof Form,
    label: string,
    hint?: string,
    type = "text",
    board = false,
    rules: InputHTMLAttributes<HTMLInputElement> = {},
  ) => (
    <div className="admin-field">
      <label className="admin-field__label" htmlFor={`chapter-${key}`}>
        {label}
      </label>
      <input
        id={`chapter-${key}`}
        className="admin-input"
        type={type}
        {...rules}
        disabled={board && props.contactOnly}
        value={form[key] as string}
        onChange={(e) => set(key, e.target.value as never)}
        aria-invalid={errors[key] ? true : undefined}
        aria-describedby={`chapter-${key}-error`}
      />
      <FieldError id={`chapter-${key}-error`} message={errors[key]} hint={hint} />
    </div>
  );

  const save = async () => {
    setBusy(true);
    const { active, memberCount, conditions, ...fields } = form;
    const result = await saveChapterAction({
      ...(props.chapter ? { id: props.chapter.id } : {}),
      version: props.chapter?.version ?? null,
      ...fields,
      memberCount: Number(memberCount),
      conditions: conditions
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
    });
    if (!result.ok) {
      setBusy(false);
      setErrors(result.fields ?? {});
      setMessage(actionMessage(result));
      return;
    }
    if (active !== (props.chapter?.active ?? true)) {
      const status = await setChapterActiveAction({
        id: props.chapter?.id ?? result.data.id,
        version: result.data.version,
        active,
      });
      if (!status.ok) {
        setBusy(false);
        setMessage(actionMessage(status));
        return;
      }
    }
    setBusy(false);
    props.onSaved(props.chapter ? "Chapter saved" : "Chapter added");
  };

  return (
    <Modal
      asForm
      open
      title={props.chapter ? "Edit PPI" : "Create PPI"}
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
            disabled={busy || logo.busy || scenery.busy}
            onClick={() => save()}
          >
            Save
          </Button>
        </div>
      }
    >
      <div className="admin-form-grid">
        {field("name", "Name *", "e.g. PPI Jepang", "text", true, { required: true })}
        {field("countryCode", "Country *", "2-letter ISO code, e.g. JP", "text", true, {
          required: true,
          pattern: "[A-Za-z]{2}",
          title: "A 2-letter country code, e.g. JP",
        })}
        <ImageField
          label="Logo"
          noun="logo"
          upload={logo}
          value={form.logo}
          disabled={props.contactOnly}
          error={errors["logo"]}
          onChange={(image) => set("logo", image)}
        />
        <div className="admin-field admin-form-grid__full">
          <span className="admin-field__label">Map pin *</span>
          <div className="admin-country-map">
            <CountryMap
              locale="en"
              labels={{
                map: "Choose the PPI's country",
                zoomIn: "Zoom in",
                zoomOut: "Zoom out",
                reset: "Reset map",
              }}
              marked={[]}
              selected={form.countryCode.toUpperCase() || null}
              focus={props.chapter?.countryCode ?? null}
              onSelect={(code) => {
                if (!props.contactOnly) set("countryCode", code);
              }}
            />
          </div>
          <FieldError
            id="chapter-map-error"
            hint={`Click the country to pin the PPI there (sets Country). Region, automatic: ${label(CHAPTER_REGION_LABELS, chapterRegion(form.countryCode.toUpperCase()))}`}
          />
        </div>
        <div className="admin-field">
          <label className="admin-field__label" htmlFor="chapter-timezone">
            Time zone *
          </label>
          <Select
            id="chapter-timezone"
            className="admin-select"
            required
            disabled={props.contactOnly}
            value={form.timezone}
            onChange={(e) => set("timezone", e.target.value)}
            aria-invalid={errors["timezone"] ? true : undefined}
            aria-describedby="chapter-timezone-error"
          >
            <option value="">Select a time zone</option>
            {(TIMEZONES.includes(form.timezone) || !form.timezone
              ? TIMEZONES
              : [form.timezone, ...TIMEZONES]
            ).map((zone) => (
              <option key={zone} value={zone}>
                {zone}
              </option>
            ))}
          </Select>
          <FieldError id="chapter-timezone-error" message={errors["timezone"]} />
        </div>
        {field("memberCount", "Members", "Registered members", "number", true, { min: 0 })}
        <div className="admin-field">
          <label className="admin-field__label" htmlFor="chapter-active">
            Status
          </label>
          <Select
            id="chapter-active"
            className="admin-select"
            disabled={props.contactOnly}
            value={form.active ? "active" : "inactive"}
            onChange={(e) => set("active", e.target.value === "active")}
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive (hidden from the map)</option>
          </Select>
        </div>
        <div className="admin-field">
          <label className="admin-field__label" htmlFor="chapter-risk">
            Risk
          </label>
          <Select
            id="chapter-risk"
            className="admin-select"
            disabled={props.contactOnly}
            value={form.risk}
            onChange={(e) => set("risk", e.target.value as ChapterRisk)}
          >
            {CHAPTER_RISKS.map((risk) => (
              <option key={risk} value={risk}>
                {label(CHAPTER_RISK_LABELS, risk)}
              </option>
            ))}
          </Select>
        </div>
        <div className="admin-field admin-form-grid__full">
          <label className="admin-field__label" htmlFor="chapter-conditions">
            Conditions
          </label>
          <textarea
            id="chapter-conditions"
            className="admin-input admin-textarea"
            rows={3}
            disabled={props.contactOnly}
            placeholder="Belum ada pengurus inti yang tercatat"
            value={form.conditions}
            onChange={(e) => set("conditions", e.target.value)}
            aria-describedby="chapter-conditions-error"
          />
          <FieldError
            id="chapter-conditions-error"
            message={errors["conditions"]}
            hint="One per line, at most 5"
          />
        </div>
        {field("contactName", "Contact person", "Shown publicly")}
        {field("contactPublic", "Public contact", "E-mail or phone the contact allows to publish")}
        {field("role", "Role", "e.g. Ketua — shown with the contact person")}
        {field("phone", "Phone", "+64 …", "tel")}
        <ImageField
          label="Scenery image"
          noun="scenery image"
          upload={scenery}
          value={form.scenery}
          disabled={props.contactOnly}
          error={errors["scenery"]}
          onChange={(image) => set("scenery", image)}
        />
        <div className="admin-field admin-form-grid__full">
          <label className="admin-field__label" htmlFor="chapter-description">
            Description
          </label>
          <textarea
            id="chapter-description"
            className="admin-input admin-textarea"
            rows={4}
            placeholder="About the PPI chapter, shown on its public page"
            value={form.description}
            onChange={(e) => set("description", e.target.value)}
            aria-describedby="chapter-description-error"
          />
          <FieldError
            id="chapter-description-error"
            message={errors["description"]}
            hint="Shown on the chapter card on the map page"
          />
        </div>
        {field(
          "eventsFeedUrl",
          "Events feed",
          props.chapter?.feedStatus ??
            "Public https address, imported once a day into the public events page",
          "url",
          true,
        )}
        <div className="admin-field">
          <label className="admin-field__label" htmlFor="chapter-eventsFeedType">
            Feed type
          </label>
          <Select
            id="chapter-eventsFeedType"
            className="admin-select"
            disabled={props.contactOnly}
            value={form.eventsFeedType}
            onChange={(e) => set("eventsFeedType", e.target.value as EventFeedType)}
          >
            {EVENT_FEED_TYPES.map((type) => (
              <option key={type} value={type}>
                {FEED_TYPE_LABELS[type]}
              </option>
            ))}
          </Select>
          <FieldError id="chapter-eventsFeedType-error" message={errors["eventsFeedType"]} />
        </div>
        {field("website", "Website", "https://…", "url")}
        {field("email", "E-mail", undefined, "email")}
        {field("instagram", "Instagram", "@handle")}
        {field("facebook", "Facebook", "https://…", "url")}
        {field("x", "X", "https://…", "url")}
        {field("youtube", "YouTube", "https://…", "url")}
        {field("linkedin", "LinkedIn", "https://…", "url")}

        <div className="admin-field admin-form-grid__full">
          <span className="admin-field__label">Other links (max 2)</span>
          {form.socials.map((link, i) => (
            <div key={i} className="admin-field__row">
              <input
                className="admin-input"
                aria-label={`Link ${i + 1} label`}
                placeholder="YouTube"
                value={link.label}
                onChange={(e) =>
                  set(
                    "socials",
                    form.socials.map((s, j) => (j === i ? { ...s, label: e.target.value } : s)),
                  )
                }
              />
              <input
                className="admin-input"
                aria-label={`Link ${i + 1} URL`}
                placeholder="https://…"
                value={link.url}
                onChange={(e) =>
                  set(
                    "socials",
                    form.socials.map((s, j) => (j === i ? { ...s, url: e.target.value } : s)),
                  )
                }
              />
              <Button
                variant="ghost"
                size="icon"
                icon="x"
                aria-label={`Remove link ${i + 1}`}
                onClick={() =>
                  set(
                    "socials",
                    form.socials.filter((_, j) => j !== i),
                  )
                }
              />
            </div>
          ))}
          {form.socials.length < MAX_LINKS && (
            <Button
              variant="primary"
              size="sm"
              icon="plus"
              onClick={() => set("socials", [...form.socials, { label: "", url: "" }])}
            >
              Add link
            </Button>
          )}
          <FieldError id="chapter-socials-error" message={errors["socials"]} />
        </div>
      </div>
      {message && (
        <p role="alert" className="admin-field__error">
          {message}
        </p>
      )}
    </Modal>
  );
}
