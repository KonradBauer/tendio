import { getRankedTenders, getCompanyProfile } from "@/lib/queries";
import { ProfileCard } from "@/components/profile-card";
import { RefreshButton } from "@/components/refresh-button";
import { TenderList } from "@/components/tender-list";
import type { TenderListItem } from "@/components/tender-row";

// Dane pochodzą z bezpośrednich wywołań do bazy (nie fetch()), więc Next nie
// wykrywa ich automatycznie jako dynamicznych - bez tego strona zostałaby
// prerenderowana raz przy buildzie i przycisk "Odśwież" nie pokazywałby nowych danych.
export const dynamic = "force-dynamic";

export default async function Home() {
  const [profile, ranked] = await Promise.all([getCompanyProfile(), getRankedTenders()]);

  const tenders: TenderListItem[] = ranked.map(({ tender, match }) => ({
    id: tender.id,
    source: tender.source,
    title: tender.title,
    description: tender.description,
    buyerName: tender.buyerName,
    province: tender.province,
    submissionDeadline: tender.submissionDeadline?.toISOString() ?? null,
    url: tender.url,
    score: match.score,
    reasons: match.reasons,
  }));

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Tendio</h1>
        <RefreshButton />
      </div>
      <ProfileCard profile={profile} />
      <TenderList tenders={tenders} />
    </div>
  );
}
