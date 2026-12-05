export const ISLANDS = [
  "sumatra",
  "java",
  "kalimantan",
  "sulawesi",
  "nusa",
  "maluku",
  "papua",
] as const;
export type Island = (typeof ISLANDS)[number];

/** The island group of an Indonesian province, by its official name. */
export function islandOf(province: string): Island | "" {
  if (/^(Aceh|Sumatera|Riau|Jambi|Bengkulu|Lampung|Kepulauan (Bangka|Riau))/.test(province))
    return "sumatra";
  if (/^(Jawa|Banten|Daerah (Khusus Ibukota|Istimewa))/.test(province)) return "java";
  if (/^(Bali|Nusa Tenggara)/.test(province)) return "nusa";
  if (/^Kalimantan/.test(province)) return "kalimantan";
  if (/^(Sulawesi|Gorontalo)/.test(province)) return "sulawesi";
  if (/^Maluku/.test(province)) return "maluku";
  if (/^Papua/.test(province)) return "papua";
  return "";
}
