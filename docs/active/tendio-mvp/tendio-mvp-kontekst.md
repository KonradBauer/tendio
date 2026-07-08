# Tendio MVP - dopasowanie przetargów z oceną AI — Kontekst

**Branch:** `feature/tendio-mvp`
**Ostatnia aktualizacja:** 2026-07-08 (Faza 6 ukończona - MVP wdrożone)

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

- **BZP endpoint to `/mo-board/api/v1/notice`** (liczba pojedyncza!) - `/notices` z treści zadania zwraca 404. Wymagane: `NoticeType=ContractNotice`, `PublicationDateFrom/To` (ISO). Klucz: `bzpNumber`. Treść w `htmlBody` (strip HTML, przyciąć ~8k znaków).
- **BUG w BZP API (odkryty i obejście w Fazie 2): `PageNumber` jest całkowicie ignorowany.** Zweryfikowane na żywo 2026-07-08: strony 1, 2 i 999 zwracają identyczny pierwszy rekord - serwer nie implementuje paginacji mimo przyjmowania parametru. Max `PageSize=500` (walidacja API), sortowanie odpowiedzi rosnąco po `publicationDate` (najstarsze najpierw w oknie). Naiwna pętla po stronach (pierwotne podejście z planu) powodowała pobranie tego samego rekordu 20x - w bazie lądowało tylko ~100 unikalnych mimo "fetched: 2000". **Rozwiązanie:** `lib/sources/bzp.ts` implementuje adaptacyjne okno czasowe - startuje od 3h, podwaja aż wynik osiągnie limit 500 (sygnał obcięcia), używa ostatniego kompletnego (nieobciętego) okna. Gwarantuje brak luk i maksymalną świeżość bez potrzeby działającej paginacji. To dokładnie scenariusz "API sprawia problem" z treści zadania - materiał do Looma.
- **Województwo z BZP NIE jest kodem NUTS.** `organizationProvince` to własny schemat UZP: `PL02`..`PL32` w kolejności alfabetycznej województw (krok 2), np. `PL04`=kujawsko-pomorskie, `PL30`=wielkopolskie. Zweryfikowane na >100 żywych rekordach. Mapa w `lib/sources/province-map.ts` (`BZP_PROVINCE_MAP`). TED natomiast używa prawdziwych kodów NUTS (`place-of-performance`, np. "PL416") - osobna mapa po prefiksie NUTS2 (`TED_NUTS2_PROVINCE_MAP`).
- **TED**: POST `https://api.ted.europa.eu/v3/notices/search`, body `{ query, fields, page, limit }`; expert query: `(place-of-performance IN (POL)) AND (publication-date >= YYYYMMDD)`; bez filtra CPV w ingest (filtruje scoring, nie ingest). `notice-title`/`buyer-name` to słowniki językowe - klucz `pol`, fallback `eng`. Klucz: `publication-number`. Link: `links.html.POL`.
- **AI SDK v7: `generateObject` DEPRECATED** - używać `generateText` + `Output.object({ schema })` z `'ai'`, wynik w `result.output` (typ bezpośredni, NIE Promise - to `StreamTextResult.output` jest Promise). Zweryfikowane 2026-07-08 na żywym API.
- **Model Gemini: `gemini-flash-latest` i `gemini-2.0-flash*` NIE działają na darmowym tierze klucza testowego** - zwracają "high demand"/"quota exceeded, limit: 0". Działający model: `gemini-2.5-flash-lite` (i `gemini-2.5-flash`) - zweryfikowane bezpośrednim wywołaniem API. Klucz API użytkownika miał format `AQ.Ab8...` (nie standardowy `AIzaSy...`) - działa mimo nietypowego formatu.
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

## Notatki z Fazy 2

- TED `page`/`limit` paginacja DZIAŁA poprawnie (zweryfikowane: strona 1 i 2 zwracają różne rekordy) - w przeciwieństwie do BZP.
- Podczas testów wielokrotnych wywołań pod rząd TED API raz zwrócił `429` (rate limit) - dokładnie scenariusz obsłużony przez R7 (błąd jednego źródła nie blokuje drugiego). `MAX_PAGES` dla TED zmniejszone z 20 do 5, żeby ograniczyć ryzyko przy normalnym użytkowaniu (refresh z UI/crona, nie stress test).
- Realny smoke test na żywych danych (2026-07-08): BZP ~25-26 rekordów (bieżące realne okno), TED 500 rekordów; drugie wywołanie refresh nie zduplikowało rekordów (upsert po `source`+`sourceId` działa poprawnie).
- `onConflictDoUpdate({ target: [tenders.source, tenders.sourceId], ... })` - drizzle-orm poprawnie obsługuje złożony klucz unikalny jako target.

