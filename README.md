# Pancake Paradise – web

Web fiktivní firmy Pancake Paradise (školní projekt). Čisté HTML, CSS a JavaScript,
žádný framework ani build. Styl: **Katalog 70. let**, tedy krémový papír, inkoustový
text, malinová jako hlavní barva a žlutozelená jen jako zvýrazňovač.

## Jak web otevřít

**Doporučeno: přes lokální server.** Na `file://` (dvojklik na soubor) se stránka sice
zobrazí, ale přechody mezi stránkami (barevný závěs) tam nefungují spolehlivě.

Ve složce webu spusť jeden z těchto příkazů a otevři adresu, kterou vypíše:

```bash
python -m http.server 8000
```

Potom otevři `http://localhost:8000`. Pokud na počítači není Python, stejně dobře
poslouží Node.js:

```bash
npx http-server -p 8000
```

(nebo rozšíření „Live Server“ ve VS Code). Bez serveru jde web otevřít i dvojklikem
na `index.html`, jen bez spolehlivých přechodů.

**Efekty potřebují internet.** Knihovny anime.js, Motion a Lenis se načítají z CDN
(jsDelivr, pevné verze s kontrolním součtem). Bez internetu web funguje dál,
jen bez animací písmen, plynulého rolování a pružného grafu.

## Soubory

| Soubor | Co v něm je |
|---|---|
| `index.html` | úvod: výběr produktu, O nás, Pokladna, Kde nás najdeš, Tým |
| `livance.html`, `smoothie.html`, `matcha.html` | stránky produktů: úvod, slova, varianty, O produktu, další produkt |
| `tym.html` | tým: pět lidí a jejich role |
| `css/style.css` | všechny styly; barvy a písma jsou nahoře v `:root`, nové efekty na konci (blok „RETRO KATALOG“) |
| `js/main.js` | naklánění dlaždic a karet, kotvy, pojistka velikosti nadpisů, přechody mezi stránkami |
| `js/fx.js` | efekty: rastrové vlny v úvodu, tisk kreseb, nástup písmen, tabule, pokladna, kurzor |
| `assets/svg/` | kresby produktů |
| `assets/img-optional/` | hrubé fotky ze slidů, na webu se nepoužívají |
| `ROZHODNUTI.md` | deník rozhodnutí |

Záloha webu před retro úpravou je vedle ve složce `../zaloha-pred-retro-2026-12-01/`.

## Kde se mění texty a ceny

Texty jsou přímo v HTML souborech, každá sekce je označená komentářem
(např. `<!-- 3) Varianty -->`).

**Ceny** (od 11. 12. 2026 jsou hotové): kynuté lívance 29 Kč, lívance s tvarohem 39 Kč,
ovesné lívance 35 Kč, smoothie 20 Kč, matcha 35 Kč. Jsou na víc místech, při změně uprav všechna:

- `index.html`: dlaždice v úvodu (`<span>od 29 Kč</span>` a `aria-label="01 Lívance, od 29 Kč"`;
  u lívanců je nejnižší cena ze tří druhů)
- `index.html`, sekce Pokladna: řádky menu (`data-price="29"` a text `29 Kč / porce`).
  Podle `data-price` počítá účtenka a graf. Každý druh lívanců má svůj řádek;
  `data-group="livance"` je sčítá v grafu a legendě do jednoho dílu „Lívance“.
- `livance.html`: cena v úvodu a v sekci O produktu (`od 29 Kč`) a ceny na kartách
  variant (`vcard-top`)
- `smoothie.html` / `matcha.html`: cena v úvodu a v sekci O produktu
  (vždy `data-count="20"` a text `20 Kč`; číslo v `data-count` je to, na které se cena dopočítá)
- popisky stránek v `<meta name="description">` u produktů obsahují cenu

**Čísla v telemetrii** (O nás: 3 produkty, 7 variant, 5 lidí, 1 stánek) jsou v
`index.html` v atributech `data-count`.

**Varianty** (karty, které plavou) jsou v sekci `id="varianty"` na stránkách Lívance (3) a Smoothie (3).
Matcha je jen latte, takže tu sekci nemá.

## Zástupná místa (doplnit)

- **Datum a místo jarmarku** jsou doplněné: středa 16. 12., 1. patro (čas se neuvádí).
  Najdeš je v horní liště všech pěti stránek, na tabuli v `index.html` (panel Kde nás
  najdeš) a v hlavičce účtenky v `js/fx.js` (hledej `Středa 16. 12.`).
- **Protein navíc** se neprodává (zrušeno 11. 12. 2026), na webu o něm nic není.
- **Fotky** na webu nebudou (rozhodnuto 11. 12. 2026). Sekce O produktu má nadpis vlevo
  a text s cenou vpravo, karty týmu mají na širší obrazovce popis vedle jména.
- **Instagram** `@kava.pancake.paradise` je zatím prázdný, text „Teprve rozjíždíme…“
  v `index.html` pak můžeš změnit.

