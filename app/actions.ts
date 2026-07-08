"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { companyProfile } from "@/lib/db/schema";
import { getCompanyProfile } from "@/lib/queries";

const profileInputSchema = z.object({
  name: z.string().min(1, "Nazwa firmy jest wymagana"),
  industry: z.string().min(1, "Branża jest wymagana"),
  keywords: z.array(z.string().min(1)).min(1, "Podaj co najmniej jedno słowo kluczowe"),
  cpvCodes: z.array(z.string().regex(/^\d{8}$/, "Kod CPV musi mieć 8 cyfr")).min(1, "Podaj co najmniej jeden kod CPV"),
  provinces: z.array(z.string().min(1)).min(1, "Podaj co najmniej jedno województwo"),
  budgetMin: z.number().int().nonnegative().nullable(),
  budgetMax: z.number().int().nonnegative().nullable(),
});

export type ProfileInput = z.infer<typeof profileInputSchema>;

export interface UpdateProfileResult {
  success: boolean;
  error?: string;
}

export async function updateProfile(input: ProfileInput): Promise<UpdateProfileResult> {
  const parsed = profileInputSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Nieprawidłowe dane" };
  }

  const existing = await getCompanyProfile();
  const data = { ...parsed.data, updatedAt: new Date() };

  if (existing) {
    await db.update(companyProfile).set(data).where(eq(companyProfile.id, existing.id));
  } else {
    await db.insert(companyProfile).values(data);
  }

  revalidatePath("/");
  return { success: true };
}
