"use server";

import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { aiAssessments, tenders } from "@/lib/db/schema";
import { computeProfileHash, generateAssessment } from "@/lib/ai/assess";
import { getCompanyProfile } from "@/lib/queries";

export interface AssessmentView {
  summary: string;
  worthApplying: string;
  fitScore: number;
  reasoning: string;
}

export interface AssessTenderResult {
  success: boolean;
  assessment?: AssessmentView;
  error?: string;
}

export async function assessTender(tenderId: number): Promise<AssessTenderResult> {
  const profile = await getCompanyProfile();
  if (!profile) {
    return { success: false, error: "Brak profilu firmy - zdefiniuj profil przed oceną AI" };
  }

  const profileHash = computeProfileHash(profile);

  const cached = await db
    .select()
    .from(aiAssessments)
    .where(and(eq(aiAssessments.tenderId, tenderId), eq(aiAssessments.profileHash, profileHash)))
    .limit(1);

  if (cached[0]) {
    const hit = cached[0];
    return {
      success: true,
      assessment: {
        summary: hit.summary,
        worthApplying: hit.worthApplying,
        fitScore: hit.fitScore,
        reasoning: hit.reasoning,
      },
    };
  }

  const tenderRows = await db.select().from(tenders).where(eq(tenders.id, tenderId)).limit(1);
  const tender = tenderRows[0];
  if (!tender) {
    return { success: false, error: "Nie znaleziono ogłoszenia" };
  }

  try {
    const result = await generateAssessment(profile, tender);

    await db.insert(aiAssessments).values({
      tenderId,
      profileHash,
      fitScore: result.fitScore,
      worthApplying: result.worthApplying,
      summary: result.summary,
      reasoning: result.reasoning,
    });

    return { success: true, assessment: result };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Nie udało się wygenerować oceny AI",
    };
  }
}
