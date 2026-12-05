"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Dictionary } from "@/i18n/dictionaries";
import { setGraduationAction } from "./actions";

/** The graduation row of the Studies card. */
export function GraduationForm(props: {
  t: Dictionary["profile"];
  version: number;
  graduatedOn: string | null;
}) {
  const { t } = props;
  const router = useRouter();
  const [date, setDate] = useState(props.graduatedOn ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const send = async (graduatedOn: string | null) => {
    setBusy(true);
    const result = await setGraduationAction({ version: props.version, graduatedOn });
    setBusy(false);
    if (!result.ok) {
      setMessage(result.message === "conflict" ? t.conflict : result.message);
      return;
    }
    setMessage(null);
    router.refresh();
  };

  return (
    <div className="site-profile-row">
      <label htmlFor="profile-graduatedOn">{t.graduationDate}</label>
      <div className="site-profile-stack">
        <input
          id="profile-graduatedOn"
          className="ui-input"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        <div className="site-profile-buttons">
          <button
            className="ui-button"
            type="button"
            disabled={busy || !date}
            onClick={() => void send(date)}
          >
            {t.graduationMark}
          </button>
          {props.graduatedOn && (
            <button
              className="ui-button"
              type="button"
              disabled={busy}
              onClick={() => void send(null)}
            >
              {t.graduationCancel}
            </button>
          )}
        </div>
        {message && (
          <p role="alert" className="ui-message">
            {message}
          </p>
        )}
      </div>
    </div>
  );
}
