---
date: 2026-07-08
topic: mvp-tendio-przetargi
---

# MVP Tendio - dopasowanie przetargów publicznych do profilu firmy

## Problem

Zadanie rekrutacyjne (pełna treść: `resource.md`, deadline 13.07.2026, budżet 3-4h). Firmy wykonawcze nie mają czasu przeglądać setek ogłoszeń o zamówieniach publicznych. Narzędzie ma pobierać aktualne ogłoszenia, dopasowywać je do profilu działalności firmy i mówić, w które przetargi warto startować. Oceniane: działający publiczny URL na prawdziwych danych, jakość dopasowania, sensowność funkcji AI, tempo vs jakość, świadome decyzje scope.

## Wymagania

- R1. System pobiera aktualne ogłoszenia z dwóch źródeł: BZP/e-Zamówienia (główne, przetargi krajowe) i TED (uzupełniające, przetargi unijne) i zapisuje je do bazy. Ponowne pobranie aktualizuje istniejące ogłoszenia zamiast duplikować (upsert po identyfikatorze ogłoszenia). Zakres: ogłoszenia z ostatnich ~2-4 tygodni.
- R2. Użytkownik może ręcznie odświeżyć dane przyciskiem "Odśwież" w UI; dodatkowo dane odświeżają się automatycznie raz dziennie, żeby URL żył bez interakcji do 13.07.
- R3. Użytkownik może edytować jeden globalny profil firmy w formularzu: branża, słowa kluczowe, kody CPV, regiony (lista województw), widełki budżetu. Profil jest zapisywany w bazie i wypełniony na start danymi testowymi Nexor Sp. z o.o. (prefill obejmuje wielkopolskie + województwa ościenne).
- R4. Lista ogłoszeń jest rankingowana deterministycznym scoringiem regułowym względem profilu: punkty za zgodność kodów CPV, wystąpienia słów kluczowych, zgodność regionu i mieszczenie się w widełkach budżetu. Najlepiej dopasowane u góry. Przy każdym ogłoszeniu widoczny wynik dopasowania i powody (np. badge: CPV, słowo kluczowe, region).
- R5. Lista ma wyszukiwarkę tekstową i filtry; zmiana profilu powoduje ponowne przeliczenie rankingu.
- R6. Kliknięcie ogłoszenia otwiera dialog ze szczegółami. W dialogu użytkownik może uruchomić ocenę AI: krótkie streszczenie ogłoszenia + rekomendacja "czy warto startować" (wynik dopasowania + 2-3 zdania uzasadnienia na podstawie treści ogłoszenia i profilu firmy). Wynik oceny AI jest zapisywany w bazie - ponowne otwarcie pokazuje zapisany wynik bez ponownego wywołania AI (dopóki profil się nie zmienił).
- R7. Błąd źródła danych (BZP/TED niedostępne, limit) nie wywala aplikacji: użytkownik widzi komunikat o błędzie, dotychczasowe dane zostają. Błąd/timeout AI pokazuje komunikat w dialogu z możliwością ponowienia.
- R8. Stany puste są komunikowane: brak ogłoszeń w bazie ("Odśwież, żeby pobrać"), brak wyników po filtrze/wyszukiwaniu.
- R9. Aplikacja jest wdrożona pod publicznym URL-em i działa na prawdziwych danych.

## Kryteria sukcesu

- Po wejściu na publiczny URL z profilem Nexor: ogłoszenia typu "montaż paneli PV na budynku gminnym w Wielkopolsce" są widoczne wyżej niż niepasujące (np. dostawa mebli biurowych). Tak/nie.
- Ocena AI dla pasującego ogłoszenia zwraca streszczenie + sensowne 2-3-zdaniowe uzasadnienie odnoszące się do treści ogłoszenia. Tak/nie.
- Dane pochodzą z co najmniej 2 realnych źródeł (BZP + TED). Tak/nie.
- Całość klikalna w <60 s na nagraniu Loom: profil → lista z rankingiem → filtr → ocena AI. Tak/nie.
- Realizacja mieści się w budżecie 3-4h pracy. Tak/nie.

## Granice scope'u (świadome non-goals)

- Bez auth i kont użytkowników - jeden globalny profil, publiczny dashboard.
- Bez powiadomień (email/push) o nowych pasujących przetargach - tylko wzmianka "jak bym skalował" na wideo.
- Bez archiwum i historii zmian ogłoszeń - tylko aktualne, upsert nadpisuje.
- Bez pobierania i parsowania załączników (SIWZ/PDF) - AI ocenia wyłącznie treść ogłoszenia z API.
- Bez głębokiego importu historycznego - tylko ostatnie ~2-4 tygodnie ogłoszeń.
- Bez konfigurowalnego mechanizmu "województw ościennych" - regiony to zwykła lista województw w profilu, sąsiedztwo załatwione prefillowaniem.
- Bez wielu profili firm (CRUD) - jeden edytowalny.

## Kluczowe decyzje

- **Dwa źródła (BZP + TED)**: "mile widziane 2" w ocenie; TED z minimalnym mapowaniem pól. Jeśli TED zje za dużo czasu - degradacja do samego BZP z opisaniem problemu na wideo (to też punktowane).
- **Scoring regułowy zamiast AI-scoringu całości**: deterministyczny, darmowy, natychmiastowy re-ranking przy zmianie profilu; AI tylko on-demand per ogłoszenie - oszczędza limity darmowego tieru i przyspiesza demo.
- **Cache oceny AI w bazie**: powtórne otwarcie ogłoszenia nie pali wywołań; inwalidacja przy zmianie profilu.
- **Jedna strona + dialog** zamiast podstron: całość widoczna w 30 s na Loomie.
- **Przycisk + automat dzienny**: przycisk daje interakcję na demo, automat utrzymuje świeżość danych do deadline'u.

## Zależności / Założenia

- Publiczne API BZP (`ezamowienia.gov.pl/mo-board/api/v1/notices`) i TED (`api.ted.europa.eu/v3/notices/search`) są dostępne bez kluczy; limity nieznane - R7 zabezpiecza UX na wypadek problemów.
- Darmowy tier Gemini wystarcza na demo + testy rekrutera.
- Stack przygotowany w repo (patrz `CLAUDE.md`); szczegóły techniczne w /dev-plan.

## Otwarte pytania

### Odroczone do planowania

- [Dotyczy R1][Techniczne] Dokładny kształt odpowiedzi obu API (pola, paginacja, filtry po dacie/CPV) - wymaga sprawdzenia na żywych endpointach.
- [Dotyczy R4][Techniczne] Wagi scoringu (ile punktów za CPV vs słowo kluczowe vs region vs budżet) i normalizacja wyniku.
- [Dotyczy R1][Techniczne] Jak wyciągać region i wartość zamówienia z danych BZP/TED (pola bywają niejednolite).
- [Dotyczy R2][Techniczne] Mechanizm automatycznego odświeżania na platformie deploymentu.
- [Dotyczy R6][Techniczne] Model i format odpowiedzi AI (structured output ze score + uzasadnieniem).

## Następne kroki

→ /dev-plan (brak pytań blokujących)
