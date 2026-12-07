import { cookies } from "next/headers";
import { Fragment, Suspense, type CSSProperties } from "react";
import { OrgChart } from "@/components/org-chart";
import { AboutStory } from "@/components/scroll-motion";
import { groupOrgDocuments } from "@website/domain/organizations";
import { DICTIONARIES, LANG_COOKIE, languageFrom } from "@/i18n/dictionaries";
import { activeChapters } from "@/server/chapters";
import { publicOrgDocuments } from "@/server/org-documents";
import { logger } from "@/server/session";
import { pageMetadata } from "@/i18n/localized";

export const generateMetadata = () => pageMetadata("about");

/** "A—Accelerate Collaboration: text" → the slogan and the text. */
function splitMission(item: string) {
  const colon = item.indexOf(":");
  const lead = colon === -1 ? item : item.slice(0, colon);
  return {
    slogan: lead.slice(2).trim(),
    body: colon === -1 ? "" : item.slice(colon + 1).trim(),
  };
}

/** One span per word, so AboutStory can light VISI's words up one by one. */
function Words({ text }: { text: string }) {
  return (
    <>
      {text.split(" ").map((word, i) => (
        <span className="site-about__vision-word" key={`${word}-${i}`}>
          {word}{" "}
        </span>
      ))}
    </>
  );
}

/** The text for screen readers, and for the eye one span per letter (in one unbreakable span per word) for AboutStory's blur reveal. */
function Letters({ text }: { text: string }) {
  return (
    <>
      <span className="story-sr">{text}</span>
      <span aria-hidden="true">
        {text.split(" ").map((word, i) => (
          <Fragment key={`${word}-${i}`}>
            <span className="site-about__word">
              {[...word].map((letter, j) => (
                <span className="site-about__letter" key={j}>
                  {letter}
                </span>
              ))}
            </span>{" "}
          </Fragment>
        ))}
      </span>
    </>
  );
}

