# Tendio MVP - dopasowanie przetargów z oceną AI — Plan

**Branch:** `feature/tendio-mvp`
**Ostatnia aktualizacja:** 2026-07-08

## Cele i zakres

MVP zadania rekrutacyjnego (deadline 13.07.2026, budżet 3-4h): ingest ogłoszeń z BZP + TED do SQLite (Turso), profil firmy z prefillem Nexor, deterministyczny scoring regułowy z rankingiem na dashboardzie, ocena AI (Gemini) on-demand z cache, deploy na Vercel z dziennym cronem.

Granice scope:
- Bez auth, powiadomień, archiwum/historii, parsowania załączników PDF
- Bez głębokiego importu (okno ~21 dni), bez wielu profili, bez `cacheComponents`
- Bez paginacji UI i i18n

## Fazy

### Faza 1 — Fundament danych (Unit 1)
Schemat Drizzle (tenders, company_profile, ai_assessments), klient libsql, konfiguracja drizzle-kit, idempotentny seed profilu Nexor. Akceptacja: `db:push` tworzy lokalną bazę, seed wstawia profil bez duplikacji.

### Faza 2 — Ingest BZP + TED (Unit 2)
Mapery źródeł jako czyste funkcje → wspólny znormalizowany typ, orkiestracja z upsertem po (source, sourceId), route handler refresh (POST z UI, GET z CRON_SECRET dla crona). Awaria jednego źródła nie blokuje drugiego. Akceptacja: refresh zapełnia bazę realnymi danymi z obu źródeł, idempotentnie.

### Faza 3 — Scoring i profil (Unit 3)
Czysta funkcja `scoreTender(profile, tender) → { score, reasons[] }` (CPV prefiksowo > keywords ≈ region > budżet), zapytanie rankingowe, server action edycji profilu. Test-first. Akceptacja: testy przechodzą, ogłoszenia PV/elektryka w Wielkopolsce scorują wyżej niż niepasujące.

### Faza 4 — Dashboard (Unit 4)
Strona główna: karta profilu z dialogiem edycji, lista rankingowana z badge'ami powodów, search/filtr client-side, przycisk Odśwież z toastem, stany puste i komunikaty błędów. Akceptacja: pełny flow klikalny, czytelne dlaczego ogłoszenie pasuje.

### Faza 5 — Ocena AI (Unit 5)
Dialog szczegółów ogłoszenia + server action oceny: `generateText` + `Output.object` (Zod schema: summary, worthApplying, fitScore, reasoning), model `gemini-flash-latest`, cache po (tenderId, profileHash), obsługa błędu z retry. Akceptacja: ocena sensownie odnosi się do treści, powtórne otwarcie bierze z cache.

### Faza 6 — Deploy (Unit 6)
Turso produkcyjnie, env na Vercel, `vercel.json` z cronem, README, ręczny refresh po deployu, weryfikacja E2E na produkcyjnym URL-u. Akceptacja: kryteria sukcesu spełnione na żywym URL-u.

## Kryteria akceptacji całości

- Na publicznym URL-u z profilem Nexor ogłoszenia typu "montaż paneli PV w Wielkopolsce" są wyżej niż niepasujące (np. meble biurowe)
- Ocena AI zwraca streszczenie + werdykt + 2-3 zdania uzasadnienia odnoszące się do treści ogłoszenia
- Dane z ≥2 realnych źródeł (BZP + TED)
- Flow profil → lista → filtr → ocena AI klikalny w <60 s
- Testy jednostkowe (mapery, scoring) przechodzą; build produkcyjny przechodzi

## Źródła
- Requirements doc: `docs/dev-brainstorms/2026-07-08-mvp-tendio-przetargi-requirements.md`
- Plan techniczny: `docs/plans/2026-07-08-001-feat-tendio-mvp-tender-matching-plan.md`
