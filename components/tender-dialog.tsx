"use client";

import { useEffect, useState } from "react";
import { ExternalLinkIcon } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { assessTender, type AssessmentView } from "@/app/actions/assess";
import type { MatchReason } from "@/lib/matching/score";
import type { TenderListItem } from "@/components/tender-row";

const REASON_LABELS: Record<MatchReason["kind"], string> = {
  cpv: "CPV",
  keyword: "Słowo kluczowe",
  region: "Region",
  budget: "Budżet",
};

interface TenderDialogProps {
  tender: TenderListItem | null;
  onOpenChange: (open: boolean) => void;
}

export function TenderDialog({ tender, onOpenChange }: TenderDialogProps) {
  return (
    <Dialog open={tender !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        {tender && <TenderDialogBody key={tender.id} tender={tender} />}
      </DialogContent>
    </Dialog>
  );
}

function TenderDialogBody({ tender }: { tender: TenderListItem }) {
  const [assessment, setAssessment] = useState<AssessmentView | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    assessTender(tender.id).then((result) => {
      if (cancelled) return;
      setIsLoading(false);
      if (result.success && result.assessment) {
        setAssessment(result.assessment);
      } else {
        setError(result.error ?? "Nie udało się ocenić ogłoszenia");
      }
    });

    return () => {
      cancelled = true;
    };
  }, [tender.id]);

  async function handleRetry() {
    setIsLoading(true);
    setError(null);
    const result = await assessTender(tender.id);
    setIsLoading(false);
    if (result.success && result.assessment) {
      setAssessment(result.assessment);
    } else {
      setError(result.error ?? "Nie udało się ocenić ogłoszenia");
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{tender.title}</DialogTitle>
        <DialogDescription>
          {tender.buyerName ?? "Zamawiający nieznany"}
          {tender.province && ` · ${tender.province}`}
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-wrap gap-1.5">
        <Badge>Wynik dopasowania: {tender.score}</Badge>
        {tender.reasons.map((reason) => (
          <Badge key={reason.kind} variant="secondary">
            {REASON_LABELS[reason.kind]}
          </Badge>
        ))}
      </div>

      <div className="max-h-40 overflow-y-auto rounded-md border border-border p-2.5 text-sm text-muted-foreground">
        {tender.description}
      </div>

      {tender.url && (
        <a
          href={tender.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-fit cursor-pointer items-center gap-1 text-xs text-primary hover:underline"
        >
          Zobacz pełne ogłoszenie u źródła
          <ExternalLinkIcon className="size-3" />
        </a>
      )}

      <Separator />

      <div className="flex flex-col gap-2">
        <h4 className="text-sm font-medium">Ocena AI</h4>

        {isLoading && (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        )}

        {!isLoading && error && (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-destructive">{error}</p>
            <Button variant="outline" size="sm" className="w-fit" onClick={handleRetry}>
              Spróbuj ponownie
            </Button>
          </div>
        )}

        {!isLoading && !error && assessment && (
          <div className="flex flex-col gap-2 text-sm">
            <p>{assessment.summary}</p>
            <p className="font-medium">
              Czy warto startować: {assessment.worthApplying} (ocena AI: {assessment.fitScore}/100)
            </p>
            <p className="text-muted-foreground">{assessment.reasoning}</p>
          </div>
        )}
      </div>
    </>
  );
}
