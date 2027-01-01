"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Welcome } from "@website/domain/content";
import { UploadBar } from "@website/ui";
import { saveWelcomeAction } from "@/app/(panel)/public-page/actions";
import { actionMessage } from "@/components/action-message";
import { publicImage, useImageUpload } from "@/components/image-upload";
import { Button } from "@/components/ui/button";
import { PhotoDrop } from "@/components/ui/photo-drop";
import { ToastBanner, useToastMessage } from "@/components/ui/toast";

/** Content of the public home page. Today: the welcome message (sambutan), hidden while its text is empty. */
export function PublicPagePage({ welcome, canEdit }: { welcome: Welcome; canEdit: boolean }) {
  const router = useRouter();
  const toast = useToastMessage();
  const upload = useImageUpload("welcome");
  const [form, setForm] = useState(welcome);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    const result = await saveWelcomeAction(form);
    setBusy(false);
    if (!result.ok) return setMessage(actionMessage(result));
    setMessage(null);
    router.refresh();
    toast.show("Welcome message saved");
  };

  return (
    <div>
      <div className="admin-page-header">
        <div>
          <h1 className="admin-page-header__title">Public Page</h1>
          <p className="admin-page-header__desc">
            What visitors see on the home page. Without a message text, the welcome section is
            hidden; the photo and the name are optional.
          </p>
        </div>
      </div>
      <form
        className="admin-card"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <h2 className="admin-card__title">Welcome message (Sambutan)</h2>
        <fieldset className="admin-form-grid" disabled={!canEdit}>
          <div className="admin-form-grid__full">
            <PhotoDrop
              value={form.photo?.thumbUrl ?? null}
              label="Photo"
              onFile={(file) =>
                void upload.upload(file).then((image) => {
                  const photo = image ? publicImage(image) : null;
                  if (photo) setForm((f) => ({ ...f, photo }));
                })
              }
              onClear={() => setForm({ ...form, photo: null })}
            />
            <UploadBar upload={upload} />
          </div>
          <div className="admin-field admin-form-grid__full">
            <label className="admin-field__label" htmlFor="welcome-name">
              Name
            </label>
            <input
              id="welcome-name"
              className="admin-input"
              maxLength={120}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="admin-field admin-form-grid__full">
            <label className="admin-field__label" htmlFor="welcome-text">
              Message (a blank line starts a new paragraph)
            </label>
            <textarea
              id="welcome-text"
              className="admin-input admin-textarea"
              maxLength={6000}
              value={form.text}
              onChange={(e) => setForm({ ...form, text: e.target.value })}
            />
          </div>
          {(message ?? upload.error) ? (
            <p className="admin-field__error admin-form-grid__full" role="alert">
              {message ?? upload.error}
            </p>
          ) : null}
        </fieldset>
        {canEdit ? (
          <Button type="submit" variant="primary" icon="cloud" disabled={busy || upload.busy}>
            Save
          </Button>
        ) : null}
      </form>
      <ToastBanner message={toast.message} />
    </div>
  );
}
