# My Last Bike — website

Eén lange pagina, statisch, geen build stap. Open `index.html` in de browser en hij werkt.

## Cijfers aanpassen (prijs, levertijd)

Alles wat kan veranderen staat in **`js/data.js`**. Pas de waarde aan, deploy opnieuw, klaar. Zet bij een nieuwe prijs ook het getal `basis_prijs` goed, daar rekent de configurator mee. Per wielset staat `prijs_delta` (meerprijs op de fiets) en `extra_prijs` (prijs als extra set). Zet `extra_prijs` op `null` voor "prijs op aanvraag".

## Opbouw

| Bestand | Wat |
|---|---|
| `index.html` | Alle secties en teksten |
| `css/tokens.css` | Kleuren, lettertype en maten |
| `css/site.css`, `css/bike.css`, `css/config.css` | Pagina, fietsmodel met scrollscène, configurator en formulier |
| `js/bike.js` | Getekend fietsmodel (SVG) en de scrollscène. De hero opent met de foto, die gaat bij het scrollen over in de tekening (tijden en crankhoek: `FOTO`) |
| `js/config.js` | Configurator en aanvraagformulier |
| `js/site.js` | Menu, road/gravel wissel, geometrietabel |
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

## Online zetten

Cloudflare Pages deployt automatisch vanaf GitHub.
