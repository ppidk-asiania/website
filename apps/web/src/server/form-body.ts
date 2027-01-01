import "server-only";
import { readBodyLimited } from "@website/security";

/** Room for the text fields and the form's framing around the file. */
const FORM_OVERHEAD = 64 * 1024;

/** A multipart form with one file of at most `maxFileBytes`, read without buffering more than that. */
export async function readFormLimited(
  request: Request,
  maxFileBytes: number,
): Promise<FormData | "too_large" | "invalid"> {
  const bytes = await readBodyLimited(request, maxFileBytes + FORM_OVERHEAD);
  if (bytes === null) return "too_large";
  try {
    return await new Response(new Uint8Array(bytes), {
      headers: { "content-type": request.headers.get("content-type") ?? "" },
    }).formData();
  } catch {
    return "invalid";
  }
}
