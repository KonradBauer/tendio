# Tendio

MVP narzędzia, które znajduje firmom przetargi publiczne dopasowane do profilu działalności i ocenia, czy warto w nich startować. Zadanie rekrutacyjne (treść: `resource.md`).

## Co robi

1. Pobiera aktualne ogłoszenia z dwóch publicznych źródeł: BZP/e-Zamówienia (krajowe) i TED (unijne), zapisuje je do bazy.
2. Pozwala zdefiniować profil firmy (branża, słowa kluczowe, kody CPV, województwa, budżet).
3. Dopasowuje ogłoszenia do profilu deterministycznym scoringiem (0-100) z widocznymi powodami dopasowania (kod CPV, słowo kluczowe, region, budżet) i pokazuje posortowaną listę z wyszukiwarką i filtrami.
4. Dla wybranego ogłoszenia generuje ocenę AI (Gemini): streszczenie + werdykt "czy warto startować" z uzasadnieniem, zapamiętywaną w bazie.

## Stack

Next.js 16 (App Router) + React 19, TypeScript, Tailwind v4, shadcn/ui (na @base-ui/react), Drizzle ORM + libsql (Turso/SQLite), Vercel AI SDK v7 + Gemini, Zod v4, Vitest.

## Uruchomienie lokalne

```bash
npm install
cp .env.example .env.local
# uzupełnij .env.local: TURSO_DATABASE_URL=file:local.db, GOOGLE_GENERATIVE_AI_API_KEY, CRON_SECRET
npm run db:push
npm run db:seed
npm run dev
```

Testy: `npm test`. Lint: `npm run lint`.

## Zmienne środowiskowe

Zobacz `.env.example`:
- `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN` - lokalnie `file:local.db` bez tokenu; produkcyjnie baza Turso.
- `GOOGLE_GENERATIVE_AI_API_KEY` - klucz z Google AI Studio (darmowy tier).
- `CRON_SECRET` - zabezpiecza endpoint `/api/refresh` wywoływany przez Vercel Cron.

## Świadome decyzje i odpuszczenia

- **Bez auth/kont użytkowników** - jeden globalny, edytowalny profil firmy. Publiczny dashboard.
- **Bez powiadomień** (email/push) o nowych pasujących przetargach.
- **Bez archiwum i historii zmian** ogłoszeń - tylko aktualne, upsert nadpisuje.
- **Bez pobierania załączników** (SIWZ/PDF) - AI ocenia wyłącznie treść ogłoszenia z API źródła.
- **Okno ingestu ograniczone** (BZP: adaptacyjnie do ~kilkuset najświeższych rekordów, TED: 21 dni / max 5 stron) - nie pełny import historyczny, żeby uniknąć przeciążenia API i utrzymać responsywność.
- **BZP API ma realny bug**: parametr `PageNumber` jest ignorowany przez serwer (zweryfikowane na żywo). Zamiast paginacji stron zastosowano adaptacyjne poszerzanie okna czasowego (od 3h, podwajane aż do limitu odpowiedzi), które gwarantuje kompletność danych bez polegania na zepsutej funkcji API.
- **Wyszukiwarka to dosłowne dopasowanie substring** (tytuł + opis) - bez stemmingu polskiej odmiany słów. W realnym produkcie: pełnotekstowe wyszukiwanie z obsługą fleksji.
- **Region dopasowywany po województwie zamawiającego**, nie realizacji zamówienia - świadome uproszczenie MVP.

## Jak bym to skalował dalej

- Paginacja listy ogłoszeń (cursor-based) z lazy prefetchem kolejnej strony przy zbliżaniu się do końca widoku - obecnie cała lista (setki rekordów) ładuje się i renderuje naraz po stronie klienta; przy dalszym wzroście wolumenu danych ograniczyłoby to czas ładowania i pamięć przeglądarki.
- Pełnotekstowe wyszukiwanie (np. Postgres `tsvector` / trigram) zamiast dosłownego substring.
- Kolejka/worker do ingestu zamiast synchronicznego route handlera - równoległe pobieranie wielu okien czasowych z BZP, retry z backoffem dla TED.
- Powiadomienia (email/webhook) o nowych ogłoszeniach powyżej progu dopasowania.
- Wiele profili firm z rolami/dostępem.
- Parsowanie załączników (SIWZ) do głębszej oceny AI.
