# Elvosson – A Life in Frames

Fotografický web projektu Nivorren. Je to jednoduchý statický web, ke kterému patří malý generátor: fotky vložíš do složek a generátor z nich vyrobí hotové stránky.

## Co kde je

```
photos/
  the-lost-days/     ← fotky série The Lost Days
  the-silence/       ← The Silence
  the-return/        ← The Return
  the-life-ahead/    ← The Life Ahead
content/
  site.json          ← texty webu, Instagram, úvodní fotka, doména
  series.json        ← názvy a podtitulky sérií, titulní fotka série
  selection.txt      ← které fotky jsou ve Výběru na úvodní stránce
src/                 ← vzhled (style.css) a prohlížeč fotek (site.js)
build.js             ← generátor
dist/                ← hotový web (vzniká sám, neupravuj)
```

## Prvotní příprava (jen jednou)

Otevři terminál v této složce a spusť:

```
npm install
```

## Každodenní práce

**Náhled webu na tvém počítači**

```
npm run dev
```

Pak otevři http://localhost:4173. Náhled ukončíš klávesami Ctrl+C.

**Přidání fotky**

1. Vyexportuj fotku jako JPEG a vlož ji do složky série, např. `photos/the-silence/okno-nedele.jpg`.
2. Pokud je fotka velká (originál z X100VI má asi 40 Mpx), spusť `npm run shrink`. Příkaz zmenší všechny příliš velké fotky ve složce `photos/` na 3000 px. **Pozor, přepisuje soubory přímo ve složce.** Originály si proto vždycky nech jinde.
3. Spusť `npm run dev` (nebo `npm run build`) a fotka je na webu.

Fotky jsou v sérii seřazené podle data pořízení z EXIFu. Pokud chceš řadit podle názvu souboru, nastav v `content/site.json` hodnotu `"order": "name"`. Pak stačí soubory pojmenovat třeba `01-…`, `02-…`.

**Výběr na úvodní stránce:** do `content/selection.txt` napiš na každý řádek jednu fotku ve tvaru `the-silence/okno-nedele.jpg`. Pořadí řádků určuje pořadí na webu.

**Popisky (kde, kdy, jedna věta):** každá fotka může mít místo, datum a nepovinnou myšlenku nebo popis. Na webu se ukážou po najetí myší a ve velkém zobrazení.
- **Datum** se bere samo z fotky (EXIF). Formát nastavíš v `content/site.json` polem `"dateFormat"`: `"month"` (March 2027), `"day"` (14 March 2027), `"year"` nebo `"none"`.
- **Místo a text** zapíšeš do `photos/<série>/captions.txt` ve tvaru `soubor.jpg: místo | myšlenka | datum`. Kterékoli pole můžeš vynechat a datum píšeš jen tehdy, když ho chceš přepsat.
- **Z darktable** se místo a text načtou samy: pole *title* = místo, *description* = text. Řádek v `captions.txt` má přednost.

**Úvodní fotka:** nastavíš ji v `content/site.json` v poli `"hero"`. Nejlépe se hodí fotka na šířku.

**Titulní fotka série:** nastavíš ji v `content/series.json` v poli `"cover"` (stačí název souboru). Když pole necháš prázdné, použije se první fotka série.

**Zástupné obrázky:** soubory `placeholder-*.jpg` jsou jen dočasné. Až budeš mít vlastní fotky, smaž je a z `selection.txt` a `site.json` odstraň odkazy na ně.

## Co generátor dělá s fotkami

- Z každé fotky vyrobí verze o šířce 800, 1600 a 2400 px, a to ve formátu WebP i JPEG. Prohlížeč si sám vybere nejmenší vhodnou verzi.
- Ke každé fotce vytvoří malinký rozmazaný náhled, který se ukáže, než se fotka načte.
- Fotky se načítají až ve chvíli, kdy k nim návštěvník doroluje.
- Generátor si pamatuje, co už zmenšil (složka `.cache`). Další sestavení proto trvají jen pár sekund.
- Zmenšeniny fotek, které ze složek smažeš, zmizí i z webu.

## Zveřejnění na internetu

### GitHub Pages (doporučeno, zdarma)

1. Založ si účet na github.com a vytvoř nový repozitář, například `elvosson`.
2. V této složce spusť:
   ```
   git init
   git add .
   git commit -m "Elvosson"
   git branch -M main
   git remote add origin https://github.com/TVOJE-JMENO/elvosson.git
   git push -u origin main
   ```
3. Na GitHubu otevři **Settings → Pages** a jako **Source** vyber **GitHub Actions**.
4. Po každém `git push` se web sám sestaví a za pár minut zveřejní na adrese `https://TVOJE-JMENO.github.io/elvosson/`.

### Netlify (alternativa)

Na netlify.com zvol „Import from Git“ a vyber repozitář. Nastavení si Netlify přečte samo ze souboru `netlify.toml`.

### Vlastní doména (později)

- **GitHub Pages:** v `content/site.json` vyplň `"domain": "elvosson.com"` a `"url": "https://elvosson.com"`. Pak na GitHubu v Settings → Pages zadej doménu a u registrátora domény nastav DNS podle návodu GitHubu.
- **Netlify:** doménu přidáš v nastavení webu v části Domain management.

Když je vyplněné pole `url`, web navíc zobrazí náhledový obrázek při sdílení odkazu, například na Instagramu nebo ve WhatsAppu.
