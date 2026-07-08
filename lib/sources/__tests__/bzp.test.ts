import { describe, expect, it } from "vitest";
import { mapBzpNotice } from "../bzp";
import fullNotice from "./fixtures/bzp-notice-full.json";
import minimalNotice from "./fixtures/bzp-notice-minimal.json";

describe("mapBzpNotice", () => {
  it("mapuje pełny rekord na znormalizowany kształt", () => {
    const result = mapBzpNotice(fullNotice);

    expect(result).not.toBeNull();
    expect(result?.sourceId).toBe("2026/BZP 00225823");
    expect(result?.title).toContain("paneli fotowoltaicznych");
    expect(result?.province).toBe("wielkopolskie");
    expect(result?.cpvCodes).toEqual(["09331200", "45311000"]);
    expect(result?.description).not.toContain("<");
    expect(result?.description).toContain("Województwo: wielkopolskie");
  });

  it("nie wywala się przy braku htmlBody i cpvCode", () => {
    const result = mapBzpNotice(minimalNotice);

    expect(result).not.toBeNull();
    expect(result?.cpvCodes).toEqual([]);
    expect(result?.description).toBe(minimalNotice.orderObject);
    expect(result?.province).toBe("kujawsko-pomorskie");
  });

  it("zwraca null gdy brakuje kluczowych pól (bzpNumber, orderObject)", () => {
    const result = mapBzpNotice({});
    expect(result).toBeNull();
  });
});
