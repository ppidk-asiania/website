"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { UploadBar } from "@website/ui";
import type { Dictionary } from "@/i18n/dictionaries";
import { useUpload } from "@/lib/use-upload";

type Current = {
  main: boolean;
  supporting: boolean;
  version: number;
  review: { state: "ok" | "fix" | "fixed"; note: string } | null;
};
type Text = Dictionary["profile"]["proof"];

/** Admin-style drop zone; once a file exists its preview replaces it and a pencil button swaps the file. */
function FileDrop(props: {
  t: Text;
  src: string | null;
  busy: boolean;
  onFile: (file: File) => void;
}) {
  const { t, src, busy, onFile } = props;
  const input = useRef<HTMLInputElement>(null);
  const [broken, setBroken] = useState(false); // a PDF cannot be drawn as an image
  const pick = () => input.current?.click();
  return (
    <div className="site-dropzone">
      {src ? (
        <a className="site-dropzone__file" href={src} target="_blank" rel="noopener">
          {broken ? (
            <span className="site-dropzone__title">{t.view}</span>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- private file from our own route
            <img src={src} alt="" onError={() => setBroken(true)} />
          )}
        </a>
      ) : (
        <button
          type="button"
          className="site-dropzone__empty"
          disabled={busy}
          onClick={pick}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            const file = event.dataTransfer.files[0];
            if (file) onFile(file);
          }}
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
          <span className="site-dropzone__title">{t.drop}</span>
          <span className="site-dropzone__hint">{t.dropHint}</span>
        </button>
      )}
      {src && (
        <button
          type="button"
          className="site-dropzone__edit"
          aria-label={t.change}
          title={t.change}
          disabled={busy}
          onClick={pick}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
          </svg>
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept="application/pdf,image/jpeg,image/png,image/webp"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onFile(file);
          event.target.value = "";
        }}
      />
    </div>
  );
}

/** The proof rows of the Studies card: a file is sent as soon as it is picked. */
export function StudentProofForm(props: { t: Text; current: Current }) {
  const { t, current } = props;
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const sending = useUpload();

  const upload = async (file: File, kind: "main" | "supporting") => {
    setBusy(true);
    setMessage(null);
    try {
      const response = await sending.send(
        `/api/account/student-proof?file=${kind}${kind === "main" ? "&confirmed=1" : ""}`,
        file,
      );
      const body = response.data as { ok?: boolean; error?: string };
      const refusals: Record<string, string> = {
        main_first: t.mainFirst,
        too_large: t.tooLarge,
        not_file: t.notFile,
      };
      setMessage(body.ok ? t.saved : (refusals[body.error ?? ""] ?? t.failed));
      if (body.ok) router.refresh();
    } catch {
      setMessage(t.failed);
    } finally {
      setBusy(false);
    }
  };

  const src = (kind: "main" | "supporting", exists: boolean) =>
    exists ? `/api/account/student-proof?file=${kind}&v=${current.version}` : null;
  const review =
    current.review &&
    (current.review.state === "ok"
      ? t.ok
      : current.review.state === "fix"
        ? `${t.fix} ${current.review.note}`
        : t.fixed);

  return (
    <div id="student-proof" className="site-proof">
      <div className="site-profile-row">
        <span className="site-profile-label">{t.title}</span>
        <div className="site-profile-stack">
          <FileDrop
            key={`main-${current.version}`}
            t={t}
            src={src("main", current.main)}
            busy={busy}
            onFile={(file) => void upload(file, "main")}
          />
          {review && <small role="status">{review}</small>}
        </div>
      </div>
      {current.main && (
        <div className="site-profile-row">
          <span className="site-profile-label">{t.supporting}</span>
          <div className="site-profile-stack">
            <FileDrop
              key={`supporting-${current.version}`}
              t={t}
              src={src("supporting", current.supporting)}
              busy={busy}
              onFile={(file) => void upload(file, "supporting")}
            />
          </div>
        </div>
      )}
      <UploadBar upload={sending} label={t.uploading} />
      {message && (
        <p role="status" className="ui-message">
          {message}
        </p>
      )}
    </div>
  );
}
