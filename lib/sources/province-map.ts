/**
 * BZP koduje organizationProvince własnym schematem (PL02, PL04, ... PL32 -
 * kolejność alfabetyczna województw, krok 2), NIE standardowym NUTS.
 * Zweryfikowane na żywych danych z ezamowienia.gov.pl (2026-07-08).
 */
export const BZP_PROVINCE_MAP: Record<string, string> = {
  PL02: "dolnośląskie",
  PL04: "kujawsko-pomorskie",
  PL06: "lubelskie",
  PL08: "lubuskie",
  PL10: "łódzkie",
  PL12: "małopolskie",
  PL14: "mazowieckie",
  PL16: "opolskie",
  PL18: "podkarpackie",
  PL20: "podlaskie",
  PL22: "pomorskie",
  PL24: "śląskie",
  PL26: "świętokrzyskie",
  PL28: "warmińsko-mazurskie",
  PL30: "wielkopolskie",
  PL32: "zachodniopomorskie",
};

/**
 * TED podaje place-of-performance jako standardowe kody NUTS (2 lub 3 poziom,
 * np. "PL416"). Mapujemy po prefiksie NUTS2 (pierwsze 4 znaki).
 */
export const TED_NUTS2_PROVINCE_MAP: Record<string, string> = {
  PL21: "małopolskie",
  PL22: "śląskie",
  PL41: "wielkopolskie",
  PL42: "zachodniopomorskie",
  PL43: "lubuskie",
  PL51: "dolnośląskie",
  PL52: "opolskie",
  PL61: "kujawsko-pomorskie",
  PL62: "warmińsko-mazurskie",
  PL63: "pomorskie",
  PL71: "łódzkie",
  PL72: "świętokrzyskie",
  PL81: "lubelskie",
  PL82: "podkarpackie",
  PL84: "podlaskie",
  PL91: "mazowieckie",
  PL92: "mazowieckie",
};

export function resolveBzpProvince(code: string | null | undefined): string | null {
  if (!code) return null;
  return BZP_PROVINCE_MAP[code] ?? null;
}

export function resolveTedProvince(nutsCodes: string[] | null | undefined): string | null {
  if (!nutsCodes) return null;
  for (const code of nutsCodes) {
    const prefix = code.slice(0, 4);
    const match = TED_NUTS2_PROVINCE_MAP[prefix];
    if (match) return match;
  }
  return null;
}
