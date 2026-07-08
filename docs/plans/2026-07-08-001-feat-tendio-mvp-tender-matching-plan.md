---
title: "feat: Tendio MVP - tender matching with AI assessment"
type: feat
status: completed
date: 2026-07-08
origin: docs/dev-brainstorms/2026-07-08-mvp-tendio-przetargi-requirements.md
---

# feat: Tendio MVP - tender matching with AI assessment

## Przegląd

Budujemy MVP narzędzia dopasowującego przetargi publiczne do profilu firmy: ingest z BZP + TED do SQLite (Turso), deterministyczny scoring regułowy, dashboard z rankingiem i filtrem, ocena AI (Gemini) on-demand z cache, deploy na Vercel z dziennym cronem. Budżet: 3-4h, deadline 13.07.2026.

## Ujęcie problemu

Zadanie rekrutacyjne (zob. dokument źródłowy i `resource.md`). Firmy wykonawcze nie przeglądają setek ogłoszeń - narzędzie ma pokazać, które przetargi pasują do profilu i czy warto startować. Oceniane: żywy URL na prawdziwych danych, jakość dopasowania, sensowność AI, tempo vs jakość, świadome decyzje.

## Śledzenie wymagań

- R1. Ingest z BZP (główne) + TED (uzupełniające), upsert po identyfikatorze, zakres ~2-4 tygodnie wstecz → Unit 2
- R2. Przycisk "Odśwież" w UI + automatyczne odświeżenie raz dziennie → Unit 2, 4, 6
- R3. Jeden globalny profil firmy (branża, słowa kluczowe, CPV, województwa, budżet), edytowalny, prefill Nexor → Unit 1, 3, 4
- R4. Ranking scoringiem regułowym (CPV, słowa kluczowe, region, budżet) + widoczny wynik i powody (badge) → Unit 3, 4
- R5. Wyszukiwarka tekstowa + filtry; zmiana profilu przelicza ranking → Unit 3, 4
- R6. Dialog szczegółów + ocena AI (streszczenie, "czy warto", uzasadnienie), cache w bazie, inwalidacja przy zmianie profilu → Unit 5
- R7. Błąd źródła nie wywala apki (komunikat, stare dane zostają); błąd AI z możliwością ponowienia → Unit 2, 4, 5
- R8. Stany puste komunikowane (pusta baza → "Odśwież", brak wyników filtra) → Unit 4
- R9. Publiczny URL na prawdziwych danych → Unit 6

Kryteria sukcesu (ze źródła): ogłoszenia PV/elektryka w Wielkopolsce wyżej niż meble biurowe; ocena AI z sensownym uzasadnieniem; ≥2 realne źródła; flow klikalny w <60 s; realizacja 3-4h.

## Granice scope'u

Zob. źródło - bez: auth, powiadomień, archiwum/historii, parsowania załączników PDF, głębokiego importu, konfigurowalnych "województw ościennych", wielu profili. Dodatkowo (techniczne): bez `cacheComponents`, bez i18n, bez paginacji UI (lista i tak rankingowana, limit ~200-500 rekordów w bazie).

## Kontekst i research

### Relevantny kod i wzorce

- Repo = pusty scaffold; brak lokalnych wzorców. Konwencje: `CLAUDE.md` (em dashe zakazane, polskie znaki), komponenty shadcn w `components/ui/` (button, card, input, badge, table, select, skeleton, separator, tabs, dialog, sonner), `cn()` w `lib/utils.ts`.
- `docs/solutions/` nie istnieje - brak wiedzy instytucjonalnej.

### Referencje zewnętrzne (zweryfikowane na żywo 2026-07-08)

**BZP / e-Zamówienia** - endpoint faktycznie `.../mo-board/api/v1/notice` (liczba pojedyncza; `/notices` z treści zadania zwraca 404):
- GET, bez auth. Wymagane: `NoticeType` (np. `ContractNotice`), `PublicationDateFrom`, `PublicationDateTo` (ISO datetime). Opcjonalne: `PageSize` (max 500), `PageNumber`.
- Odpowiedź: goła tablica JSON. Kluczowe pola: `bzpNumber` (identyfikator do upsertu), `noticeNumber`, `noticeType`, `orderType` (Services/Works/Deliveries), `publicationDate`, `orderObject` (tytuł/przedmiot), `cpvCode` (string "63712400-7 (nazwa)", może zawierać wiele kodów po przecinku), `submittingOffersDate` (deadline), `organizationName`, `organizationCity`, `organizationProvince` (WŁASNY kod UZP `PL02`-`PL32` alfabetycznie, NIE NUTS - zweryfikowane, zob. `lib/sources/province-map.ts`), `tenderId` (ocds), `htmlBody` (pełna treść ogłoszenia HTML), `isTenderAmountBelowEU`.
- **BUG odkryty w Fazie 2 (2026-07-08): `PageNumber` jest ignorowany przez API** (strony 1/2/999 identyczne). Zaimplementowano obejście - adaptacyjne okno czasowe zamiast paginacji stron, zob. `lib/sources/bzp.ts` i kontekst zadania.
- Brak jawnego pola wartości zamówienia - ewentualnie w `htmlBody`; nazwa województwa tekstem w `htmlBody` (sekcja 1.5.4).