## Notatki z Fazy 3

- Wagi scoringu: CPV 40, keyword 25, region 25, budżet 10 (suma=100 gdy wszystko trafione). Dopasowanie CPV po "znaczącym prefiksie" (obcięte końcowe zera profilowego kodu, np. 45311000→"45311", sprawdzane przez `startsWith` na kodzie ogłoszenia) - matematycznie zgodne z hierarchiczną strukturą CPV (klasa/kategoria).
- `getRankedTenders()` zwraca 0 punktów i pustą listę `reasons` gdy profil jeszcze nie istnieje (nie wywala się).
- Zapis profilu (`app/actions.ts`) obsługuje zarówno insert (pierwszy zapis) jak i update (po `id`, bo profil to pojedynczy wiersz) - `db.update(...).where()` bez warunku był błędem, poprawione na `eq(companyProfile.id, existing.id)`.
- Sanity check na 526 realnych ogłoszeniach z bazy (z Fazy 2): top wyniki (score 65) to instalacje elektryczne/fotowoltaika/OZE w pasujących województwach, dół (score 0) to niepowiązane kategorie (sprzęt medyczny, samochody, sprzęt laboratoryjny) - scoring działa zgodnie z oczekiwaniami.

## Notatki z Fazy 4

- **`app/page.tsx` wymaga `export const dynamic = "force-dynamic"`.** Bez tego Next 16 (bez `cacheComponents`) prerenderuje stronę raz przy buildzie, bo nie wykrywa wywołań do bazy (Drizzle/libsql) jako źródła dynamiczności - wykrywa tylko `fetch()`/`cookies()`/`headers()`. Skutek bez tej flagi: przycisk "Odśwież" i edycja profilu nie pokazywałyby nowych danych na produkcji (`next build && next start`/Vercel) - w `next dev` problem jest niewidoczny, bo dev server zawsze renderuje na żywo. Wykryte przez inspekcję outputu `next build` (strona oznaczona `○` zamiast `ƒ`), nie przez runtime error.
- **Bug znaleziony przez E2E (agent-browser): wyszukiwarka sprawdzała tylko `tender.title`.** Zapytanie "fotowoltaika" (dokładnie słowo kluczowe z profilu) dawało 0 wyników, mimo że lista miała mnóstwo trafień PV - bo tytuły zawierają odmienione formy ("fotowoltaicznych", "fotoelektryczne"), nie dokładnie "fotowoltaika". Naprawione częściowo: `TenderListItem` niesie teraz `description`, filtr sprawdza `title + description`. Pozostałe ograniczenie (świadomie zaakceptowane, nie naprawiane): to nadal dosłowne dopasowanie substring, bez stemmingu - polska odmiana słów (np. szukanie dokładnie "fotowoltaika" nominatiwu) może nie trafić w tytuł zawierający tylko formy przymiotnikowe. Materiał do wideo "co odpuściłem".
- Base UI `Dialog` sterowany kontrolowanym stanem (`open`/`onOpenChange`) - przycisk otwierający NIE musi być `DialogTrigger`, wystarczy zwykły `Button` z `onClick={() => setIsOpen(true)}` jako rodzeństwo (nie dziecko) komponentu `Dialog`.
- Pełny flow zweryfikowany przez `agent-browser` na żywym dev serverze: profil, ranking, search, pusty wynik, refresh+toast, edycja profilu+re-ranking - wszystko działa poprawnie po naprawie buga z search.
- Po testach E2E profil w lokalnej bazie przywrócony do oryginalnych 4 kodów CPV Nexor (test tymczasowo zmieniał na 1 kod).

## Notatki z Fazy 5

