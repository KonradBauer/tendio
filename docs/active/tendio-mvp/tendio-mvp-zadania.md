# Tendio MVP - dopasowanie przetargów z oceną AI — Checklist zadań

**Branch:** `feature/tendio-mvp`
**Ostatnia aktualizacja:** 2026-07-08

---

## Faza 1 — Fundament danych ✅

- [x] Stwórz `lib/db/schema.ts`: tabele `tenders` (source + sourceId unikalny klucz złożony, tytuł, opis tekstowy, cpv JSON, województwo, miasto, zamawiający, wartość nullable, publicationDate, submittingOffersDate, link), `company_profile` (pojedynczy wiersz: branża, keywords JSON, cpv JSON, województwa JSON, budżet min/max), `ai_assessments` (tenderId, profileHash, fitScore, worthApplying, summary, reasoning, createdAt)
- [x] Stwórz `lib/db/index.ts` (klient drizzle-orm/libsql z `TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN`) i `drizzle.config.ts`
- [x] Stwórz `lib/db/seed.ts`: idempotentny seed profilu Nexor (keywords, CPV 09331200/45311000/45315300/09332000, wielkopolskie + ościenne, budżet 50k-2M)
- [x] Dodaj skrypty `db:push`, `db:seed` do `package.json`; dopisz `CRON_SECRET` do `.env.example`; utwórz `.env.local` z `TURSO_DATABASE_URL=file:local.db` (ręczne)
- [x] Weryfikacja: `db:push` tworzy `local.db` bez błędów; seed wstawia profil; ponowny seed nie duplikuje

---

## Faza 2 — Ingest BZP + TED ✅

- [x] Stwórz `lib/sources/types.ts`: znormalizowany typ ogłoszenia + typ wyniku ingestu `{ source, fetched, upserted, error? }`
- [x] Stwórz `lib/sources/bzp.ts`: GET `/mo-board/api/v1/notice` (NoticeType=ContractNotice, adaptacyjne okno czasowe zamiast paginacji - patrz notatka niżej); maper: strip HTML z `htmlBody` (~8k znaków), parse `cpvCode` (defensywnie na wiele kodów), mapa własnego kodu prowincji BZP→województwo
- [x] Stwórz `lib/sources/ted.ts`: POST v3/notices/search (query: POL + publication-date 21 dni, bez CPV; fields ograniczone, max 5 stron defensywnie); maper: tytuł/buyer z klucza `pol` fallback `eng`, place-of-performance → województwo lub null przy "POL"
- [x] Stwórz `lib/sources/ingest.ts`: orkiestracja obu źródeł (awaria jednego nie przerywa drugiego), upsert po (source, sourceId)
- [x] Stwórz `app/api/refresh/route.ts`: POST (z UI, bez auth - świadomie) + GET (cron, wymaga `Authorization: Bearer CRON_SECRET`), zwraca wynik per źródło
- [x] Skonfiguruj Vitest (`vitest.config.ts`, skrypt `test`); zapisz fixture'y z realnych odpowiedzi BZP i TED
- [x] Test: maper BZP - pełny rekord fixture → znormalizowany obiekt (tytuł, wielkopolskie z kodu PL30, CPV sparsowane, opis bez tagów HTML)
- [x] Test: maper BZP - brak `htmlBody`/`cpvCode` nie wywala mapera
- [x] Test: maper TED - słownik bez `pol` → fallback `eng`; "POL" → brak konkretnego województwa
- [x] Test: orkiestracja - błąd fetch jednego źródła → drugie przetworzone, error w wyniku (mock fetch)
- [x] Test (odkryte podczas Fazy 2): adaptacyjne okno BZP - poszerza się aż do napotkania limitu, potem używa ostatniego kompletnego wyniku; błąd HTTP rzuca wyjątek
- [x] Weryfikacja: ręczne wywołanie refresh zapełnia bazę realnymi ogłoszeniami z obu źródeł; ponowne wywołanie nie duplikuje - zweryfikowane ręcznie na żywym API (BZP 26 + TED 500 rekordów, drugie wywołanie bez duplikatów)

---

## Faza 3 — Scoring i profil ✅

- [x] Test: napisz `lib/matching/__tests__/score.test.ts` PRZED implementacją (test-first) - scenariusze: PV/wielkopolskie/09331200 wyżej niż meble/mazowieckie; prefiks CPV (45311200 pasuje do 45311000); keyword case-insensitive w opisie; brak wartości = brak kary budżetowej i brak reason 'budget'; poprawne reasons per kryterium
- [x] Stwórz `lib/matching/score.ts`: `scoreTender(profile, tender) → { score: 0-100, reasons: MatchReason[] }`, reasons `{ kind: 'cpv'|'keyword'|'region'|'budget', label }`
- [x] Stwórz `lib/queries.ts`: pobranie profilu + lista ogłoszeń scorowana w pamięci, posortowana malejąco
- [x] Stwórz `app/actions.ts`: server action zapisu profilu (walidacja Zod) + `revalidatePath('/')`
- [x] Weryfikacja: testy przechodzą (6/6); na realnych danych (526 ogłoszeń z bazy) top listy to elektryka/PV/OZE w pasujących regionach (score 65), dół to sprzęt medyczny/samochody/inne niepowiązane (score 0)

---

## Faza 4 — Dashboard ✅

