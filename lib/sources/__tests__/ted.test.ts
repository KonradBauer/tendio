import { describe, expect, it } from "vitest";
import { mapTedNotice } from "../ted";
import fullNotice from "./fixtures/ted-notice-full.json";
import noPolishNotice from "./fixtures/ted-notice-no-polish.json";

describe("mapTedNotice", () => {
  it("mapuje pełny rekord, preferując tytuł i link po polsku", () => {
    const result = mapTedNotice(fullNotice);

    expect(result).not.toBeNull();
    expect(result?.sourceId).toBe("424663-2026");
    expect(result?.title).toContain("Roboty budowlane");
    expect(result?.buyerName).toContain("Onkologii");
    expect(result?.url).toBe("https://ted.europa.eu/pl/notice/-/detail/424663-2026");
    expect(result?.province).toBe("łódzkie");
  });

  it("gdy brak wariantu polskiego, korzysta z angielskiego (fallback)", () => {
    const result = mapTedNotice(noPolishNotice);

    expect(result).not.toBeNull();
    expect(result?.title).toBe("Poland - Construction works");
    expect(result?.url).toBe("https://ted.europa.eu/en/notice/-/detail/449219-2026");
  });

  it("gdy place-of-performance to tylko POL (cały kraj), province jest null", () => {
    const result = mapTedNotice(noPolishNotice);
    expect(result?.province).toBeNull();
  });

  it("zwraca null gdy brakuje sourceId lub tytułu", () => {
    expect(mapTedNotice({})).toBeNull();
  });
});
