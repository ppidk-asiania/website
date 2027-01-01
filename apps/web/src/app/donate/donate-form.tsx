"use client";

import { useState, type FormEvent } from "react";
import { UploadBar } from "@website/ui";
import { useUpload } from "@/lib/use-upload";

interface Labels {
  channel: string;
  amount: string;
  message: string;
  showName: string;
  proof: string;
  send: string;
  sent: string;
  failed: string;
  uploading: string;
}

/** Sends the amount, an optional message and the proof file; the donation then waits for a treasurer. */
export function DonateForm(props: {
  channels: { id: string; label: string; currency: string }[];
  labels: Labels;
}) {
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<"idle" | "sent" | "failed">("idle");
  const sending = useUpload();

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("proof");
    if (!(file instanceof File) || file.size === 0) return setState("failed");
    const formElement = event.currentTarget;
    setBusy(true);
    setState("idle");
    try {
      const response = await sending.send("/api/donations", form);
      setState(response.ok ? "sent" : "failed");
      if (response.ok) formElement.reset();
    } catch {
      setState("failed");
    } finally {
      setBusy(false);
    }
  };

  const { labels } = props;
  return (
    <form className="ui-form site-form" onSubmit={(event) => void send(event)}>
      <div className="ui-field">
        <label htmlFor="donation-channel">{labels.channel}</label>
        <select id="donation-channel" className="ui-input" name="channel" required>
          {props.channels.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label} ({c.currency})
            </option>
          ))}
        </select>
      </div>
      <div className="ui-field">
        <label htmlFor="donation-amount">{labels.amount}</label>
        <input
          id="donation-amount"
          className="ui-input"
          name="amount"
          inputMode="decimal"
          required
        />
      </div>
      <div className="ui-field">
        <label htmlFor="donation-message">{labels.message}</label>
        <textarea
          id="donation-message"
          className="ui-input"
          name="message"
          maxLength={300}
          rows={4}
        />
      </div>
      <label className="site-choice">
        <input type="checkbox" name="name" value="1" /> {labels.showName}
      </label>
      <div className="ui-field">
        <label htmlFor="donation-proof">{labels.proof}</label>
        <input
          id="donation-proof"
          className="ui-input"
          name="proof"
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          required
        />
      </div>
      <UploadBar upload={sending} label={labels.uploading} />
      <button type="submit" className="ui-button" disabled={busy}>
        {labels.send}
      </button>
      {state === "sent" && (
        <p role="status" className="site-notice">
          {labels.sent}
        </p>
      )}
      {state === "failed" && (
        <p role="alert" className="ui-message">
          {labels.failed}
        </p>
      )}
    </form>
  );
}
