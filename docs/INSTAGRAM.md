# Instagram-blok op de homepage

De homepage toont de 6 laatste posts van @studio_dsgnn als vierkantjes. Zonder sleutel wordt het blok
gewoon weggelaten. De posts worden bij elke build opgehaald.

## Instellen

1. Ga naar developers.facebook.com → My Apps → Create app (type *Business*), product **Instagram** →
   *API setup with Instagram login*.
2. Voeg het account **studio_dsgnn** toe en klik *Generate token*. Dit is een token van 60 dagen.
3. Netlify → Environment variables: `INSTAGRAM_TOKEN` = die token. Deploy opnieuw.

De token verloopt na 60 dagen; vernieuw hem dan op dezelfde plek (of laat het ons doen).
Een build hook die dagelijks draait (bijv. via een gratis cron-dienst) houdt de posts actueel.
