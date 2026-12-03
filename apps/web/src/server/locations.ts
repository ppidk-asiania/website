import "server-only";
import data from "./locations.json";

/** Asia and Oceania only: country code -> province -> city names, as stored in the profile.
 *  Built by `scripts/build-locations.mjs` from `country-state-city`. */
const LOCATIONS: Record<string, Record<string, string[]>> = data;

export const countryCodes = (): string[] => Object.keys(LOCATIONS);

export const provinces = (countryCode: string): string[] =>
  Object.keys(LOCATIONS[countryCode] ?? {});

export const cities = (countryCode: string, province: string): string[] =>
  LOCATIONS[countryCode]?.[province] ?? [];
