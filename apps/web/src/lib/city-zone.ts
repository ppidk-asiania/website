import zoneCountries from "./zone-countries.json";

const ZONES = zoneCountries as Record<string, string[]>;

/** Where a country spans several zones and the state does not say, the zone most people live in. */
const MAIN: Record<string, string> = {
  AU: "Australia/Sydney",
  CN: "Asia/Shanghai",
  CY: "Asia/Nicosia",
  FM: "Pacific/Pohnpei",
  ID: "Asia/Jakarta",
  KI: "Pacific/Tarawa",
  KZ: "Asia/Almaty",
  MH: "Pacific/Majuro",
  MN: "Asia/Ulaanbaatar",
  MY: "Asia/Kuala_Lumpur",
  NZ: "Pacific/Auckland",
  PF: "Pacific/Tahiti",
  PG: "Pacific/Port_Moresby",
  PS: "Asia/Hebron",
  UM: "Pacific/Wake",
  UZ: "Asia/Tashkent",
};

/** States that sit in another zone than the main one of their country. */
const STATE: Record<string, Record<string, string>> = {
  AU: {
    "Australian Capital Territory": "Australia/Sydney",
    "New South Wales": "Australia/Sydney",
    "Northern Territory": "Australia/Darwin",
    Queensland: "Australia/Brisbane",
    "South Australia": "Australia/Adelaide",
    Tasmania: "Australia/Hobart",
    Victoria: "Australia/Melbourne",
    "Western Australia": "Australia/Perth",
  },
  MY: { Sabah: "Asia/Kuching", Sarawak: "Asia/Kuching" },
};

/** The IANA zone of a city from its country and state, or undefined when the country is unknown. */
export const zoneOf = (country: string, state: string): string | undefined =>
  STATE[country]?.[state] ??
  MAIN[country] ??
  Object.keys(ZONES).find((zone) => ZONES[zone]?.includes(country));
