# My Last Bike — website

Eén lange pagina, statisch, geen build stap. Open `index.html` in de browser en hij werkt.

## Cijfers aanpassen (prijs, levertijd)

Alles wat kan veranderen staat in **`js/data.js`**. Pas de waarde aan, deploy opnieuw, klaar. Zet bij een nieuwe prijs ook het getal `basis_prijs` goed, daar rekent de configurator mee. Per wielset staat `prijs_delta` (meerprijs op de fiets) en `extra_prijs` (prijs als extra wielset). Zet `extra_prijs` op `null` voor "prijs op aanvraag".

## Opbouw

| Bestand | Wat |
|---|---|
| `index.html` | Alle secties en teksten |
| `css/tokens.css` | Kleuren, lettertype en maten |
| `css/site.css`, `css/bike.css`, `css/config.css` | Pagina, fietsmodel met scrollscène, configurator en formulier |
| `js/bike.js` | Getekend fietsmodel (SVG) en de scrollscène. De hero opent met de foto, die gaat bij het scrollen over in de tekening (tijden en crankhoek: `FOTO`) |
| `js/config.js` | Configurator en aanvraagformulier |
| `js/site.js` | Menu, road/gravel wissel |
| `js/kaart.js`, `css/kaart.css`, `js/kaart-pc4.json`, `img/nederland.svg` | Kaart met bikefitters: gedrag, vormgeving, postcodetabel en de kaart zelf |
| `sheet/bikefitters.gs` | Script voor in de Google Sheet met bikefitters: geeft de gegevens door en maakt de synchroniseerknop |
| `img/` | Bewerkte foto's voor de site. `hero-foto.webp` en `hero-foto-1140.webp` zijn de uitgeknipte fiets in de hero, precies passend gemaakt op de tekening |
| `shots/` | Originele foto's, niet meer direct op de site gebruikt |
| `voorvertoning/` | Hulpmiddel om de site op je eigen computer te bekijken en aan te passen, geen onderdeel van de site |

Na een wijziging in css of js: verhoog `?v=` in `index.html`, dan laadt elke browser de nieuwe versie.

## Aanpassen en bekijken voordat het live gaat

1. Haal de nieuwste versie op: `git pull` op `main`, en maak daarna een eigen branch.
2. Start de voorvertoning: dubbelklik op een Mac op `voorvertoning/start.command`, of typ `python3 voorvertoning/start.py`. Op Windows: `py voorvertoning/start.py`. Je hebt alleen Python 3 nodig.
3. De site opent in je browser en is alleen op jouw computer te zien. Onderin staat een balk:
   - **Bekijken:** de site gebruiken zoals een bezoeker.
   - **Opmerking:** klik iets aan en schrijf op wat er anders moet.
   - **Tekst:** klik een tekst aan en typ de nieuwe versie.
   - **Lijst:** alles onder elkaar, om te tonen of terug te zetten.
4. Zeg "verwerk" tegen Claude. Die past de bestanden aan en de pagina laadt vanzelf opnieuw.
5. Tevreden? Laat Claude een pull request maken. Cloudflare zet daar een testversie bij. Na mergen naar `main` staat het live.

Jouw opmerkingen staan in `voorvertoning/wijzigingen.json`. Dat bestand blijft op je eigen computer en gaat niet mee naar GitHub. De balk komt nooit op de echte site. De regels voor Claude staan in `CLAUDE.md`.

## Formulier

Het formulier stuurt naar `/api/lead` (`functions/api/lead.js`, een Cloudflare Pages Function). Die zet de aanvraag in GetYippie, in de kolom Aanvragen of Interesse, en mailt hem via Resend door. Voor de mail zijn in Cloudflare Pages twee variabelen nodig: `RESEND_API_KEY` (secret) en `LEAD_MAIL_VAN`, bijvoorbeeld `My Last Bike <site@mylastbike.com>`. Optioneel: `LEAD_MAIL_NAAR`. Versturen werkt alleen op mylastbike.com en www.mylastbike.com. Op elke andere plek, zoals een testversie, wordt niets verstuurd.

## Kaart met bikefitters

De kaart in de sectie Geometrie leest het tabblad `Website` van de Google Sheet met bikefitters, met de kolommen `bedrijfsnaam`, `naam`, `straat`, `postcode`, `plaats`, `telefoon` en `email`. De sheet zelf blijft privé, een klein script geeft alleen dat tabblad door. Een wijziging staat binnen een minuut of twee vanzelf op de site. Met het menu **Website, Synchroniseer nu** in de sheet gaat het meteen en zie je welke bikefitters op de site staan en welke rij nog iets mist.

Eenmalig koppelen: open in de sheet Extensies, Apps Script, plak `sheet/bikefitters.gs` en sla op. Kies Implementeren, Nieuwe implementatie, type Web-app, uitvoeren als jezelf, toegang voor iedereen. Zet het adres dat eindigt op `/exec` in `CSV_ADRES` bovenin `functions/api/bikefitters.js`, of in Cloudflare Pages als variabele `BIKEFITTERS_CSV`. Zonder adres of zonder bikefitters toont de site de tekst dat het netwerk nog in opbouw is. In de voorvertoning staan verzonnen bikefitters uit `voorvertoning/voorbeeld-bikefitters.js`, met `?kaart=leeg` achter het adres zie je de kaart zonder.

De postcode van de bezoeker blijft in de browser. `js/kaart-pc4.json` bevat per viercijferige postcode het midden van de adressen (bron: [BAGdata.nl](https://github.com/Bagdata-nl/postcodes-nederland), CC0, stand 9 december 2026). De provinciegrenzen komen van CBS en Kadaster via [cartomap](https://github.com/cartomap/nl), CC BY 4.0. De bronvermelding onder de kaart moet daarom blijven staan.

## Online zetten

Cloudflare Pages deployt automatisch vanaf GitHub.
