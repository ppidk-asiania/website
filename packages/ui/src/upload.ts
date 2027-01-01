/**
 * POST a file and report how much is sent (0–1). `fetch` cannot report upload progress, so this
 * uses XMLHttpRequest. Resolves "cancelled" when `signal` aborts; rejects on a network error.
 */
export function sendWithProgress(
  url: string,
  body: Blob | FormData | string,
  options: {
    /** Leave out for a form: the browser adds its own, with the boundary. */
    contentType?: string;
    headers?: Record<string, string>;
    onProgress: (sent: number) => void;
    signal?: AbortSignal | undefined;
  },
): Promise<{ ok: boolean; status: number; data: unknown } | "cancelled"> {
  const { onProgress, signal } = options;
  if (signal?.aborted) return Promise.resolve("cancelled");
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    if (options.contentType) xhr.setRequestHeader("content-type", options.contentType);
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      xhr.setRequestHeader(name, value);
    }
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    };
    xhr.onload = () => {
      let data: unknown = {};
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        // Not JSON (e.g. a proxy error page): the status still says it failed.
      }
      resolve({ ok: xhr.status >= 200 && xhr.status < 300, status: xhr.status, data });
    };
    xhr.onerror = () => reject(new Error("Upload failed"));
    xhr.onabort = () => resolve("cancelled");
    signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(body);
  });
}