- [x] Zmodyfikuj `app/page.tsx`: server component - fetch profil + ranking, layout dashboardu (+ `export const dynamic = "force-dynamic"`, patrz notatka niżej)
- [x] Zmodyfikuj `app/layout.tsx`: tytuł "Tendio", Toaster (sonner)
- [x] Stwórz `components/profile-card.tsx`: podgląd profilu + dialog edycji (branża, keywords, CPV, województwa, budżet)
- [x] Stwórz `components/tender-list.tsx` (client: search tekstowy + filtr "tylko dopasowane" + filtr źródła BZP/TED, komunikat braku wyników) i `components/tender-row.tsx` (tytuł, zamawiający, województwo, deadline, score + badge reasons, link do źródła)
- [x] Stwórz `components/refresh-button.tsx`: POST /api/refresh, toast z wynikiem per źródło (w tym błędy częściowe), `router.refresh()`
- [x] Dodaj stan pusty bazy: karta "Brak ogłoszeń - kliknij Odśwież"
- [x] Test: [E2E] otwórz /, sprawdź: profil Nexor widoczny, lista malejąco po score, badge przy top wynikach - zweryfikowane przez agent-browser
- [x] Test: [E2E] search "fotowoltaika" zawęża listę; losowy string → komunikat braku wyników - zweryfikowane przez agent-browser; **znaleziony i naprawiony bug**: search sprawdzał tylko tytuł, nie opis - dodano `description` do `TenderListItem` i filtra (patrz notatka niżej)
- [x] Test: [E2E] klik "Odśwież" → toast z liczbą pobranych - zweryfikowane: "Zaktualizowano ogłoszenia (BZP: 22, TED: 500)"
- [x] Test: [E2E] edycja profilu (zostaw tylko CPV 09331200) → ranking przeliczony - zweryfikowane przez agent-browser, top wynik zmienił się na ogłoszenie z CPV 09331200
- [ ] Weryfikacja: flow z Looma klikalny, czytelne dlaczego ogłoszenie pasuje

---

## Faza 5 — Ocena AI ✅

- [x] Stwórz `lib/ai/assess.ts`: schema Zod `{ summary, worthApplying: 'tak'|'ostrożnie'|'nie', fitScore: 0-100, reasoning }`, prompt PL (treść ogłoszenia przycięta + profil, instrukcja 2-3 zdań), wywołanie `generateText` + `Output.object`, model `gemini-2.5-flash-lite` (zmiana z planowanego `gemini-flash-latest` - patrz notatka niżej; NIE deprecated `generateObject`)
- [x] Stwórz `app/actions/assess.ts`: server action - lookup cache (tenderId, profileHash) → hit zwraca zapisane; miss → generacja + insert; błąd → zwrot błędu bez zapisu
- [x] Stwórz `components/tender-dialog.tsx`: metadane, treść (scroll), scoring regułowy z reasons, sekcja AI (skeleton podczas generacji, komunikat błędu + "Spróbuj ponownie"); auto-wywołanie oceny przy otwarciu (nie wymaga ręcznego kliknięcia)
- [x] Wpięto klikalność wiersza w `tender-row.tsx`/`tender-list.tsx` (dialog otwiera się po kliknięciu ogłoszenia - nie było jawnym zadaniem w checkliście, ale wymagane żeby R6 działało)
- [x] Test: odpowiedź modelu niezgodna ze schematem → błąd (walidacja schematu Zod bezpośrednio - 3 przypadki: fitScore poza zakresem, nieprawidłowy worthApplying, poprawna odpowiedź)
- [x] Test: prompt zawiera keywords profilu i tytuł ogłoszenia
- [x] Test (odkryte podczas Fazy 5): `computeProfileHash` - stabilny hash niezależnie od kolejności list, różny hash przy zmianie CPV
- [x] Test: [E2E] otwórz /, klik pierwsze ogłoszenie, ocena AI ładuje się automatycznie → streszczenie + werdykt + uzasadnienie - zweryfikowane na żywym Gemini API (klucz od użytkownika), sensowna treść PL odnosząca się do profilu
- [x] Test: [E2E] zamknij i otwórz ten sam dialog → ocena natychmiast (cache, bez ponownego wywołania AI) - zweryfikowane: identyczny wynik w ~200ms, w bazie dokładnie 1 wiersz na ogłoszenie
- [x] Weryfikacja: ocena dla ogłoszenia PV odwołuje się do profilu (fitScore 95, "tak", uzasadnienie wymienia CPV/region/budżet w teście skryptowym; fitScore 0 dla mebli biurowych - poprawnie odrzucone); powtórne otwarcie nie woła API (zweryfikowane licznikiem wierszy w bazie)

---

## Faza 6 — Deploy ✅

- [x] Stwórz `vercel.json`: cron GET /api/refresh, schedule `0 5 * * *`
- [x] Zaktualizuj `README.md`: opis, stack, env, uruchomienie + sekcja "świadome decyzje/odpuszczenia" (materiał pod Looma)
- [x] Utwórz bazę Turso, push schematu, seed profilu (ręczne - wykonane przez użytkownika + push/seed uruchomiony ze zdalnymi credentials)
- [x] Deploy na Vercel + env: `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `GOOGLE_GENERATIVE_AI_API_KEY`, `CRON_SECRET` (ręczne - użytkownik podłączył repo GitHub przez dashboard Vercel) - URL: https://tendio-alpha.vercel.app/
- [x] Wywołaj refresh na produkcji, żeby baza była pełna od razu (ręczne) - BZP: 461, TED: 500 rekordów
- [x] Test: [E2E] produkcyjny URL - pełny flow: lista z danymi, filtr, ocena AI - zweryfikowane przez agent-browser na żywym URL-u
- [x] Weryfikacja: kryteria akceptacji całości spełnione na produkcyjnym URL-u (ranking PV/elektryka > niepasujące, ocena AI z uzasadnieniem, ≥2 źródła, flow klikalny); build przechodzi (22/22 testy); cron skonfigurowany w `vercel.json`
