import { cacheLife } from "next/cache";
import { connection } from "next/server";
import { Suspense } from "react";
import { PUBLIC_NAME } from "@website/domain/shared";
import { canAccessAdmin } from "@website/permissions";
import { initials } from "@website/ui";
import type { Dictionary, Language } from "@/i18n/dictionaries";
import { LEGAL_VERSION } from "@/i18n/dictionaries";
import { activeChapters } from "@/server/chapters";
import { getAppUrls } from "@/server/env";
import { getSignedInUser, logger, users } from "@/server/session";
import { FooterHeight } from "./footer-height";
import { HeaderScroll } from "./header-scroll";
import { AccountFallback, LoginChip, SiteAccount } from "./site-account";
import { PPIDK_SOCIALS, SocialLinks } from "./social-links";
import { LanguageSwitch } from "./language-switch";
import { SiteNav } from "./site-nav";

const ADDRESS =
  "Perkumpulan Pelajar Indonesia Sedunia Jalan Kirai 07, RT 002/RW 001 Cipete Utara, Kebayoran Baru Kota Administrasi Jakarta Selatan Daerah Khusus Ibukota Jakarta 12150";
const COMMUNITY_LIMIT = 5; // the footer shows the first few chapters; /map lists them all

function Logo({ t }: { t: Dictionary }) {
  return (
    <a href="/" className="site-logo-link">
      {/* eslint-disable-next-line @next/next/no-img-element -- same static file as the admin logo */}
      <img
        className="site-logo-mark"
        src="/logo.webp"
        alt={t.siteName}
        width={3286}
        height={1024}
      />
    </a>
  );
}

export function SiteHeader({ t, language }: { t: Dictionary; language: Language }) {
  const links = [
    ["/about", t.nav.about],
    ["/events", t.nav.events],
    ["/gallery", t.nav.gallery],
    ["/news", t.nav.news],
  ] as const;
  const moreLinks = [
    ["/map", t.nav.map],
    ["/universities", t.footer.universities],
    ["/opportunities", t.footer.opportunities],
    ["/sponsorship", t.footer.sponsorship],
    ["/donate", t.footer.donate],
    ["/inventory", t.footer.inventory],
  ] as const;
  const storeUrl = getAppUrls().STORE_URL;
  return (
    <header className="site-header">
      <HeaderScroll />
      <div className="site-frame__inner site-header__inner">
        <Logo t={t} />
        <SiteNav
          label={t.nav.label}
          menu={t.nav.menu}
          more={t.nav.more}
          links={links}
          moreLinks={moreLinks}
          store={storeUrl ? [storeUrl, t.footer.store] : null}
          home={["/", t.nav.home]}
        />
        <LanguageSwitch current={language} label={t.nav.language} />
        <Suspense fallback={<AccountFallback t={t.account} />}>
          <HeaderAccount t={t} />
        </Suspense>
      </div>
    </header>
  );
}

async function HeaderAccount({ t }: { t: Dictionary }) {
  const user = await getSignedInUser();
  if (!user) return <LoginChip t={t.account} forget />;
  const name = user.name ?? user.email ?? t.account.menu;
  const principal = await users().findPrincipalByUid(user.uid);
  const adminUrl = principal && canAccessAdmin(principal) ? (getAppUrls().ADMIN_URL ?? null) : null;
  return (
    <SiteAccount
      name={name}
      initials={initials(name)}
      picture={user.picture ?? null}
      email={user.email ?? null}
      adminUrl={adminUrl}
      t={t.account}
    />
  );
}

// eslint-disable-next-line @typescript-eslint/require-await -- "use cache" functions must be async
async function CopyrightYear() {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}

/** The chapters' own websites (PPI Country database), loaded at request time like the home page's chapters. */
async function CommunityLinks() {
  await connection();
  const chapters = await activeChapters().catch((error: unknown) => {
    logger().error("footer_chapters_failed", { error: String(error) });
    return [];
  });
  return chapters
    .flatMap(({ slug, name, website }) => (website ? [{ slug, name, website }] : []))
    .slice(0, COMMUNITY_LIMIT)
    .map(({ slug, name, website }) => (
      <li key={slug}>
        <a href={website} target="_blank" rel="noopener noreferrer">
          {name}
        </a>
      </li>
    ));
}

export function SiteFooter({ t }: { t: Dictionary }) {
  const explore = [
    ["/", t.nav.home],
    ["/about", t.nav.about],
    ["/events", t.nav.events],
    ["/gallery", t.nav.gallery],
    ["/news", t.nav.news],
    ["/map", t.nav.map],
    ["/universities", t.footer.universities],
    ["/documents", t.footer.documents],
  ] as const;
  const storeUrl = getAppUrls().STORE_URL;
  return (
    <footer className="site-footer">
      <FooterHeight />
      <div className="site-frame__inner site-footer__main">
        <div className="site-footer__brand">
          <Logo t={t} />
          <address className="site-footer__address">{ADDRESS}</address>
          <SocialLinks
            className="site-footer__social"
            label={t.footer.social}
            hrefs={PPIDK_SOCIALS}
          />
        </div>
        <nav aria-label={t.footer.explore}>
          <h2 className="site-footer__heading">{t.footer.explore}</h2>
          <ul className="site-footer__list">
            {explore.map(([href, text]) => (
              <li key={href}>
                <a href={href}>{text}</a>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label={t.footer.services}>
          <h2 className="site-footer__heading">{t.footer.services}</h2>
          <ul className="site-footer__list">
            <li>
              <a href={storeUrl ?? "#"}>{t.footer.store}</a>
            </li>
            <li>
              <a href="/sponsorship">{t.footer.sponsorship}</a>
            </li>
            <li>
              <a href="/donate">{t.footer.donate}</a>
            </li>
            <li>
              <a href="/inventory">{t.footer.inventory}</a>
            </li>
            <li>
              <a href="/opportunities">{t.footer.opportunities}</a>
            </li>
          </ul>
        </nav>
        <nav aria-label={t.footer.community}>
          <h2 className="site-footer__heading">{t.footer.community}</h2>
          <ul className="site-footer__list">
            <Suspense fallback={null}>
              <CommunityLinks />
            </Suspense>
          </ul>
        </nav>
      </div>
      <div className="site-frame__inner site-footer__bottom">
        <span>
          {t.footer.rights} © <CopyrightYear /> | {PUBLIC_NAME.full}
        </span>
        <nav className="site-footer__legal">
          <a href="/terms">{t.footer.terms}</a>
          <a href="/privacy">{t.footer.privacy}</a>
        </nav>
      </div>
    </footer>
  );
}

export function LegalPage({
  title,
  updated,
  intro,
  sections,
}: {
  title: string;
  updated: string;
  intro: string;
  sections: readonly { heading: string; paragraphs: readonly string[] }[];
}) {
  return (
    <main className="ui-shell">
      <h1 className="ui-shell-title">{title}</h1>
      <p className="site-muted">
        {updated}: <time dateTime={LEGAL_VERSION}>{LEGAL_VERSION}</time>
      </p>
      <p>{intro}</p>
      {sections.map((section) => (
        <section key={section.heading}>
          <h2>{section.heading}</h2>
          {section.paragraphs.map((paragraph) => (
            <p key={paragraph.slice(0, 40)}>{paragraph}</p>
          ))}
        </section>
      ))}
    </main>
  );
}