**TED v3** - POST `https://api.ted.europa.eu/v3/notices/search`, bez auth:
- Body: `{ "query": "(classification-cpv IN (09331200 45311000 ...)) AND (place-of-performance IN (POL)) AND (publication-date >= 20260624)", "fields": [...], "page": 1, "limit": 50 }`.
- Odpowiedź: `{ notices: [...], totalNoticeCount, iterationNextToken }`. Pola: `publication-number` (identyfikator), `notice-title` i `buyer-name` jako słowniki językowe (brać klucz `pol`, fallback `eng`), `classification-cpv` (tablica), `place-of-performance` (tablica NUTS, np. "PL416"), `publication-date`, `links.html.POL` (link do ogłoszenia).
- Pola deadline/wartość: testowane nazwy (`deadline-receipt-tender-date-lot`, `estimated-value-lot`) zwróciły null - dokładne nazwy do ustalenia w implementacji; MVP działa bez nich.

**AI SDK v7 (7.0.18)** - `generateObject` jest DEPRECATED. Poprawne API: `import { generateText, Output } from 'ai'` + `generateText({ model, output: Output.object({ schema: <zod> }), prompt })`, wynik typowany w `result.output` (bezpośrednia wartość, NIE Promise - zweryfikowane w Fazie 5). Provider: `@ai-sdk/google` 4.0.10, env `GOOGLE_GENERATIVE_AI_API_KEY`. Model: `gemini-2.5-flash-lite` - zweryfikowane 2026-07-08 na żywym API, że `gemini-flash-latest` i `gemini-2.0-flash*` zwracają błędy darmowego tieru (quota limit 0 / high demand) na koncie testowym.

**Next 16.2.10** (lokalne docs `node_modules/next/dist/docs/`): route handlers `route.ts` z Web Request/Response, GET niecache'owany domyślnie; `cacheComponents` jest opt-in - NIE włączamy; `proxy.ts` zamiast `middleware.ts` (nie potrzebujemy); server actions standardowo.

**Drizzle + libsql**: `drizzle-orm/libsql` + `createClient({ url, authToken })`; schemat przez `sqliteTable`; sync schematu przez `drizzle-kit push` (bez plików migracji - MVP).

**Vercel Cron**: `vercel.json` → `{ "crons": [{ "path": "/api/refresh", "schedule": "0 5 * * *" }] }`; cron wywołuje GET z nagłówkiem `Authorization: Bearer <CRON_SECRET>` (env ustawiany w Vercel).

## Kluczowe decyzje techniczne

- **Wspólny znormalizowany typ ogłoszenia**: mapery BZP i TED jako czyste funkcje → jeden kształt rekordu w bazie (`source` + `sourceId` jako klucz upsertu). Ułatwia scoring i UI, izoluje dziwactwa API.
- **Scoring regułowy jako czysta funkcja** `(profil, ogłoszenie) → { score, reasons[] }` (zob. źródło): wagi - zgodność CPV (prefiksowa, 8-cyfrowe kody) najwyższa, słowa kluczowe w tytule/treści średnia, region średnia, budżet niska (tylko gdy wartość znana; brak danych nie karze). Dokładne liczby wag - decyzja implementacyjna, funkcja pokryta testami.
- **Region**: profil trzyma listę województw; mapowanie kodów NUTS (BZP `organizationProvince`, TED `place-of-performance`) na województwa przez statyczną mapę prefiksów NUTS (PL41→wielkopolskie itd.). Proxy: region zamawiającego ≈ region realizacji - świadome uproszczenie MVP.
- **Ocena AI cache'owana z hashem profilu**: rekord oceny trzyma hash istotnych pól profilu; zmiana profilu unieważnia cache bez migracji danych (zob. źródło).
- **Treść dla AI**: z `htmlBody` (BZP) strip HTML → tekst, przycięty do sensownego limitu; TED - tytuł + metadane (pełna treść wymagałaby drugiego fetcha - odpuszczamy, MVP).
- **Bez `cacheComponents`**: dane zmienne, strona dynamiczna; odświeżanie widoku przez `revalidatePath` po mutacjach. Prostota > optymalizacja.
- **Testy: Vitest tylko dla czystej logiki** (mapery, scoring) - projekt nie ma test runnera; instalujemy vitest, testujemy to co niesie logikę biznesową, UI weryfikowane E2E przez `/agent-browser`.
- **Refresh jako route handler** `POST /api/refresh` (przycisk) i GET z `CRON_SECRET` (cron) - jedna logika, dwa wejścia.

