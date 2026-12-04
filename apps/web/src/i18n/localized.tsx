import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Suspense, type ReactNode } from "react";
import {
  DICTIONARIES,
  LANG_COOKIE,
  languageFrom,
  type Dictionary,
  type Language,
} from "./dictionaries";

type Render = (t: Dictionary, language: Language) => ReactNode;

/** For async server components that already run at request time: render once, no fallback copy in the HTML. */
export async function currentDictionary(): Promise<{ t: Dictionary; language: Language }> {
  const language = languageFrom((await cookies()).get(LANG_COOKIE)?.value);
  return { t: DICTIONARIES[language], language };
}

/** Title and description of a page in the visitor's language (`meta` in the dictionaries). */
export async function pageMetadata(page: keyof Dictionary["meta"]): Promise<Metadata> {
  return (await currentDictionary()).t.meta[page];
}

/** Tab title of a sign-in page in the visitor's language; these pages stay out of search. */
export async function authMetadata(
  title: "signIn" | "createAccount" | "resetTitle" | "newTitle" | "verifyTitle",
): Promise<Metadata> {
  return { title: (await currentDictionary()).t.auth[title], robots: { index: false } };
}

async function FromCookie({ render }: { render: Render }) {
  const { t, language } = await currentDictionary();
  return render(t, language);
}

/**
 * Renders in the visitor's language once the cookie is read. There is no fallback copy, so the HTML
 * holds one copy only (the shell has a gap that the stream fills in the same response).
 */
export function Localized({ render }: { render: Render }) {
  return (
    <Suspense fallback={null}>
      <FromCookie render={render} />
    </Suspense>
  );
}
