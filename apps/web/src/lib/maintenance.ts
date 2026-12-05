import { staticPage } from "@website/security";

export const MAINTENANCE_RETRY_AFTER_SECONDS = 3600;

/** Printed QR codes (`/verify`), images (`/files`), uptime checks and sign-in keep working. */
export const isMaintenanceExempt = (path: string): boolean =>
  path === "/health" ||
  path === "/verify" ||
  path.startsWith("/verify/") ||
  path.startsWith("/files/") ||
  path === "/api/session" ||
  path.startsWith("/api/session/");

const PAGE = staticPage({
  lang: "id",
  title: "PPIDK Asiania",
  art: `<path class="fill" d="M80 20l52 88H28z"/><path d="M80 52v26M80 92v1"/>`,
  body: `<p class="eyebrow">503</p><h1>Sedang dalam pemeliharaan</h1><p>Situs akan kembali sebentar lagi. Terima kasih atas kesabaran Anda.</p>
<h2 lang="en">Down for maintenance</h2><p lang="en">We will be back shortly. Thank you for your patience.</p>`,
});

/** A static answer: no database, no cookies, no layout. */
export function maintenanceResponse(path: string): Response {
  const headers = {
    "Retry-After": String(MAINTENANCE_RETRY_AFTER_SECONDS),
    "Cache-Control": "no-store",
  };
  return path.startsWith("/api/")
    ? Response.json({ error: "maintenance" }, { status: 503, headers })
    : new Response(PAGE, {
        status: 503,
        headers: { ...headers, "Content-Type": "text/html; charset=utf-8" },
      });
}
