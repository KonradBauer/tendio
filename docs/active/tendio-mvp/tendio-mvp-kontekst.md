# Tendio MVP - dopasowanie przetargów z oceną AI — Kontekst

**Branch:** `feature/tendio-mvp`
**Ostatnia aktualizacja:** 2026-07-08 (Faza 1 ukończona)

## Powiązane pliki

- `lib/db/schema.ts`, `lib/db/index.ts`, `lib/db/seed.ts`, `drizzle.config.ts` — warstwa danych (Faza 1)
- `lib/sources/types.ts`, `lib/sources/bzp.ts`, `lib/sources/ted.ts`, `lib/sources/ingest.ts` — ingest (Faza 2)
- `app/api/refresh/route.ts` — endpoint refresh: POST (UI) + GET (cron, CRON_SECRET) (Faza 2)
- `lib/matching/score.ts`, `lib/queries.ts`, `app/actions.ts` — scoring, ranking, profil (Faza 3)
- `app/page.tsx`, `components/profile-card.tsx`, `components/tender-list.tsx`, `components/tender-row.tsx`, `components/refresh-button.tsx` — dashboard (Faza 4)
- `components/tender-dialog.tsx`, `app/actions/assess.ts`, `lib/ai/assess.ts` — ocena AI (Faza 5)
- `vercel.json`, `README.md` — deploy (Faza 6)
- `components/ui/*` — gotowe komponenty shadcn (button, card, input, badge, table, select, skeleton, separator, tabs, dialog, sonner)
- `lib/utils.ts` — `cn()`

## Decyzje techniczne

(pełne uzasadnienia: plan techniczny, sekcja "Kluczowe decyzje techniczne" i "Referencje zewnętrzne")

- **BZP endpoint to `/mo-board/api/v1/notice`** (liczba pojedyncza!) - `/notices` z treści zadania zwraca 404. Wymagane: `NoticeType=ContractNotice`, `PublicationDateFrom/To` (ISO). Odpowiedź: goła tablica; brak total count - paginować aż pusta strona. Klucz: `bzpNumber`. Treść w `htmlBody` (strip HTML, przyciąć ~8k znaków). Województwo: `organizationProvince` jako kod NUTS (np. PL41) - statyczna mapa na województwa.
- **TED**: POST `https://api.ted.europa.eu/v3/notices/search`, body `{ query, fields, page, limit }`; expert query: `(place-of-performance IN (POL)) AND (publication-date >= YYYYMMDD)`; bez filtra CPV w ingest (filtruje scoring, nie ingest). `notice-title`/`buyer-name` to słowniki językowe - klucz `pol`, fallback `eng`. Klucz: `publication-number`. Link: `links.html.POL`.
- **AI SDK v7: `generateObject` DEPRECATED** - używać `generateText` + `Output.object({ schema })` z `'ai'`, wynik w `result.output`. Model: `google('gemini-flash-latest')`.
- **Wspólny znormalizowany typ ogłoszenia**: mapery czyste, upsert po (source, sourceId).
- **Scoring**: czysta funkcja, wagi CPV (prefiksowo) > keywords ≈ region > budżet; brak wartości zamówienia NIE karze. Ranking w pamięci (skala ~setki rekordów).
- **Cache AI po (tenderId, profileHash)** - zmiana profilu inwaliduje bez migracji; martwe wiersze zostają (OK).
- **Bez `cacheComponents`** - strona dynamiczna, odświeżanie przez `revalidatePath`/`router.refresh()`.
- **Testy: Vitest tylko dla czystej logiki** (mapery, scoring, prompt/schema) - UI przez E2E (/agent-browser).
- **Next 16**: route handlers Web Request/Response, GET niecache'owany domyślnie; `proxy.ts` zamiast middleware (nieużywane). Breaking changes: czytać `node_modules/next/dist/docs/` przed kodowaniem.
- **Konwencje treści (CLAUDE.md)**: zakaz em dashy w tekstach widocznych, pełne polskie znaki.

## Notatki z Fazy 1

- **Dialekt drizzle-kit dla Turso to `"turso"`** (nie `"sqlite"`), z `dbCredentials: { url, authToken }`. `authToken` MUSI być `undefined` gdy nieużywany (pusty string `""` z `.env.local` wywala walidację drizzle-kit "Please provide required params") - stąd `process.env.TURSO_AUTH_TOKEN || undefined` zarówno w `drizzle.config.ts`, jak i `lib/db/index.ts`.
- **drizzle-kit CLI i `dotenv/config` ładują tylko plik `.env`**, nie `.env.local` - dodano `dotenv-cli` jako devDependency i skrypty `db:push`/`db:seed` jawnie wskazują `dotenv -e .env.local --`.
- JSON w SQLite: `text(col, { mode: "json" })` (rekomendacja Drizzle nad `blob` json) dla keywords/cpv/województw.
- `worthApplying` enum w schemacie zawiera polskie znaki (`'ostrożnie'`) zgodnie z konwencją CLAUDE.md.

## Zależności

- Fazy sekwencyjne: 1 → 2 → 3 → 4 → 5 → 6 (scoring wymaga schematu, UI wymaga scoringu, AI wymaga dialogu)
- `.env.local`: `TURSO_DATABASE_URL=file:local.db` (dev), `GOOGLE_GENERATIVE_AI_API_KEY` (Faza 5), `CRON_SECRET` (Faza 6)
- Zewnętrzne: API BZP i TED bez auth (zweryfikowane 2026-07-08); darmowy tier Gemini; konto Vercel + Turso (Faza 6)
- Odroczone do implementacji (z planu): dokładne wagi scoringu, wielokrotne kody w `cpvCode` BZP, nazwy pól TED deadline/wartość, wyciąganie wartości z `htmlBody`, pełna mapa NUTS→województwo

## Źródła
- Requirements doc: `docs/dev-brainstorms/2026-07-08-mvp-tendio-przetargi-requirements.md`
- Plan techniczny: `docs/plans/2026-07-08-001-feat-tendio-mvp-tender-matching-plan.md`
- Treść zadania: `resource.md`
