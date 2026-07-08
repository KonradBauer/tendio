import { describe, expect, it } from "vitest";
import { scoreTender } from "../score";
import type { CompanyProfile, Tender } from "@/lib/db/schema";

const baseProfile: CompanyProfile = {
  id: 1,
  name: "Nexor Sp. z o.o.",
  industry: "Instalacje elektryczne i fotowoltaika (OZE)",
  keywords: ["fotowoltaika", "instalacja elektryczna", "panele PV", "pompa ciepła", "oświetlenie", "przyłącze"],
  cpvCodes: ["09331200", "45311000", "45315300", "09332000"],
  provinces: ["wielkopolskie", "lubuskie", "dolnośląskie"],
  budgetMin: 50000,
  budgetMax: 2000000,
  updatedAt: new Date(),
};

function makeTender(overrides: Partial<Tender>): Tender {
  return {
    id: 1,
    source: "bzp",
    sourceId: "test-1",
    title: "",
    description: "",
    cpvCodes: [],
    province: null,
    city: null,
    buyerName: null,
    estimatedValue: null,
    publicationDate: null,
    submissionDeadline: null,
    url: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe("scoreTender", () => {
  it("ogłoszenie PV w wielkopolskim scoruje wyżej niż meble biurowe w mazowieckim", () => {
    const pvTender = makeTender({
      title: "Montaż paneli fotowoltaicznych na budynku gminnym",
      description: "Instalacja elektryczna i panele PV na dachu urzędu gminy",
      cpvCodes: ["09331200"],
      province: "wielkopolskie",
      estimatedValue: 300000,
    });
    const furnitureTender = makeTender({
      title: "Dostawa mebli biurowych",
      description: "Zakup krzeseł i biurek do urzędu",
      cpvCodes: ["39130000"],
      province: "mazowieckie",
      estimatedValue: 80000,
    });

    const pvResult = scoreTender(baseProfile, pvTender);
    const furnitureResult = scoreTender(baseProfile, furnitureTender);

    expect(pvResult.score).toBeGreaterThan(furnitureResult.score);
  });

  it("dopasowuje CPV po prefiksie (45311200 pasuje do profilowego 45311000)", () => {
    const tender = makeTender({ cpvCodes: ["45311200"] });
    const result = scoreTender(baseProfile, tender);

    expect(result.reasons.some((r) => r.kind === "cpv")).toBe(true);
  });

  it("znajduje słowo kluczowe niezależnie od wielkości liter", () => {
    const tender = makeTender({
      title: "Budowa instalacji",
      description: "W ramach zadania planowana jest FOTOWOLTAIKA na dachu szkoły",
    });
    const result = scoreTender(baseProfile, tender);

    expect(result.reasons.some((r) => r.kind === "keyword")).toBe(true);
  });

  it("gdy wartość zamówienia nieznana, brak kary budżetowej i brak reason 'budget'", () => {
    const tender = makeTender({ estimatedValue: null });
    const result = scoreTender(baseProfile, tender);

    expect(result.reasons.some((r) => r.kind === "budget")).toBe(false);
  });

  it("zawiera poprawne reasons dla każdego trafionego kryterium", () => {
    const tender = makeTender({
      title: "Instalacja elektryczna i fotowoltaika",
      description: "Panele PV oraz przyłącze energetyczne",
      cpvCodes: ["45311000"],
      province: "lubuskie",
      estimatedValue: 500000,
    });

    const result = scoreTender(baseProfile, tender);
    const kinds = result.reasons.map((r) => r.kind).sort();

    expect(kinds).toEqual(["budget", "cpv", "keyword", "region"]);
  });

  it("wartość zamówienia poza widełkami budżetu nie daje reason 'budget'", () => {
    const tender = makeTender({ estimatedValue: 5000000 });
    const result = scoreTender(baseProfile, tender);

    expect(result.reasons.some((r) => r.kind === "budget")).toBe(false);
  });
});
