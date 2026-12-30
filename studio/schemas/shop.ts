import { defineArrayMember, defineField, defineType } from "sanity";
import { simpleText } from "./artist";

/** Description for blind visitors and Google, required on every photo. */
const altField = defineField({
  name: "alt",
  title: "Beschrijving (Engels, voor blinden en Google)",
  description: "Wat staat er op de foto? Bijvoorbeeld: Terracotta kitchen with a marble island",
  type: "string",
  validation: (r) => r.required(),
});

const slugField = (source: string) =>
  defineField({
    name: "slug",
    title: "Webadres",
    description: "Wordt automatisch gemaakt: klik op 'Generate'.",
    type: "slug",
    options: { source, maxLength: 80 },
    validation: (r) => r.required(),
  });

const orderField = defineField({
  name: "order",
  title: "Volgorde",
  description: "Lager nummer staat eerder.",
  type: "number",
  initialValue: 10,
});

const homeField = (title: string) =>
  defineField({ name: "featuredOnHome", title, type: "boolean", initialValue: false });

export const product = defineType({
  name: "product",
  title: "Designproduct",
  type: "document",
  fields: [
    defineField({ name: "title", title: "Naam", type: "string", validation: (r) => r.required() }),
    slugField("title"),
    defineField({
      name: "maker",
      title: "Ontwerper of merk (optioneel)",
      type: "string",
    }),
    defineField({
      name: "images",
      title: "Foto's",
      description: "De eerste foto staat in het overzicht. Vierkante foto's werken het best, minstens 1600 px.",
      type: "array",
      of: [defineArrayMember({ type: "image", options: { hotspot: true }, fields: [altField] })],
      validation: (r) => r.required().min(1),
    }),
    defineField({
      name: "cutout",
      title: "Vrijstaande foto's",
      description:
        "Aan: de foto's staan heel in beeld op de vaste achtergrondkleur (te kiezen bij Studiogegevens). Uit: de foto vult het hele vlak.",
      type: "boolean",
      initialValue: true,
    }),
    defineField({ name: "description", title: "Beschrijving (Engels)", type: "array", of: simpleText }),
    defineField({
      name: "dimensions",
      title: "Afmetingen (optioneel)",
      description: "Bijvoorbeeld: 32 × 20 × 15 cm (h × b × d)",
      type: "string",
    }),
    defineField({
      name: "color",
      title: "Kleur (optioneel, Engels)",
      description: "Bijvoorbeeld: Gold, Matte black, Natural oak",
      type: "string",
    }),
    defineField({
      name: "material",
      title: "Materiaal (optioneel, Engels)",
      description: "Bijvoorbeeld: Brass, Travertine, Linen",
      type: "string",
    }),
    defineField({
      name: "details",
      title: "Overige details (optioneel, Engels)",
      description: "Extra korte regels, één per regel. Bijvoorbeeld: Handmade in Italy",
      type: "array",
      of: [{ type: "string" }],
    }),
    defineField({
      name: "price",
      title: "Prijs in euro",
      description: "Inclusief btw. Leeg: 'Price on request' en een knop om te mailen.",
      type: "number",
      validation: (r) => r.min(1).precision(2),
    }),
    defineField({
      name: "stock",
      title: "Aantal op voorraad",
      description: "Gaat na elke betaling via de site vanzelf één omlaag. Bij 0 staat er 'Sold out'.",
      type: "number",
      initialValue: 1,
      validation: (r) => r.required().min(0).integer(),
    }),
    defineField({
      name: "shippingCost",
      title: "Bezorgkosten in euro (optioneel)",
      description: "Leeg: alleen ophalen in de studio. Ingevuld: de klant kan ook kiezen voor bezorgen in Nederland.",
      type: "number",
      validation: (r) => r.min(0).precision(2),
    }),
    homeField("Tonen op de homepage (maximaal 4)"),
    orderField,
  ],
  orderings: [
    { title: "Volgorde", name: "order", by: [{ field: "order", direction: "asc" }] },
    { title: "Naam", name: "title", by: [{ field: "title", direction: "asc" }] },
  ],
  preview: {
    select: { title: "title", price: "price", stock: "stock", media: "images.0" },
    prepare({ title, price, stock, media }) {
      const parts = [price ? `€ ${price}` : "Prijs op aanvraag", stock > 0 ? `${stock} op voorraad` : "Uitverkocht"];
      return { title, subtitle: parts.join(" · "), media };
    },
  },
});

