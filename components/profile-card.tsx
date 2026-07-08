"use client";

import { useState } from "react";
import { toast } from "sonner";
import { PencilIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { updateProfile, type ProfileInput } from "@/app/actions";
import type { CompanyProfile } from "@/lib/db/schema";

function parseListInput(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

interface ProfileCardProps {
  profile: CompanyProfile | null;
}

export function ProfileCard({ profile }: ProfileCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(formData: FormData) {
    setIsSaving(true);
    const input: ProfileInput = {
      name: String(formData.get("name") ?? ""),
      industry: String(formData.get("industry") ?? ""),
      keywords: parseListInput(String(formData.get("keywords") ?? "")),
      cpvCodes: parseListInput(String(formData.get("cpvCodes") ?? "")),
      provinces: parseListInput(String(formData.get("provinces") ?? "")),
      budgetMin: formData.get("budgetMin") ? Number(formData.get("budgetMin")) : null,
      budgetMax: formData.get("budgetMax") ? Number(formData.get("budgetMax")) : null,
    };

    const result = await updateProfile(input);
    setIsSaving(false);

    if (result.success) {
      toast.success("Profil firmy zapisany");
      setIsOpen(false);
    } else {
      toast.error(result.error ?? "Nie udało się zapisać profilu");
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <CardTitle>{profile?.name ?? "Brak profilu firmy"}</CardTitle>
          {profile && <CardDescription>{profile.industry}</CardDescription>}
        </div>
        <div className="shrink-0">
          <Button variant="outline" size="sm" onClick={() => setIsOpen(true)}>
            <PencilIcon />
            Edytuj profil
          </Button>
          <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Profil firmy</DialogTitle>
              </DialogHeader>
              <form action={handleSubmit} className="flex flex-col gap-3">
                <label className="flex flex-col gap-1 text-sm">
                  Nazwa firmy
                  <Input name="name" defaultValue={profile?.name ?? ""} required />
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  Branża
                  <Input name="industry" defaultValue={profile?.industry ?? ""} required />
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  Słowa kluczowe (oddzielone przecinkami)
                  <Input name="keywords" defaultValue={profile?.keywords.join(", ") ?? ""} required />
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  Kody CPV (oddzielone przecinkami)
                  <Input name="cpvCodes" defaultValue={profile?.cpvCodes.join(", ") ?? ""} required />
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  Województwa (oddzielone przecinkami)
                  <Input name="provinces" defaultValue={profile?.provinces.join(", ") ?? ""} required />
                </label>
                <div className="flex gap-3">
                  <label className="flex flex-1 flex-col gap-1 text-sm">
                    Budżet od
                    <Input type="number" name="budgetMin" defaultValue={profile?.budgetMin ?? ""} />
                  </label>
                  <label className="flex flex-1 flex-col gap-1 text-sm">
                    Budżet do
                    <Input type="number" name="budgetMax" defaultValue={profile?.budgetMax ?? ""} />
                  </label>
                </div>
                <DialogFooter>
                  <DialogClose render={<Button type="button" variant="outline" />}>Anuluj</DialogClose>
                  <Button type="submit" disabled={isSaving}>
                    {isSaving ? "Zapisywanie..." : "Zapisz"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      {profile && (
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-1.5">
            {profile.keywords.map((keyword) => (
              <Badge key={keyword} variant="secondary">
                {keyword}
              </Badge>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {profile.cpvCodes.map((code) => (
              <Badge key={code} variant="outline">
                CPV {code}
              </Badge>
            ))}
          </div>
          <Separator />
          <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
            <span>{profile.provinces.join(", ")}</span>
            {profile.budgetMin != null && profile.budgetMax != null && (
              <span>
                Budżet: {profile.budgetMin.toLocaleString("pl-PL")} - {profile.budgetMax.toLocaleString("pl-PL")} zł
              </span>
            )}
          </div>
        </CardContent>
      )}
    </Card>
  );
}
