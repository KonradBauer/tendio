"use client";

import { useMemo, useState } from "react";
import { SearchIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { TenderRow, type TenderListItem } from "@/components/tender-row";
import { TenderDialog } from "@/components/tender-dialog";
import { cn } from "@/lib/utils";

const MATCH_THRESHOLD = 1;

type SourceFilter = "all" | "bzp" | "ted";

interface TenderListProps {
  tenders: TenderListItem[];
}

export function TenderList({ tenders }: TenderListProps) {
  const [search, setSearch] = useState("");
  const [onlyMatching, setOnlyMatching] = useState(false);
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");
  const [selectedTender, setSelectedTender] = useState<TenderListItem | null>(null);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return tenders.filter((tender) => {
      if (query && !`${tender.title} ${tender.description}`.toLowerCase().includes(query)) return false;
      if (onlyMatching && tender.score < MATCH_THRESHOLD) return false;
      if (sourceFilter !== "all" && tender.source !== sourceFilter) return false;
      return true;
    });
  }, [tenders, search, onlyMatching, sourceFilter]);

  if (tenders.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          Brak ogłoszeń w bazie. Kliknij &quot;Odśwież&quot;, żeby pobrać aktualne przetargi.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-48">
          <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Szukaj po tytule..."
            className="pl-8"
          />
        </div>
        <Button
          variant={onlyMatching ? "default" : "outline"}
          size="sm"
          onClick={() => setOnlyMatching((v) => !v)}
        >
          Tylko dopasowane
        </Button>
        {(["all", "bzp", "ted"] as const).map((value) => (
          <Button
            key={value}
            variant={sourceFilter === value ? "default" : "outline"}
            size="sm"
            className={cn(value === "all" && "uppercase")}
            onClick={() => setSourceFilter(value)}
          >
            {value === "all" ? "Wszystkie" : value.toUpperCase()}
          </Button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            Brak ogłoszeń pasujących do wybranych filtrów.
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-2">
          {filtered.map((tender) => (
            <TenderRow key={tender.id} tender={tender} onClick={() => setSelectedTender(tender)} />
          ))}
        </div>
      )}

      <TenderDialog
        tender={selectedTender}
        onOpenChange={(open) => {
          if (!open) setSelectedTender(null);
        }}
      />
    </div>
  );
}
