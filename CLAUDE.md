@AGENTS.md

# Tendio — MVP zadania rekrutacyjnego

Narzędzie znajdujące firmom przetargi publiczne dopasowane do profilu działalności + ocena AI "czy warto startować". Pełna treść zadania: `resource.md`. Deadline: 13.07.2026, budżet czasowy 3–4h, deploy na publiczny URL (Vercel).

## Stack

- **Next.js 16.2.10** (App Router, React 19.2, React Compiler włączony w `next.config.ts`)
  - ⚠️ Breaking changes vs wiedza z treningu — czytaj `node_modules/next/dist/docs/` przed pisaniem kodu
  - m.in.: `proxy.ts` zamiast `middleware.ts`; nowy model cache (`cacheComponents` + dyrektywa `'use cache'`)
- **TypeScript 5**, **Tailwind CSS v4** (PostCSS, style w `app/globals.css`, brak tailwind.config)
- **shadcn/ui** na **@base-ui/react** (NIE Radix) — gotowe komponenty w `components/ui/`: button, card, input, badge, table, select, skeleton, separator, tabs, dialog, sonner
- **Drizzle ORM** + **@libsql/client** (Turso / lokalny SQLite `file:local.db`) — drizzle-kit w devDeps, brak jeszcze schematu i configu
- **Vercel AI SDK v7** (`ai`) + **@ai-sdk/google** (Gemini, darmowy tier)
- **Zod v4**, lucide-react, next-themes, sonner (toasty), CVA + tailwind-merge (`lib/utils.ts` → `cn()`)

## Env (`.env.example`)

- `TURSO_DATABASE_URL` (lokalnie: `file:local.db`, bez tokenu)
- `TURSO_AUTH_TOKEN`
- `GOOGLE_GENERATIVE_AI_API_KEY` (Google AI Studio)

## Komendy

- `npm run dev` — dev server
- `npm run build` — build produkcyjny
- `npm run lint` — eslint

## Struktura

- `app/` — App Router (na razie tylko layout + domyślny page z create-next-app)
- `components/ui/` — komponenty shadcn (dodawanie: `npx shadcn add <nazwa>`, config w `components.json`)
- `lib/` — utils (`cn()`); tu trafi db, schemat, logika dopasowania
- `resource.md` — treść zadania rekrutacyjnego

## Wymagania MVP (z resource.md)

1. Ingest ogłoszeń z API: BZP/e-Zamówienia (`https://ezamowienia.gov.pl/mo-board/api/v1/notices`, główne) i/lub TED (`https://api.ted.europa.eu/v3/notices/search`, POST) → zapis do bazy; refresh ręcznym przyciskiem lub cronem
2. Profil firmy: branża, słowa kluczowe, kody CPV, region
3. Dopasowanie ogłoszeń do profilu, posortowana lista na froncie (najlepsze u góry) + wyszukiwarka/filtr
4. Funkcja AI: streszczenie ogłoszenia + ocena "czy warto startować" (score + 2–3 zdania uzasadnienia)

Profil testowy: Nexor Sp. z o.o. — instalacje elektryczne i PV; słowa kluczowe: fotowoltaika, instalacja elektryczna, panele PV, pompa ciepła, oświetlenie, przyłącze; CPV: 09331200, 45311000, 45315300, 09332000; region: wielkopolskie + ościenne; budżet 50 000 – 2 000 000 zł.

## Konwencje treści

- **Em dashe zabronione** - używaj zwykłego myślnika `-` zamiast `—` we wszystkich tekstach widocznych dla użytkownika (JSX, metadata, stringi, dokumentacja)
- **Zawsze polskie znaki** - wszystkie teksty pisz z pełnymi polskimi znakami diakrytycznymi (ą, ć, ę, ł, ń, ó, ś, ź, ż); nigdy nie zastępuj ich odpowiednikami ASCII
