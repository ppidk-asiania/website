import "server-only";
import { City, Country, State } from "country-state-city";

/** Countries, their provinces and cities for the address pickers (names as stored in the profile). */
export const countryCodes = (): string[] => Country.getAllCountries().map((c) => c.isoCode);

export const provinces = (countryCode: string): string[] =>
  State.getStatesOfCountry(countryCode).map((s) => s.name);

export function cities(countryCode: string, province: string): string[] {
  const state = State.getStatesOfCountry(countryCode).find((s) => s.name === province);
  if (!state) return [];
  return [...new Set(City.getCitiesOfState(countryCode, state.isoCode).map((c) => c.name))];
}
