import { createHash } from "crypto";
import { google } from "@ai-sdk/google";
import { generateText, Output } from "ai";
import { z } from "zod";
import type { CompanyProfile, Tender } from "@/lib/db/schema";

export const assessmentSchema = z.object({
  summary: z.string().min(1),
  worthApplying: z.enum(["tak", "ostrożnie", "nie"]),
  fitScore: z.number().min(0).max(100),
  reasoning: z.string().min(1),
});

export type Assessment = z.infer<typeof assessmentSchema>;

const DESCRIPTION_MAX_LENGTH = 4000;
// gemini-flash-latest / gemini-2.0-flash* zwracały błędy limitu darmowego tieru
// (zweryfikowane 2026-07-08); gemini-2.5-flash-lite działa poprawnie na darmowym tierze.
const MODEL_ID = "gemini-2.5-flash-lite";

export function computeProfileHash(profile: CompanyProfile): string {
  const relevant = {
    industry: profile.industry,
    keywords: [...profile.keywords].sort(),
    cpvCodes: [...profile.cpvCodes].sort(),
    provinces: [...profile.provinces].sort(),
    budgetMin: profile.budgetMin,
    budgetMax: profile.budgetMax,
  };
  return createHash("sha256").update(JSON.stringify(relevant)).digest("hex");
}

export function buildAssessmentPrompt(profile: CompanyProfile, tender: Tender): string {
  return `Jesteś asystentem firmy wykonawczej oceniającym przetargi publiczne.

Profil firmy:
- Nazwa: ${profile.name}
- Branża: ${profile.industry}
- Słowa kluczowe: ${profile.keywords.join(", ")}
- Kody CPV: ${profile.cpvCodes.join(", ")}
- Województwa działalności: ${profile.provinces.join(", ")}
- Budżet, którym firma dysponuje: ${profile.budgetMin ?? "brak danych"} - ${profile.budgetMax ?? "brak danych"} zł

Ogłoszenie o zamówieniu publicznym:
- Tytuł: ${tender.title}
- Zamawiający: ${tender.buyerName ?? "nieznany"}
- Województwo: ${tender.province ?? "nieznane"}
- Szacowana wartość: ${tender.estimatedValue ?? "nieznana"}
- Treść ogłoszenia: ${tender.description.slice(0, DESCRIPTION_MAX_LENGTH)}

Zadanie:
1. Napisz krótkie streszczenie ogłoszenia (summary).
2. Oceń dopasowanie do profilu firmy w skali 0-100 (fitScore).
3. Zdecyduj, czy warto startować w tym przetargu: "tak", "ostrożnie" lub "nie" (worthApplying).
4. Uzasadnij decyzję w 2-3 zdaniach, odnosząc się konkretnie do treści ogłoszenia i profilu firmy (reasoning).`;
}

export async function generateAssessment(profile: CompanyProfile, tender: Tender): Promise<Assessment> {
  const result = await generateText({
    model: google(MODEL_ID),
    output: Output.object({ schema: assessmentSchema }),
    prompt: buildAssessmentPrompt(profile, tender),
  });

  return result.output;
}