async function AboutContent() {
  const t = DICTIONARIES[languageFrom((await cookies()).get(LANG_COOKIE)?.value)];
  const kolaborasiTitle = t.about.kolaborasiHeading.split(" ");
  const [documents, chapters] = await Promise.all([
    publicOrgDocuments().catch((error: unknown) => {
      logger().error("about_statutes_failed", { error: String(error) });
      return [];
    }),
    activeChapters().catch((error: unknown) => {
      logger().error("about_chapters_failed", { error: String(error) });
      return [];
    }),
  ]);
  // the newest uploaded AD/ART PDF is shown on the page; an https-link document cannot be framed
  const statutes = groupOrgDocuments(documents).get("statutes")?.[0];
  const adArt = typeof statutes?.latest.size === "number" ? statutes.latest : null;
  // a chapter without an uploaded logo is left off the wheels
  const logos = chapters.flatMap(({ slug, name, logo }) => (logo ? [{ slug, name, logo }] : []));

  return (
    <>
      <AboutStory />

      <div className="site-about__story">
        <section className="site-about__hero">
          <div className="site-about__hero-glow" aria-hidden="true" />
          <p className="site-about__hero-word" aria-hidden="true" data-depth="-30">
            ASIANIA
          </p>
          <h1 className="site-about__title" data-depth="40">
            {t.about.title}
          </h1>
          <p className="site-about__cue">{t.about.scrollCue}</p>
        </section>

        <section className="site-about__profil">
          <p className="site-about__profil-text">
            <Letters text={t.about.profilParagraphs.join(" ")} />
          </p>
        </section>

        {chapters.length > 0 ? (
          <section className="site-about__tally">
            {/* the chapter logos on two wheels, one at each side of the screen, alternately; aboutTally turns them */}
            {[0, 1].map((side) => {
              const wheel = logos.filter((_, i) => i % 2 === side);
              return wheel.length > 0 ? (
                <ul
                  key={side}
                  className="site-about__wheel"
                  style={{ "--n": wheel.length } as CSSProperties}
                >
                  {wheel.map(({ slug, name, logo }, i) => (
                    <li key={slug} style={{ "--i": i } as CSSProperties}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- Storage thumbnail (WebP); dims come from the DB row */}
                      <img
                        src={logo.thumbUrl}
                        alt={name}
                        width={logo.width}
                        height={logo.height}
                        loading="lazy"
                      />
                    </li>
                  ))}
                </ul>
              ) : null;
            })}
            <p className="site-about__count">
              <span className="site-about__count-number">{chapters.length}</span>
            </p>
            <div className="site-about__tally-title">
              <h2 className="site-about__countries-title">{t.about.countriesHeading}</h2>
              <p className="site-about__countries-region">{t.about.countriesRegion}</p>
            </div>
          </section>
        ) : null}

        <section className="site-about__kolaborasi">
          {/* one row that AboutStory slides sideways: the title, then the cards */}
          <div className="site-about__kolaborasi-track">
            <h2 className="site-about__kolaborasi-title">
              {/* two halves: one line each in the sliding row */}
              <span>{kolaborasiTitle[0]}</span> <span>{kolaborasiTitle.slice(1).join(" ")}</span>
            </h2>
            <div className="site-about__cards">
              {t.about.kolaborasiParagraphs.map((paragraph) => (
                <article className="site-about__card" key={paragraph.slice(0, 24)}>
                  <p>{paragraph}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="site-about__vision">
          <h2 className="site-about__vision-title">{t.about.visionHeading}</h2>
          <p className="site-about__vision-text">
            <Words text={t.about.visionDefault} />
          </p>
        </section>

        <section className="site-about__mission">
          <div className="site-about__mission-head">
            <h2 className="site-about__mission-title">{t.about.missionHeading}</h2>
            <p className="site-about__mission-intro">{t.about.missionIntro}</p>
          </div>
          <ul className="site-about__missions">
            {t.about.missionDefault.map((item, i) => {
              const { slogan, body } = splitMission(item);
              return (
                <li key={item.slice(0, 24)}>
                  {/* the ripple the row settles out of as it slides in (missionRows animates `scale`) */}
                  <svg className="site-about__mission-wave" aria-hidden="true">
                    <filter id={`mission-wave-${i}`}>
                      <feTurbulence type="fractalNoise" baseFrequency="0.004 0.03" seed={i + 2} />
                      <feDisplacementMap in="SourceGraphic" scale="0" />
                    </filter>
                  </svg>
                  <strong>
                    {/* the title's first letter is its letter of AKSI, in gold */}
                    <span className="site-about__mission-letter">{slogan.charAt(0)}</span>
                    {slogan.slice(1)}
                  </strong>
                  <span className="site-about__mission-body">{body}</span>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="site-about__org">
          <h2 className="site-about__eyebrow">{t.about.structureHeading}</h2>
          <OrgChart org={t.about.org} />
        </section>

        <section className="site-about__history">
          <h2 className="site-about__eyebrow">{t.about.historyHeading}</h2>
          <ol className="site-about__periods">
            {t.about.history.map((period) => (
              <li className="site-about__period" key={period.image}>
                <figure className="site-about__period-shot">
                  <h3 className="site-about__period-year">{period.year}</h3>
                  {/* eslint-disable-next-line @next/next/no-img-element -- period picture, sized by CSS */}
                  <img src={period.image} alt="" width={1280} height={800} loading="lazy" />
                </figure>
              </li>
            ))}
          </ol>
        </section>

        {adArt ? (
          <section className="site-about__ad">
            <h2 className="site-about__heading">
              <span className="site-about__heading-top">{t.about.statutesHeading}</span>{" "}
              {t.about.statutesTitle}
            </h2>
            <div className="site-about__doc">
              <div className="site-about__doc-bar" aria-hidden="true">
                <i />
                <i />
                <i />
                {statutes?.title.replaceAll("/", "-")}.pdf
              </div>
              <iframe src={adArt.href} title={statutes?.title} loading="lazy" />
            </div>
          </section>
        ) : null}
      </div>
    </>
  );
}

export default function AboutPage() {
  return (
    <main className="site-event site-album site-about">
      <Suspense fallback={null}>
        <AboutContent />
      </Suspense>
    </main>
  );
}
