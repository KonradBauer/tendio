import { CalendarIcon, ExternalLinkIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { MatchReason } from "@/lib/matching/score";

const REASON_LABELS: Record<MatchReason["kind"], string> = {
  cpv: "CPV",
  keyword: "Słowo kluczowe",
  region: "Region",
  budget: "Budżet",
};

const STRONG_MATCH_THRESHOLD = 60;
const MODERATE_MATCH_THRESHOLD = 30;

export interface TenderListItem {
  id: number;
  source: "bzp" | "ted";
  title: string;
  description: string;
  buyerName: string | null;
  province: string | null;
  submissionDeadline: string | null;
  url: string | null;
  score: number;
  reasons: MatchReason[];
}

function formatDeadline(iso: string | null): string {
  if (!iso) return "brak terminu";
  return new Date(iso).toLocaleDateString("pl-PL", { year: "numeric", month: "long", day: "numeric" });
}

function scoreBadgeClass(score: number): string {
  if (score >= STRONG_MATCH_THRESHOLD) return "bg-primary text-primary-foreground";
  if (score >= MODERATE_MATCH_THRESHOLD) return "bg-primary/15 text-foreground ring-1 ring-primary/40";
  return "bg-muted text-muted-foreground";
}

interface TenderRowProps {
  tender: TenderListItem;
  onClick?: () => void;
}

export function TenderRow({ tender, onClick }: TenderRowProps) {
  const buyerAndProvince = [tender.buyerName, tender.province].filter(Boolean).join(", ");

  return (
    <Card
      size="sm"
      onClick={onClick}
      className={onClick ? "cursor-pointer transition-colors hover:bg-muted/50" : undefined}
    >
      <CardContent className="flex flex-col gap-2">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-sm font-medium leading-snug">{tender.title}</h3>
          <span className={cn("shrink-0 rounded-md px-2 py-0.5 text-sm font-semibold", scoreBadgeClass(tender.score))}>
            {tender.score}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="outline">{tender.source.toUpperCase()}</Badge>
          {buyerAndProvince && <span>{buyerAndProvince}</span>}
          <span className="flex items-center gap-1">
            <CalendarIcon className="size-3" />
            {formatDeadline(tender.submissionDeadline)}
          </span>
        </div>
        {tender.reasons.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {tender.reasons.map((reason) => (
              <Badge key={reason.kind} variant="secondary">
                {REASON_LABELS[reason.kind]}
              </Badge>
            ))}
          </div>
        )}
        {tender.url && (
          <a
            href={tender.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="flex w-fit cursor-pointer items-center gap-1 text-xs text-primary hover:underline"
          >
            Zobacz ogłoszenie
            <ExternalLinkIcon className="size-3" />
          </a>
        )}
      </CardContent>
    </Card>
  );
}