export const interiorProject = defineType({
  name: "interiorProject",
  title: "Interieurproject",
  type: "document",
  fields: [
    defineField({
      name: "title",
      title: "Naam",
      description: "Kort en met sfeer, bijvoorbeeld PARIS CHIC. Hoofdletters zet de site zelf.",
      type: "string",
      validation: (r) => r.required(),
    }),
    slugField("title"),
    defineField({
      name: "image",
      title: "Foto",
      description: "Minstens 1600 px. De site snijdt staand bij (4:5); zet het rondje (hotspot) op het belangrijkste deel.",
      type: "image",
      options: { hotspot: true },
      fields: [altField],
      validation: (r) => r.required(),
    }),
    homeField("Tonen op de homepage (maximaal 6)"),
    orderField,
  ],
  orderings: [{ title: "Volgorde", name: "order", by: [{ field: "order", direction: "asc" }] }],
  preview: { select: { title: "title", media: "image" } },
});

export const studioService = defineType({
  name: "studioService",
  title: "Studiodienst",
  type: "document",
  fields: [
    defineField({ name: "title", title: "Naam (Engels)", type: "string", validation: (r) => r.required() }),
    defineField({ name: "text", title: "Tekst (Engels)", type: "text", rows: 4, validation: (r) => r.required() }),
    defineField({
      name: "price",
      title: "Prijs (zoals op de site)",
      description: "Bijvoorbeeld: € 50 per m²",
      type: "string",
      validation: (r) => r.required(),
    }),
    defineField({
      name: "buttonLabel",
      title: "Tekst op de knop",
      description: "Bijvoorbeeld: Book sale styling. De knop opent een e-mail aan de studio.",
      type: "string",
      validation: (r) => r.required(),
    }),
    defineField({
      name: "highlight",
      title: "Zwart uitlichten",
      description: "Eén dienst kan zwart worden uitgelicht.",
      type: "boolean",
      initialValue: false,
    }),
    orderField,
  ],
  orderings: [{ title: "Volgorde", name: "order", by: [{ field: "order", direction: "asc" }] }],
  preview: { select: { title: "title", subtitle: "price" } },
});

const orderStatus = [
  { title: "Wacht op betaling", value: "open" },
  { title: "Betaald", value: "paid" },
  { title: "Geannuleerd", value: "canceled" },
  { title: "Verlopen", value: "expired" },
  { title: "Mislukt", value: "failed" },
  { title: "Afgehandeld", value: "done" },
];

/**
 * Orders are written by the checkout (netlify/functions). Their ids start with
 * "orders." so they are never visible to the public API, only in the Studio.
 */
export const order = defineType({
  name: "order",
  title: "Bestelling",
  type: "document",
  fields: [
    defineField({
      name: "status",
      title: "Status",
      description: "Zet op Afgehandeld als het stuk is opgehaald of bezorgd.",
      type: "string",
      options: { list: orderStatus, layout: "radio" },
    }),
    defineField({ name: "itemTitle", title: "Gekocht", type: "string", readOnly: true }),
    defineField({ name: "itemType", title: "Soort", type: "string", readOnly: true }),
    defineField({ name: "itemId", title: "Document-id van het stuk", type: "string", readOnly: true }),
    defineField({ name: "amount", title: "Totaal (euro)", type: "number", readOnly: true }),
    defineField({ name: "delivery", title: "Ophalen of bezorgen", type: "string", readOnly: true }),
    defineField({ name: "name", title: "Naam klant", type: "string", readOnly: true }),
    defineField({ name: "email", title: "E-mail", type: "string", readOnly: true }),
    defineField({ name: "phone", title: "Telefoon", type: "string", readOnly: true }),
    defineField({ name: "address", title: "Adres", type: "text", rows: 3, readOnly: true }),
    defineField({ name: "note", title: "Opmerking van de klant", type: "text", rows: 3, readOnly: true }),
    defineField({ name: "paymentId", title: "Mollie-betaling", type: "string", readOnly: true }),
    defineField({ name: "createdAt", title: "Besteld op", type: "datetime", readOnly: true }),
    defineField({ name: "paidAt", title: "Betaald op", type: "datetime", readOnly: true }),
    defineField({ name: "invoiceNumber", title: "Factuurnummer", type: "string", readOnly: true }),
    defineField({ name: "mailedAt", title: "Factuur gemaild op", type: "datetime", readOnly: true }),
  ],
  orderings: [{ title: "Nieuwste eerst", name: "created", by: [{ field: "createdAt", direction: "desc" }] }],
  preview: {
    select: { title: "itemTitle", name: "name", status: "status", amount: "amount" },
    prepare({ title, name, status, amount }) {
      const label = orderStatus.find((s) => s.value === status)?.title ?? status;
      return { title: `${title} — ${name ?? ""}`, subtitle: `${label} · € ${amount ?? ""}` };
    },
  },
});
