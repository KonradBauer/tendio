import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { fetchBzpTenders } from "../bzp";

function jsonResponse(body: unknown) {
  return { ok: true, status: 200, json: async () => body };
}

describe("fetchBzpTenders - adaptacyjne okno czasowe", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    global.fetch = vi.fn();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("poszerza okno dopóki wynik nie osiągnie limitu strony, potem używa ostatniego kompletnego wyniku", async () => {
    const calls: string[] = [];
    (global.fetch as ReturnType<typeof vi.fn>).mockImplementation(async (url: string) => {
      calls.push(url);
      const parsed = new URL(url);
      const from = new Date(parsed.searchParams.get("PublicationDateFrom") + "Z");
      const to = new Date(parsed.searchParams.get("PublicationDateTo") + "Z");
      const hours = (to.getTime() - from.getTime()) / (60 * 60 * 1000);

      // symulacja: małe okna kompletne, od 24h w górę - obcięte (limit 500)
      if (hours < 24) {
        return jsonResponse([{ bzpNumber: `notice-${hours}`, orderObject: "Test" }]);
      }
      return jsonResponse(Array.from({ length: 500 }, (_, i) => ({ bzpNumber: `full-${i}`, orderObject: "Test" })));
    });

    const result = await fetchBzpTenders();

    // ostatnie kompletne okno (poniżej 24h) powinno dać wynik, nie obcięty (500 rekordów)
    expect(result.length).toBeLessThan(500);
    expect(result.length).toBeGreaterThan(0);
    // nie powinno użyć PageNumber > 1 (API i tak go ignoruje) - zawsze PageNumber=1
    expect(calls.every((u) => new URL(u).searchParams.get("PageNumber") === "1")).toBe(true);
  });

  it("rzuca błąd gdy API zwraca status błędu", async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({ ok: false, status: 500 });

    await expect(fetchBzpTenders()).rejects.toThrow("BZP API zwróciło status 500");
  });
});
