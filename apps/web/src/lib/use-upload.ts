"use client";

import { useCallback, useState } from "react";
import { sendWithProgress } from "@website/ui";

/** Sends one file, or a form with a file, as the request body and tracks how much is sent, for `<UploadBar>`. */
export function useUpload() {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);

  const send = useCallback(
    async (
      url: string,
      body: Blob | FormData,
      options: { contentType?: string; headers?: Record<string, string> } = {},
    ) => {
      setProgress(0);
      setBusy(true);
      try {
        const result = await sendWithProgress(url, body, {
          // a form sets its own content type, with the boundary between its fields
          ...(body instanceof FormData
            ? {}
            : { contentType: options.contentType ?? (body.type || "application/octet-stream") }),
          headers: options.headers ?? {},
          onProgress: setProgress,
        });
        // without a signal nothing cancels it; the branch only satisfies the type
        return result === "cancelled" ? { ok: false, status: 0, data: {} } : result;
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  return { send, busy, progress };
}
