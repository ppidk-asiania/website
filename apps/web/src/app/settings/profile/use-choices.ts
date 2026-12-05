"use client";

import { useEffect, useState } from "react";
import { cityChoicesAction, countryChoicesAction, provinceChoicesAction } from "./actions";

/** The list for `key`, or null while it loads (a stale answer for an older key is dropped). */
export function useChoices(key: string, load: (key: string) => Promise<string[]>): string[] | null {
  const [loaded, setLoaded] = useState<{ key: string; list: string[] } | null>(null);
  useEffect(() => {
    let current = true;
    void load(key).then((list) => {
      if (current) setLoaded({ key, list });
    });
    return () => {
      current = false;
    };
  }, [key, load]);
  return loaded?.key === key ? loaded.list : null;
}

export const loadCountries = () => countryChoicesAction();
export const loadProvinces = (country: string) =>
  country ? provinceChoicesAction(country) : Promise.resolve([]);
// key = "<country code>|<province>"
export const loadCities = (key: string) =>
  key.length > 3 ? cityChoicesAction(key.slice(0, 2), key.slice(3)) : Promise.resolve([]);
