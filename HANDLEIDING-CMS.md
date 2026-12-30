# Handleiding beheerscherm (CMS) — Studio DSGNN

In het beheerscherm zet je zelf schilderijen, designproducten en interieurprojecten op de site, zet je ze te koop en pas je teksten aan. Je hoeft niets aan de code te doen.

De teksten op de website zijn Engels. Typ teksten die op de site komen dus in het Engels; de knoppen en uitleg in het beheerscherm zijn Nederlands.

## Inloggen

1. Ga naar **www.studiodsgnn.com/cms**.
2. Log in met hetzelfde account waarmee je bij Sanity bent aangemeld.
3. Links zie je: **Bestellingen**, Kunstwerken, Kunstenaars, Designproducten, Interieurprojecten, Studiodiensten, en daaronder Homepage, Studio, Contact, Privacyverklaring, Algemene voorwaarden en Studiogegevens.

Let op: **/studio** is nu de Studio-pagina van de website, het beheerscherm zit op **/cms**.

## Hoe lang duurt het voordat iets online staat?

Na **Publish** (de groene knop rechtsonder) bouwt de website zichzelf opnieuw. Dat duurt meestal **2 tot 4 minuten**. Ververs daarna de pagina. Zolang je niet op Publish klikt, is een wijziging een concept en ziet niemand haar.

## Een schilderij toevoegen of te koop zetten

1. **Kunstwerken** → **potlood-icoon** (nieuw).
2. Vul in: **Titel**, **Webadres** (klik **Generate**), **Kunstenaar**, **Foto** (recht bijgesneden, minstens 2000 pixels), **Hoogte** en **Breedte** in cm, **Techniek**, **Status**.
3. **Prijs in euro**: invullen = er komt een knop om direct online te kopen. Leeg = "Price on request" met een e-mailknop.
4. **Bezorgkosten**: invullen = de koper kan ook laten bezorgen in Nederland (0 = gratis). Leeg = alleen ophalen in Blaricum.
5. **Tonen op de homepage**: de homepage toont de werken met dit vinkje (nu Father Mother, School en Waiting).
6. **Publish**.

Na een online betaling wordt het werk **vanzelf Verkocht**. Verkoop je een werk buiten de site om, zet de Status dan zelf op Verkocht of Gereserveerd.

## Een designproduct toevoegen

1. **Designproducten** → potlood-icoon.
2. **Naam**, **Webadres** (Generate), eventueel **Ontwerper/merk**, **Foto's** (met korte Engelse beschrijving), **Beschrijving**, **Afmetingen**, **Kleur** en **Materiaal** (elk optioneel; ze staan als nette lijst op de productpagina) en eventueel **Overige details**.
   - **Vrijstaande foto's** (aan/uit): aan = de foto staat heel in beeld op één vaste achtergrondkleur, zodat alle producten er gelijk uitzien. Die kleur kies je één keer bij **Studiogegevens → Achtergrond van productfoto's** en geldt dan overal. Upload hiervoor het liefst foto's zonder achtergrond (PNG). Op een iPhone: houd je vinger op het voorwerp in de foto → **Kopieer** of **Deel**; of gebruik remove.bg.
3. **Prijs**, **Aantal op voorraad** (hoeveel je er hebt) en eventueel **Bezorgkosten**.
4. **Tonen op de homepage** (maximaal 4). **Publish**.

Na elke online verkoop gaat de voorraad één omlaag; bij 0 staat er "Sold".

## Bestellingen

Onder **Bestellingen** zie je elke online bestelling: wat, bedrag, ophalen of bezorgen, naam, e-mail, telefoon en adres. Je krijgt ook een melding van Mollie.

- **Open**: de koper is aan het betalen of heeft afgebroken.
- **Betaald**: neem contact op met de koper over ophalen of bezorgen.
- Zet de status op **Afgehandeld** als het stuk is opgehaald of bezorgd.

## Interieurprojecten en studiodiensten

- **Interieurprojecten**: naam (bijv. PARIS CHIC), foto en het vinkje **Tonen op de homepage** (maximaal 6). Alle projecten staan op de pagina Interior.
- **Studiodiensten**: de drie stylingpakketten met tekst, prijs en knoptekst. **Zwart uitlichten** maakt het blok zwart.

## Teksten aanpassen

- **Homepage**: kop, tekst en foto bovenaan, de drie blokken Art/Interior/Design en het blok "Which work fits your wall?".
- **Studio** en **Contact**: kop, tekst en foto.
- **Studiogegevens**: naam, bedrijfsnaam bij de KvK (Rocking Roses), adres, bezoekregel, e-mail, KvK, btw en Instagram.
- **Privacyverklaring** en **Algemene voorwaarden**.

Klik na elke wijziging op **Publish**.

## Iets terugdraaien

Rechtsboven bij een document zit een **klokje (geschiedenis)**. Daar kun je een eerdere versie terugzetten.

## Hulp nodig?

Maak een schermafbeelding en vraag het in Claude Code. Zie ook docs/MOLLIE.md voor het instellen van de betalingen.

## Automatisch vertalen naar het Engels

Schrijf gewoon in het Nederlands. Klik daarna onderaan op het pijltje naast **Publiceren** en kies **Vertaal naar Engels**. Alle teksten van dat document (beschrijving, kleur, materiaal, details, fotobeschrijvingen, koppen en teksten van pagina's) worden Engels. Namen, merken, maten, adressen en prijzen blijven zoals ze zijn. Tekst die al Engels is, blijft Engels.

Lees de vertaling even na en klik dan op **Publiceren**.

Dit werkt met DeepL. De sleutel staat in Netlify als `DEEPL_API_KEY`. Het gratis pakket geeft eenmalig 1 miljoen tekens: genoeg voor honderden producten.


## Factuur per e-mail

Na elke betaling krijgt de klant automatisch een factuur in de stijl van de site (in de mail én als A4-pdf in de bijlage), met een kopie naar hello@studiodsgnn.com. Het factuurnummer loopt per jaar door (2027-0001, 2027-0002 …) en staat bij de bestelling in het CMS. Testbetalingen krijgen een nummer met TEST ervoor en tellen niet mee.

De mail wordt verstuurd vanaf een eigen mailadres bij YourHosting, bijvoorbeeld factuur@studiodsgnn.com. Antwoorden van klanten komen binnen op hello@studiodsgnn.com. Daarvoor staan in Netlify (Environment variables): `SMTP_HOST` = `server123.yourhosting.nl`, `SMTP_USER` (het verzendadres), `SMTP_PASSWORD` (het wachtwoord van dat adres, als geheim) en eventueel `SMTP_PORT` (standaard 465). Prijzen zijn inclusief 21% btw; een ander tarief zet je met `VAT_RATE`.