## Efekty

| Efekt | Kde | Inspirace |
|---|---|---|
| Rastrové vlny z teček, pod myší se tečky zvětší | pozadí úvodu každé stránky | React Bits Dither, vgpu (shader) |
| Kresby se „tisknou“ rastrem | všechny kresby | React Bits Halftone Reveal |
| Písmena nadpisů vyjedou postupně | nadpisy, obří slova | React Bits Split Text, anime.js |
| Počítadla | ceny, telemetrie v O nás | React Bits Count Up, Watermelon UI |
| Odjezdová tabule | Kde nás najdeš | React Bits Split-Flap Text |
| Pokladna s účtenkou, kterou jde utrhnout | úvod | Kokonut UI Receipt Printer |
| Kruhový graf objednávky | Pokladna | Bklit Ring Chart, pružina z Motion |
| Paralaxa slov při rolování | sekce se slovy | Motion scroll |
| Sekce jako karty ve sloupci nad tmavou plochou, plocha z teček jede pomaleji | celý web | synchronized.studio |
| Pružný doraz na začátku a konci stránky | celý web (myš, touchpad) | synchronized.studio (overscroll) |
| Obsah vyjede zdola, při každém návratu znovu | sekce pod úvodem | synchronized.studio |
| Plynulé setrvačné rolování | celý web | Lenis (jako jejich smooth-scrollbar) |
| Kurzor jako zaměřovač, odlesk, magnetická tlačítka | celý web (jen myš) | React Bits Target Cursor, Glare Hover, Magnet |
| Nálepka, která jde odlepit | O produktu | React Bits Sticker Peel |
| Rozsypaný text při najetí | menu, role v týmu | React Bits Decrypted Text |

Při zapnutém „omezit pohyb“ v systému se animace, plynulé rolování, kurzor, plavání
karet ani naklánění nepoužívají a obsah je vidět hned.

## Scroll jako na synchronized.studio

Převzatý je jen způsob rolování z https://synchronized.studio/, ne jejich obsah ani kreslení.

- Sekce jsou zaoblené karty v užším sloupci uprostřed tmavé plochy (jako jejich „Selected
  cases“), úvod je přes celou šířku. Šířka sloupce je `--col` (1240 px) a mezera `--gap`
  (20 px, na mobilu 12 px) v bloku „SCROLL JAKO NA SYNCHRONIZED.STUDIO“ na konci `css/style.css`.
- Za kartami je náš rastr z teček, který jede čtvrtinovou rychlostí obsahu (`SPEED` v `js/fx.js`,
  část 15 `sync`).
- Pružný doraz: na začátku nebo na konci stránky se obsah při dalším točení kolečkem přetáhne
  až o 100 px a vrátí se (`MAX` a `BACK` ve stejné části).
- Bloky textu vyjedou o 80 px zdola a přehrají se pokaždé, když znovu vjedou na obrazovku
  (`js/fx.js`, `reveal`).
- Velikosti písma uvnitř karet jsou v jednotkách `cqw` (procenta šířky karty), protože karty
  jsou užší než okno.
- Předchozí verze: genie okna v `../zaloha-genie-2026-12-02/`, přilepené panely
  v `../zaloha-pred-genie-2026-12-02/`.

## Přechody mezi stránkami

Z levého horního rohu jede šikmo přes obrazovku vlna pixelů. Před vlnou je ještě stará
stránka, za ní už nová. Uprostřed vlna zpomalí a pak se rozjede. Na čele vlny jsou
čtverečky v ditheru (jako na starých obrazovkách): pixely nové stránky ukusují starou
a drobky staré se rozpadají. Štítek s cílem na hraně („→ Smoothie · Produkt 02 / 03“) je teď
vypnutý, zapne se v `js/main.js` přepínačem `SHOW_TAG = true`.

- Funguje v Chrome, Edge a Safari přes View Transitions, a to **jen přes lokální server**
  (ne dvojklikem na soubor). Odkrývání staré stránky je v `css/style.css` (`@view-transition`,
  `pp-sweep`), pixely a štítek kreslí `js/main.js` (`runVeil`).
- Délka a křivka: `1.5s cubic-bezier(.2,.66,.8,.34)` v CSS. Když ji změníš, změň i `SWEEP_MS`
  a `cubicBezier(...)` v `js/main.js`, ať pixely sedí na hraně.
- Barvy a štítky stránek: `js/main.js`, objekt `THEME`.
- Firefox a soubor otevřený dvojklikem dostanou náhradní vlnu: pixely v barvě cíle stránku
  šikmo zakryjí a na nové stránce ji stejným směrem odkryjí.
- Když se adresa zadá ručně do prohlížeče (ne kliknutím na odkaz), prohlížeč přechod
  vynechá. To je normální.
- Při „omezit pohyb“ se přechod nepoužívá. Kotvy na stejné stránce se jen plynule odrolují.
- Při najetí myší na odkaz se cílová stránka začne načítat dopředu.
