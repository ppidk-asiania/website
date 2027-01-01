export const CAMPUSES_PER_STEP = 50;

/** The open countries and how many campuses each shows, from the URL: "JP.100,AU" (one step when there is no number). */
function readOpen(open: string): ReadonlyMap<string, number> {
  const shown = new Map<string, number>();
  for (const part of open.split(",")) {
    const [, code, count] = /^([A-Z]{2})(?:\.(\d{1,5}))?$/.exec(part) ?? [];
    if (code) shown.set(code, Math.max(CAMPUSES_PER_STEP, Number(count ?? 0)));
  }
  return shown;
}

const writeOpen = (shown: ReadonlyMap<string, number>) =>
  [...shown].map(([code, n]) => (n > CAMPUSES_PER_STEP ? `${code}.${n}` : code)).join(",");

/**
 * The directory as one row per country. Only an open country carries campuses, a step at a time, so the page never holds
 * thousands of names. `toggle` and `more` are the next `open` value of the row's links. A search or country filter
 * (`filtered`) opens every match.
 */
export function universitySections<
  E,
  C extends { readonly countryCode: string; readonly campuses: readonly E[] },
>(countries: readonly C[], open: string, filtered: boolean) {
  const shown = readOpen(open);
  return countries.map((c) => {
    const code = c.countryCode;
    const isOpen = filtered || shown.has(code);
    const count = isOpen ? (shown.get(code) ?? CAMPUSES_PER_STEP) : 0;
    const toggled = new Map(shown);
    if (!toggled.delete(code)) toggled.set(code, CAMPUSES_PER_STEP);
    return {
      ...c,
      open: isOpen,
      total: c.campuses.length,
      campuses: c.campuses.slice(0, count),
      toggle: writeOpen(toggled),
      more:
        isOpen && count < c.campuses.length
          ? writeOpen(new Map(shown).set(code, count + CAMPUSES_PER_STEP))
          : null,
    };
  });
}
