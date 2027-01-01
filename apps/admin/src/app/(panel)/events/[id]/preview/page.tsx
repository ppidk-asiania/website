import { notFound, redirect } from "next/navigation";
import { signEventPreview } from "@website/security";
import { AccessMessage } from "@/components/access-message";
import { requireAdminViewer } from "@/server/context";
import { getAdminEnv } from "@/server/env";
import { adminReads } from "@/server/wiring";

export const instant = false;

/** Opens the event on the public site through a signed link, so a draft looks exactly like the real page. */
export default async function EventPreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewer = await requireAdminViewer(`/events/${id}/preview`, "events.read");
  if (typeof viewer === "string") return <AccessMessage reason={viewer} />;
  const event = await adminReads.getEvent(id);
  const { WEB_URL, SESSION_SECRET } = getAdminEnv();
  if (!event || event.deletedAt !== null || !WEB_URL) notFound();
  const token = signEventPreview(event.id, SESSION_SECRET, new Date());
  redirect(`${WEB_URL}/events/${event.slug}?preview=${token}`);
}
