"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { RefreshCwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

interface RefreshResult {
  source: "bzp" | "ted";
  fetched: number;
  upserted: number;
  error?: string;
}

const SOURCE_LABELS: Record<RefreshResult["source"], string> = {
  bzp: "BZP",
  ted: "TED",
};

export function RefreshButton() {
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  async function handleRefresh() {
    setIsLoading(true);
    try {
      const response = await fetch("/api/refresh", { method: "POST" });
      const data: { results: RefreshResult[] } = await response.json();

      const succeeded = data.results.filter((r) => !r.error);
      const failed = data.results.filter((r) => r.error);

      if (succeeded.length > 0) {
        const summary = succeeded.map((r) => `${SOURCE_LABELS[r.source]}: ${r.upserted}`).join(", ");
        toast.success(`Zaktualizowano ogłoszenia (${summary})`);
      }
      for (const result of failed) {
        toast.error(`${SOURCE_LABELS[result.source]}: ${result.error}`);
      }

      router.refresh();
    } catch {
      toast.error("Nie udało się odświeżyć ogłoszeń. Spróbuj ponownie.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Button onClick={handleRefresh} disabled={isLoading} variant="outline">
      <RefreshCwIcon className={isLoading ? "animate-spin" : ""} />
      {isLoading ? "Odświeżanie..." : "Odśwież"}
    </Button>
  );
}
