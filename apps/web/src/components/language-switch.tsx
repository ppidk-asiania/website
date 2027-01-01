"use client";

import { useEffect } from "react";
import { LANG_COOKIE, type Language } from "@/i18n/dictionaries";

const NAMES: Record<Language, string> = { id: "Bahasa Indonesia", en: "English" };

function choose(language: Language) {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${LANG_COOKIE}=${language}; Max-Age=31536000; Path=/; SameSite=Lax${secure}`;
  // a full load, not router.refresh(): the scroll effects have split the page's text into their own elements
  window.location.reload();
}

/** ID / EN: sets the `lang` cookie (1 year, not personal data) and loads the page in that language. */
export function LanguageSwitch({ current }: { current: Language }) {
  // the prerendered shell always says lang="en"
  useEffect(() => {
    document.documentElement.lang = current;
  }, [current]);
  return (
    <div className="site-lang" role="group" aria-label={current === "id" ? "Bahasa" : "Language"}>
      {(["id", "en"] as const).map((language) => (
        <button
          key={language}
          type="button"
          lang={language}
          aria-label={NAMES[language]}
          aria-pressed={current === language}
          onClick={() => {
            if (current !== language) choose(language);
          }}
        >
          {language.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
