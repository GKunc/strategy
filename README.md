# Zmierzch Grodów

Strategia czasu rzeczywistego 3D w przeglądarce, osadzona w słowiańskim dark fantasy. Grasz przeciwko komputerowi: wznosisz twierdzę, szkolisz oddziały, przejmujesz osady, prowadzisz bohaterów i burzysz siedzibę wroga.

**Zagraj:** https://gkunc.github.io/strategy/

Akcja toczy się na granicy dnia i nocy. Po stronie Grodu trwa złota jesień w niskim słońcu, a po stronie Nawii świecą latarnie i zorza. Światy styka rzeka Mętna.

To oryginalna gra z własnym światem, frakcjami, bohaterami, modelami i muzyką. Wszystkie modele, faktury, portrety, ornamenty i dźwięki powstają w kodzie. Z zewnątrz pochodzą tylko kroje pisma Cinzel i EB Garamond, dołączone do gry.

## Co jest w grze

- **Dwie strony:** Gród (pancerna drużyna, konnica, miotacze głazów) i Nawia (upiory, wołkołaki, biesy). Każda ma własne budynki, dwoje bohaterów i cztery moce.
- **Twierdza ze stałymi miejscami pod budowę,** wałami i bramami oraz sześć osad i dwie stanice do przejęcia na mapie.
- **Oddziały w szyku,** które zdobywają doświadczenie i uzupełniają straty u siebie. Włócznicy zatrzymują jazdę, jazda tratuje strzelców, a machiny i olbrzymy kruszą mury.
- **Trzy poziomy trudności,** mgła wojny, minimapa, sterowanie myszą i dotykiem.

## Sterowanie

| Komputer | |
|---|---|
| Lewy przycisk | zaznaczanie, ramka |
| Prawy przycisk | marsz, atak, miejsce zbiórki |
| WASD, strzałki, krawędź ekranu | kamera |
| Kółko, Q i E | zbliżanie i obrót; z bliska kamera schodzi do żołnierzy |
| F, X, H, G | natarcie, stój, broń miejsca, zwarty szyk |
| R, T, Y, U | umiejętności bohaterów |
| Ctrl lub Shift + cyfra, potem cyfra | grupy oddziałów |
| Z, C, spacja, P | cała armia, główny budynek, miejsce walki, pauza |

Na telefonie stuknięcie wybiera oddział i wydaje rozkazy, przeciągnięcie przesuwa mapę, przytrzymanie z ruchem rysuje ramkę, a dwa palce przybliżają i obracają widok.

## Grafika

W menu są trzy poziomy. Niska działa bez efektów ekranowych i jest domyślna na telefonach. Średnia i Wysoka dodają poświatę, a Wysoka także cienie w zagłębieniach i ostrzejsze cienie słońca. Gdy klatki zwalniają, gra sama obniża rozdzielczość obrazu.

## Uruchomienie

```sh
npm install
npm run dev        # gra lokalnie
npm test           # testy, w tym dwie pełne bitwy komputera z komputerem
npm run build      # wersja do publikacji w katalogu dist
tools/balance.sh   # seria bitew sprawdzająca balans
```

## Budowa projektu

- `src/sim` to logika gry bez grafiki. Balans jest w `data.ts`, mapa w `map.ts`, przeciwnik w `ai.ts`.
- `src/render` rysuje świat w three.js. Podział na dzień i noc, mgła wojny i faktury są w `look.ts`, niebo w `sky.ts`, poświata i cienie w zagłębieniach w `post.ts`, drzewa w `foliage.ts`, modele w `unitModels.ts` i `buildingModels.ts`.
- `src/ui` zawiera sterowanie, panele i ikony. Ornamenty powstają w `art.ts`, a portrety z modeli gry w `portraits.ts`.
- `src/audio` tworzy muzykę i efekty.

## Publikacja

Każda zmiana na gałęzi `master` przechodzi testy i trafia na GitHub Pages. Za pierwszym razem trzeba w ustawieniach repozytorium wybrać **Settings → Pages → Source: GitHub Actions**.
