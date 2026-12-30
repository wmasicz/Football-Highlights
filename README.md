# Football Highlights

Lokalna aplikacja React 19 i Vite. Wymaga Node.js LTS (testowano 26) i internetu.

- npm ci instaluje zależności.
- npm run dev uruchamia serwer deweloperski.
- npm test uruchamia testy jednostkowe.
- npm run smoke sprawdza widok w Edge przy działającym serwerze na http://127.0.0.1:5173/ i dostępnych nagraniach.
- npm run build generuje dist z relatywnymi ścieżkami. npm run preview udostępnia ten katalog lokalnie.

TheSportsDB (publiczny klucz testowy 123) zwraca wybrane nagrania na dzień. Wyniki pozostają w pamięci karty przez 10 minut. Nagrania otwierają się w YouTube ze względu na ograniczenia osadzania. Przed publikacją zweryfikuj warunki dostępu produkcyjnego i limity API.

Archiwum korzysta ze starego kanału Scorebat v3, zamrożonego w kwietniu 2026. Dostępność archiwum i filmów zależy od dostawców. Kod nie publikuje zmian na GitHub Pages.
