import type { Metadata } from "next";
import { PUBLIC_NAME } from "@website/domain/shared";

/**
 * The card WhatsApp, LINE, Facebook and X show for a link: the page's own image, else the general one.
 * Next.js replaces a parent's `openGraph` as a whole, so every page that sets it starts from this one. Title
 * and description come from the page's own metadata.
 */
export function shareCard(image?: { readonly url: string } | null): Metadata["openGraph"] {
  return {
    siteName: PUBLIC_NAME.short,
    type: "website",
    images: image ? [image.url] : [{ url: "/share.png", width: 1200, height: 630 }],
  };
}
