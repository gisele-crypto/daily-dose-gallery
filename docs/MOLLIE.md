# Betalen met Mollie

Kopers betalen via Mollie (iDEAL, kaart, enz.). Na betaling wordt een schilderij
vanzelf **Verkocht** en gaat de voorraad van een designproduct één omlaag.
De bestelling staat in het CMS onder **Bestellingen**; Mollie stuurt je ook een melding (Mollie-app).

## Eenmalig instellen

1. **Mollie** (organisatie Rocking Roses): Instellingen → Websiteprofielen. Maak of controleer een profiel
   voor `https://www.studiodsgnn.com` (zolang het domein nog niet over is: `https://www.dailydosegallery.com`).
2. Ga naar **Developers → API-sleutels** bij dat profiel en kopieer de **Test API-sleutel** (`test_…`).
   Na goedkeuring van Rocking Roses door Mollie gebruik je de **Live API-sleutel** (`live_…`).
3. **Sanity**: sanity.io/manage → project → API → Tokens → *Add API token*, naam `Website shop`, rechten **Editor**.
4. **Netlify** → Site configuration → Environment variables, zet:
   - `MOLLIE_API_KEY` = de Mollie-sleutel
   - `SANITY_WRITE_TOKEN` = de Sanity-token
   - optioneel `BUILD_HOOK_URL` = een Netlify build hook (Site configuration → Build hooks), zodat de site
     na een verkoop direct opnieuw wordt opgebouwd en "Sold" toont.
5. Deploy opnieuw (Deploys → Trigger deploy).

Zet sleutels nooit in de code of in een e-mail/chat.

## Iets te koop zetten

Vul in het CMS bij een kunstwerk of designproduct een **prijs** in (status Beschikbaar, of voorraad ≥ 1).
Dan verschijnt de knop *Buy*. Zonder prijs staat er "Price on request" en een e-mailknop.
**Bezorgkosten** invullen = bezorgen in Nederland mogelijk; leeg = alleen ophalen in Blaricum.

## Hoe het werkt

- `/api/checkout` leest prijs en beschikbaarheid opnieuw uit Sanity (de pagina wordt niet vertrouwd),
  houdt een uniek stuk 30 minuten vast voor de koper, maakt een bestelling (`orders.<id>`) en een Mollie-betaling.
- `/api/mollie-webhook` haalt de status bij Mollie op; bij betaald: bestelling *Betaald*, kunstwerk *Verkocht*,
  product voorraad −1.
- `/order/?id=…` toont de koper het resultaat.

## Testen

Met een `test_`-sleutel kun je een testbetaling doen en in het Mollie-testscherm kiezen of die slaagt.
Zet daarna het stuk in het CMS terug op Beschikbaar en verwijder de testbestelling.