## Otwarte pytania

### Rozwiązane podczas planowania

- Endpoint BZP: `/notice` z wymaganymi NoticeType + zakresem dat (zweryfikowane curl-em, treść zadania podaje URL zwracający 404).
- Structured output w AI SDK v7: `generateText` + `Output.object` (generateObject deprecated).
- Model AI: `gemini-2.5-flash-lite` - darmowy tier, wystarcza do streszczeń (patrz notatka wyżej o zmianie modelu).
- Scoring: deterministyczny, wagi CPV > keywords ≈ region > budżet, brak danych nie karze.

### Odroczone do implementacji

- Dokładne wagi scoringu i progi "pasuje/nie pasuje" - dostroić na realnych danych po pierwszym imporcie.
- Czy `cpvCode` w BZP może zawierać wiele kodów (separator) - sprawdzić na większej próbce; maper ma to obsłużyć defensywnie.
- Nazwy pól TED dla deadline/wartości - sprawdzić w implementacji; MVP działa bez nich.
- Wyciąganie wartości zamówienia z `htmlBody` BZP - tylko jeśli tanie (regex po sekcji); inaczej budżet scorowany wyłącznie gdy dostępny.
- Pełna mapa NUTS→województwo - zebrać przy implementacji (statyczna stała).

## Implementation Units

- [x] **Unit 1: Schemat danych, klient DB, seed profilu**

**Cel:** Baza gotowa: tabele ogłoszeń, profilu i ocen AI; klient db; profil Nexor w bazie.

**Wymagania:** R3 (fundament R1, R4, R6)

**Zależności:** Brak. Wymaga `.env.local` z `TURSO_DATABASE_URL=file:local.db`.

**Pliki:**
- Stwórz: `lib/db/schema.ts`, `lib/db/index.ts`, `drizzle.config.ts`, `lib/db/seed.ts`
- Modyfikuj: `package.json` (skrypty db:push, db:seed), `.env.example` (CRON_SECRET)

**Podejście:**
- Trzy tabele: `tenders` (source, sourceId - unikalny klucz złożony, tytuł, opis/treść tekstowa, cpv jako JSON, województwo, miasto, zamawiający, wartość nullable, daty publikacji/składania, link), `company_profile` (pojedynczy wiersz: branża, keywords JSON, cpv JSON, województwa JSON, budżet min/max), `ai_assessments` (tenderId, profileHash, score, worthApplying, summary, reasoning, createdAt).
- Seed idempotentny: wstawia profil Nexor tylko gdy tabela pusta (wielkopolskie + lubuskie, zachodniopomorskie, pomorskie, kujawsko-pomorskie, łódzkie, dolnośląskie, opolskie).

**Wzorce do naśladowania:** brak lokalnych - konwencje Drizzle sqlite z docs.

**Scenariusze testowe:**
- [Unit] (w ramach Unit 3 testów scoringu używa się typów z tego schematu - osobne testy schematu zbędne)

**Weryfikacja:**
- `db:push` tworzy `local.db` bez błędów; seed wstawia profil; ponowny seed nie duplikuje.

- [x] **Unit 2: Ingest BZP + TED z upsertem i endpoint refresh**

**Cel:** Jedno wywołanie pobiera ogłoszenia z obu źródeł, normalizuje i upsertuje do bazy; dostępne jako route handler dla przycisku i crona.

**Wymagania:** R1, R2, R7

**Zależności:** Unit 1

