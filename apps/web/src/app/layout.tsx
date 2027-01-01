import type { Metadata } from "next";
import { Lora, Poppins } from "next/font/google";
import { Suspense, type ReactNode } from "react";
import { PageScrollbar, RouteProgress, SmoothScroll, WebVitals } from "@website/ui";
import "@website/ui/styles.css";
import "./globals.css";
import { PUBLIC_NAME } from "@website/domain/shared";
import { PageViewTracker } from "@/components/page-view-tracker";
import { SiteFooter, SiteHeader } from "@/components/site-frame";
import { currentDictionary, Localized } from "@/i18n/localized";
import { shareCard } from "@/lib/share";
import { getWebEnv } from "@/server/env";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  variable: "--font-poppins",
});

const lora = Lora({ subsets: ["latin"], variable: "--font-lora" });

export async function generateMetadata(): Promise<Metadata> {
  const { description, title } = (await currentDictionary()).t.meta.home;
  const origin = getWebEnv().WEB_URL;
  return {
    metadataBase: origin ? new URL(origin) : null,
    title: { default: title, template: `%s | ${PUBLIC_NAME.short}` },
    description,
    openGraph: shareCard(),
  };
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${poppins.variable} ${lora.variable}`}>
      <body>
        <PageViewTracker />
        <Suspense fallback={null}>
          <RouteProgress />
          <WebVitals />
        </Suspense>
        <PageScrollbar />
        <SmoothScroll />
        <Localized render={(t, language) => <SiteHeader t={t} language={language} />} />
        <Suspense fallback={<main aria-busy="true" />}>{children}</Suspense>
        <Localized render={(t) => <SiteFooter t={t} />} />
      </body>
    </html>
  );
}