- **Reset stanu przy zmianie ogłoszenia w dialogu: `key={tender.id}` zamiast ręcznego `setState` w efekcie.** React Compiler ESLint (`react-hooks/set-state-in-effect`) blokuje synchroniczne wywołania `setState` na początku efektu (cascading renders). Rozwiązanie: wydzielony `TenderDialogBody` renderowany z `key={tender.id}` - React remountuje komponent przy zmianie ogłoszenia, dając świeży stan początkowy bez potrzeby ręcznego resetu.
- **Ocena AI auto-wywoływana przy otwarciu dialogu** (nie czeka na klik użytkownika) - zgodnie z wymaganym zachowaniem cache ("otwórz ponownie → natychmiast bez skeletonu").
- Klikalność wiersza (`onClick` na `Card` w `tender-row.tsx`) wymagała `e.stopPropagation()` na linku "Zobacz ogłoszenie", żeby klik w link nie otwierał też dialogu.
- Pełny flow zweryfikowany na żywym Gemini API przez `agent-browser`: ocena PV (fitScore 65, "ostrożnie", sensowne uzasadnienie) w ~kilka sekund, ponowne otwarcie tego samego ogłoszenia → identyczny wynik w ~200ms (cache). Baza: dokładnie 1 wiersz `ai_assessments` na ogłoszenie mimo wielokrotnego otwierania.
- Klucz `GOOGLE_GENERATIVE_AI_API_KEY` użytkownika zapisany w `.env.local` (gitignored) - będzie potrzebny też jako zmienna środowiskowa na Vercel w Fazie 6.

## Notatki z Fazy 6

- **Produkcyjny URL: https://tendio-alpha.vercel.app/** - deploy przez dashboard Vercel (import repo GitHub `KonradBauer/tendio`, branch `main`).
- **Turso CLI nie ma natywnego builda na Windows** (tylko macOS/Linux, release GitHub bez artefaktu Windows) - baza produkcyjna założona przez dashboard turso.tech, schemat i seed wypchnięte lokalnie przez `drizzle-kit push` / `tsx lib/db/seed.ts` z tymczasowo ustawionymi zmiennymi środowiskowymi wskazującymi na zdalną bazę (nie zapisane w `.env.local`, które nadal wskazuje na `file:local.db` do dev).
- **Problem TLS na Windows z narzędziami curl/git używającymi backendu openssl** (ten sam objaw co wcześniej z ezamowienia.gov.pl): `curl` zwracał "SSL certificate problem: unable to get local issuer certificate" dla GitHuba i dla produkcyjnego URL-u Vercel. Obejście: `--ssl-no-revoke` dla curl, `-c http.sslBackend=schannel` dla git (per-komenda, nie zmieniono globalnej konfiguracji). Prawdopodobna przyczyna: lokalny proxy/antywirus przechwytujący TLS.
- **`node -e` (CommonJS require) z pakietami ESM-first (`ai`, `@ai-sdk/google`) zawiesza się bez błędu** - użyj `tsx` do jednorazowych skryptów testowych zamiast `node -e`.
- Zmergowano `feature/tendio-mvp` do `main` (fast-forward) i wypchnięto oba branche na GitHub przed podłączeniem Vercel.
- Seed na produkcyjnej bazie kończy się asercją libuv (`UV_HANDLE_CLOSING`) przy zamykaniu procesu na Windows - to bug w natywnych bindingach libsql przy cleanup, nie w naszej logice; zapis do bazy kończy się sukcesem PRZED crashem (zweryfikowane odczytem z bazy).

## Zależności

- Fazy sekwencyjne: 1 → 2 → 3 → 4 → 5 → 6 (scoring wymaga schematu, UI wymaga scoringu, AI wymaga dialogu)
- `.env.local`: `TURSO_DATABASE_URL=file:local.db` (dev), `GOOGLE_GENERATIVE_AI_API_KEY` (Faza 5), `CRON_SECRET` (Faza 6)
- Zewnętrzne: API BZP i TED bez auth (zweryfikowane 2026-07-08); darmowy tier Gemini; konto Vercel + Turso (Faza 6)
- Odroczone do implementacji (z planu): dokładne wagi scoringu, wielokrotne kody w `cpvCode` BZP, nazwy pól TED deadline/wartość, wyciąganie wartości z `htmlBody`, pełna mapa NUTS→województwo

## Źródła
- Requirements doc: `docs/dev-brainstorms/2026-07-08-mvp-tendio-przetargi-requirements.md`
- Plan techniczny: `docs/plans/2026-07-08-001-feat-tendio-mvp-tender-matching-plan.md`
- Treść zadania: `resource.md`