**Pliki:**
- Stwórz: `lib/sources/types.ts` (znormalizowany kształt), `lib/sources/bzp.ts`, `lib/sources/ted.ts`, `lib/sources/ingest.ts` (orkiestracja + upsert), `app/api/refresh/route.ts`
- Test (unit): `lib/sources/__tests__/bzp.test.ts`, `lib/sources/__tests__/ted.test.ts` (mapery na fixture'ach z realnych odpowiedzi), konfiguracja: `vitest.config.ts` + skrypt `test` w `package.json`

**Podejście:**
- BZP: GET `/notice`, NoticeType=ContractNotice, okno dat 21 dni wstecz, pętla po PageNumber aż pusta strona, limit stron defensywny. Maper: strip HTML z `htmlBody` → tekst opisu (przycięty ~8k znaków), parse `cpvCode`, mapowanie `organizationProvince` przez stałą NUTS→województwo.
- TED: POST z expert query - kraj POL + publication-date za ostatnie 21 dni; bez filtra CPV w query (dane mają być w bazie niezależnie od profilu - filtruje scoring, nie ingest); `fields` ograniczone do potrzebnych; tytuł/buyer z klucza `pol` fallback `eng`; iteracja po `page` do `totalNoticeCount` z limitem defensywnym.
- Upsert po (source, sourceId): insert on conflict update. Awaria jednego źródła nie przerywa drugiego - wynik per źródło `{ source, fetched, upserted, error? }` zwracany w JSON.
- Route: POST (z UI) oraz GET (cron) - GET wymaga `Authorization: Bearer CRON_SECRET`; POST bez auth (publiczne demo, świadomie).

**Scenariusze testowe:**
- [Unit] Maper BZP: pełny rekord z fixture → znormalizowany obiekt (id, tytuł, województwo z kodu PL41→wielkopolskie, CPV sparsowane, opis bez tagów HTML)
- [Unit] Maper BZP: brak `htmlBody`/`cpvCode` nie wywala mapera (pola opcjonalne)
- [Unit] Maper TED: słownik językowy bez `pol` → fallback `eng`; `place-of-performance` z "POL" (cały kraj) → brak konkretnego województwa
- [Unit] Orkiestracja: błąd fetch jednego źródła → drugie źródło przetworzone, error w wyniku (mock fetch)

**Weryfikacja:**
- Ręczne wywołanie refresh zapełnia bazę realnymi ogłoszeniami z obu źródeł; ponowne wywołanie nie duplikuje.

- [x] **Unit 3: Scoring regułowy + zapytanie rankingowe + akcje profilu**

**Cel:** Funkcja scoringu z powodami dopasowania, posortowana lista dla UI, edycja profilu.

**Wymagania:** R3, R4, R5

**Zależności:** Unit 1 (typy), Unit 2 (dane do ręcznej weryfikacji)

**Pliki:**
- Stwórz: `lib/matching/score.ts`, `lib/queries.ts` (pobranie profilu + rankingowana lista), `app/actions.ts` (server action: zapis profilu, trigger refresh, revalidatePath)
- Test (unit): `lib/matching/__tests__/score.test.ts`

**Podejście:**
- `scoreTender(profile, tender) → { score: 0-100, reasons: MatchReason[] }`; reasons typu `{ kind: 'cpv' | 'keyword' | 'region' | 'budget', label }` - UI renderuje z tego badge.
- CPV: dopasowanie prefiksowe (np. profil 45311000 vs ogłoszenie 45311200); keywords: case-insensitive w tytule + opisie; region: województwo ogłoszenia w liście profilu; budżet: tylko gdy wartość znana.
- Ranking liczony w pamięci po pobraniu z bazy (skala ~kilkaset rekordów - bez SQL-owego scoringu).
- Zapis profilu przelicza się sam (scoring on-read), inwaliduje oceny AI przez zmianę hasha profilu.

**Notatka wykonawcza:** scoring pisany test-first - czysta funkcja, scenariusze znane z góry (profil Nexor z zadania).

**Scenariusze testowe:**
- [Unit] Ogłoszenie "montaż paneli PV, wielkopolskie, CPV 09331200" scoruje wyżej niż "dostawa mebli biurowych, mazowieckie" (przykład wprost z zadania)
- [Unit] Dopasowanie prefiksowe CPV (45311200 pasuje do profilowego 45311000)
- [Unit] Keyword "fotowoltaika" znalezione w opisie mimo wielkich liter w treści
- [Unit] Ogłoszenie bez wartości zamówienia: brak kary budżetowej, brak reason 'budget'
- [Unit] Wynik zawiera poprawne reasons dla każdego trafionego kryterium

**Weryfikacja:**
- Testy przechodzą; na realnych danych top listy to elektryka/PV/oświetlenie, nie meble.

- [x] **Unit 4: Dashboard - lista rankingowana, profil, filtr, refresh, stany puste**

**Cel:** Kompletny front: profil edytowalny, lista z score i badge'ami, wyszukiwarka, przycisk Odśwież, stany puste i błędy.

**Wymagania:** R2 (przycisk), R3, R4, R5, R7 (komunikaty), R8

**Zależności:** Unit 3

**Pliki:**
- Stwórz: `components/profile-card.tsx` (podgląd + dialog edycji), `components/tender-list.tsx` (client: search/filtr lokalny), `components/tender-row.tsx`, `components/refresh-button.tsx`
- Modyfikuj: `app/page.tsx` (server component: fetch profil + ranking), `app/layout.tsx` (tytuł, Toaster z sonner)
- Test (e2e): `Scenariusz: pełny flow dashboardu przez /agent-browser`

**Podejście:**
- Server component pobiera profil + rankingowaną listę; interaktywność (search, dialog, refresh) w client components.
- Search/filtr client-side po załadowanej liście (dane już w przeglądarce, ~setki rekordów): pole tekstowe + filtr "tylko dopasowane" (score > próg) + filtr źródła (BZP/TED).
- Refresh: przycisk woła POST /api/refresh, toast (sonner) z wynikiem per źródło (w tym błędy częściowe - R7), potem router.refresh().
- Stany puste: baza pusta → karta "Brak ogłoszeń - kliknij Odśwież"; filtr bez wyników → komunikat.
- Wiersz: tytuł, zamawiający, województwo, deadline składania, score jako liczba + badge reasons (CPV/słowo/region/budżet), link do ogłoszenia u źródła.

**Wzorce do naśladowania:** komponenty shadcn z `components/ui/`, toasty sonner, `cn()`.

**Scenariusze testowe:**
- [E2E] Otwórz /, sprawdź: profil Nexor widoczny, lista posortowana malejąco po score, badge przy top wynikach
- [E2E] Wpisz "fotowoltaika" w search, sprawdź że lista się zawęża; wpisz losowy string, sprawdź komunikat braku wyników
- [E2E] Kliknij "Odśwież", sprawdź toast z liczbą pobranych ogłoszeń
- [E2E] Otwórz edycję profilu, usuń wszystkie CPV poza 09331200, zapisz, sprawdź że ranking się przeliczył

**Weryfikacja:**
- Flow z Looma klikalny: profil → lista → filtr; czytelne dlaczego coś pasuje.

- [x] **Unit 5: Dialog szczegółów + ocena AI z cache**

**Cel:** Klik w ogłoszenie otwiera szczegóły; przycisk uruchamia ocenę AI (streszczenie + "czy warto startować"), wynik zapisany i pokazywany z cache.

**Wymagania:** R6, R7 (błąd AI)

**Zależności:** Unit 4

**Pliki:**
- Stwórz: `components/tender-dialog.tsx`, `app/actions/assess.ts` (server action: sprawdź cache → wywołaj Gemini → zapisz), `lib/ai/assess.ts` (prompt + schema Zod)
- Test (unit): `lib/ai/__tests__/assess.test.ts` (budowa promptu + walidacja schematu odpowiedzi; wywołanie modelu zamockowane)
- Test (e2e): `Scenariusz: ocena AI w dialogu`

**Podejście:**
- Schema Zod: `{ summary: string, worthApplying: 'tak' | 'ostrożnie' | 'nie', fitScore: number 0-100, reasoning: string }`. Wywołanie: `generateText` + `Output.object` (NIE deprecated `generateObject`), model `gemini-2.5-flash-lite`.
- Prompt po polsku: treść ogłoszenia (przycięta) + profil firmy; instrukcja: 2-3 zdania uzasadnienia odnoszące się do treści.
- Cache: lookup po (tenderId, profileHash); hit → zwrot bez wywołania AI; miss → generacja + insert.
- Błąd/timeout AI → server action zwraca błąd, dialog pokazuje komunikat + przycisk "Spróbuj ponownie".
- Dialog: sekcje - metadane, treść (scroll), wynik scoringu regułowego z reasons, sekcja AI (skeleton podczas generacji).

**Scenariusze testowe:**
- [Unit] Odpowiedź modelu niezgodna ze schematem → akcja zwraca błąd, nic nie zapisane w cache
- [Unit] Prompt zawiera słowa kluczowe profilu i tytuł ogłoszenia
- [E2E] Otwórz /, kliknij pierwsze ogłoszenie, kliknij "Oceń AI", sprawdź streszczenie + werdykt + uzasadnienie
- [E2E] Zamknij i otwórz ten sam dialog, sprawdź że ocena pojawia się natychmiast (cache, bez skeletonu)

**Weryfikacja:**
- Ocena dla ogłoszenia PV odwołuje się do profilu (sensowność); powtórne otwarcie nie woła API.

- [x] **Unit 6: Deploy - Vercel + Turso + cron + finalna weryfikacja** - https://tendio-alpha.vercel.app/

**Cel:** Aplikacja żyje pod publicznym URL-em na produkcyjnej bazie, cron odświeża dane dziennie.

**Wymagania:** R2 (cron), R9

**Zależności:** Unit 1-5

**Pliki:**
- Stwórz: `vercel.json` (cron na GET /api/refresh, np. 5:00 UTC)
- Modyfikuj: `README.md` (krótko: co to, jak uruchomić, decyzje)

**Podejście:**
- Baza produkcyjna: Turso (darmowy tier) - utworzenie bazy, push schematu, seed profilu.
- Env na Vercel: `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `GOOGLE_GENERATIVE_AI_API_KEY`, `CRON_SECRET`.
- Po deployu: ręczny refresh, żeby baza była pełna od razu (nie czekać na cron).

**Scenariusze testowe:**
- [E2E] Otwórz produkcyjny URL, sprawdź pełny flow: lista z danymi, filtr, ocena AI działa na produkcji

**Weryfikacja:**
- Kryteria sukcesu ze źródła spełnione na produkcyjnym URL-u; build przechodzi; cron widoczny w konfiguracji Vercel.

## Wpływ systemowy

- **Graf interakcji:** UI → server actions (profil, ocena AI) i route handler (refresh) → Drizzle → libsql; ocena AI → Gemini. Cron → GET /api/refresh.
- **Propagacja błędów:** błędy źródeł agregowane per źródło w wyniku refresh (toast, R7); błąd AI → komunikat w dialogu z retry; błędy DB → error boundary Next (domyślny, wystarczy na MVP).
- **Ryzyka cyklu życia stanu:** upsert idempotentny (bez duplikatów przy równoczesnym cron+przycisk); cache AI unieważniany hashem profilu - stare oceny zostają jako martwe wiersze (akceptowalne, bez cleanupu).
- **Parytet surface API:** refresh dostępny z UI (POST) i crona (GET+secret) - jedna funkcja ingest, brak dryfu.

## Ryzyka i zależności

- **API BZP/TED**: limity nieznane; okno 21 dni + defensywny limit stron ogranicza wolumen. Padnięcie źródła → degradacja opisana w R7 (i na wideo - to punktowane).
- **Darmowy tier Gemini**: limit requestów/min - ocena on-demand + cache minimalizuje wywołania.
- **Budżet czasowy 3-4h**: TED to stretch (osobny maper) - w razie obsuwy: degradacja do samego BZP (decyzja ze źródła), TED-owy kod zostaje za flagą "source failed".
- **Windows dev**: curl wymagał `--ssl-no-revoke` do ezamowienia.gov.pl - fetch z Node nie używa schannel, nie powinno dotyczyć aplikacji; jeśli jednak TLS problem na Vercel/lokalnie, odnotować i obsłużyć jako błąd źródła.
- **Publiczny POST /api/refresh bez auth**: świadome ryzyko demo (ktoś może spamować refresh); mitygacja zbędna na MVP, wspomnieć na wideo.

## Dokumentacja / Notatki operacyjne

- README: 5-10 linii (opis, stack, env, uruchomienie) + sekcja "świadome decyzje/odpuszczenia" - gotowy materiał pod Looma.

## Źródła i referencje

- **Dokument źródłowy:** [docs/dev-brainstorms/2026-07-08-mvp-tendio-przetargi-requirements.md](../dev-brainstorms/2026-07-08-mvp-tendio-przetargi-requirements.md)
- Treść zadania: `resource.md`
- API zweryfikowane curl-em 2026-07-08 (przykłady odpowiedzi w sekcji Referencje zewnętrzne)
- Docs lokalne: `node_modules/next/dist/docs/`, typy `node_modules/ai/dist/index.d.ts`, `node_modules/@ai-sdk/google/dist/index.d.ts`
