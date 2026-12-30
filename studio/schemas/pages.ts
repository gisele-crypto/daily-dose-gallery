import { defineArrayMember, defineField, defineType } from "sanity";
import { simpleText } from "./artist";

/**
 * Pages and settings that exist once. Every field is optional: what is left
 * empty here falls back to the starting text in content/site.json.
 */

const alt = defineField({
  name: "alt",
  title: "Beschrijving (Engels, voor blinden en Google)",
  type: "string",
  validation: (r) => r.required(),
});

const photo = (name: string, title: string, description?: string) =>
  defineField({
    name,
    title,
    description,
    type: "image",
    options: { hotspot: true },
    fields: [alt],
  });

export const settings = defineType({
  name: "settings",
  title: "Studiogegevens",
  type: "document",
  description: "Gebruikt in de footer, bij Contact, in de bestellingen en voor Google.",
  fields: [
    defineField({ name: "name", title: "Naam", type: "string", initialValue: "Studio DSGNN" }),
    defineField({ name: "email", title: "E-mailadres", type: "string", validation: (r) => r.email() }),
    defineField({ name: "street", title: "Straat en huisnummer", type: "string" }),
    defineField({ name: "postalCode", title: "Postcode", type: "string" }),
    defineField({ name: "city", title: "Plaats", type: "string" }),
    defineField({ name: "country", title: "Land (Engels)", type: "string", initialValue: "The Netherlands" }),
    defineField({
      name: "visits",
      title: "Bezoek (Engels)",
      description: "Bijvoorbeeld: The art can be viewed by appointment.",
      type: "string",
    }),
    defineField({
      name: "legalName",
      title: "Bedrijfsnaam bij de KvK",
      description: "Studio DSGNN is een handelsnaam van dit bedrijf. Staat in de footer en de voorwaarden.",
      type: "string",
    }),
    defineField({
      name: "productBackground",
      title: "Achtergrond van productfoto's",
      description:
        "Eén kleur achter alle Design-producten die op 'Vrijstaande foto's' staan, overal op de site tegelijk. Werkt het mooist met vrijstaande foto's (PNG zonder achtergrond).",
      type: "string",
      options: {
        list: [
          { title: "Warm grijs", value: "#F2F0EC" },
          { title: "Zand", value: "#E9E3D9" },
          { title: "Lichtgrijs", value: "#EEEEEE" },
          { title: "Wit", value: "#FFFFFF" },
          { title: "Zwart", value: "#111111" },
        ],
        layout: "radio",
      },
      initialValue: "#F2F0EC",
    }),
    defineField({ name: "kvk", title: "KvK-nummer", type: "string" }),
    defineField({ name: "btw", title: "Btw-nummer", type: "string" }),
    defineField({
      name: "instagram",
      title: "Instagram (volledige link)",
      description: "Bijvoorbeeld https://www.instagram.com/studio_dsgnn/ — leeg laten verbergt de link.",
      type: "url",
    }),
  ],
  preview: { prepare: () => ({ title: "Studiogegevens" }) },
});

export const homePage = defineType({
  name: "homePage",
  title: "Homepage",
  type: "document",
  groups: [
    { name: "top", title: "Bovenaan", default: true },
    { name: "pillars", title: "Art · Interior · Design" },
    { name: "advice", title: "Art advice" },
  ],
  fields: [
    defineField({ name: "heroTitle", title: "Grote kop", type: "string", group: "top" }),
    defineField({ name: "heroText", title: "Tekst onder de kop", type: "text", rows: 4, group: "top" }),
    { ...photo("heroImage", "Foto naast de kop", "Liefst minstens 2000 px breed."), group: "top" },
    defineField({
      name: "pillars",
      title: "De drie blokken in de zwarte band",
      type: "array",
      group: "pillars",
      validation: (r) => r.max(3),
      of: [
        defineArrayMember({
          type: "object",
          name: "pillar",
          fields: [
            defineField({ name: "title", title: "Kop", type: "string" }),
            defineField({ name: "text", title: "Tekst", type: "text", rows: 3 }),
            defineField({ name: "linkLabel", title: "Linktekst", type: "string" }),
            defineField({
              name: "link",
              title: "Gaat naar",
              type: "string",
              options: {
                list: [
                  { title: "Art", value: "/art/" },
                  { title: "Interior", value: "/interior/" },
                  { title: "Design", value: "/design/" },
                  { title: "Studio", value: "/studio/" },
                  { title: "Contact", value: "/contact/" },
                ],
              },
            }),
          ],
          preview: { select: { title: "title", subtitle: "linkLabel" } },
        }),
      ],
    }),
    defineField({ name: "adviceLabel", title: "Klein label", type: "string", group: "advice" }),
    defineField({ name: "adviceTitle", title: "Kop", type: "string", group: "advice" }),
    defineField({ name: "adviceText", title: "Tekst", type: "text", rows: 4, group: "advice" }),
    defineField({ name: "adviceButton", title: "Tekst op de knop", type: "string", group: "advice" }),
    defineField({
      name: "adviceArtwork",
      title: "Kunstwerk ernaast",
      type: "reference",
      to: [{ type: "artwork" }],
      group: "advice",
    }),
  ],
  preview: { prepare: () => ({ title: "Homepage" }) },
});

export const studioPage = defineType({
  name: "studioPage",
  title: "Studio",
  type: "document",
  description: "De diensten zelf staan onder 'Studiodiensten'.",
  fields: [
    defineField({ name: "title", title: "Kop", type: "string" }),
    defineField({ name: "intro", title: "Tekst onder de kop", type: "text", rows: 4 }),
    defineField({
      name: "note",
      title: "Kleine regel onder de diensten (optioneel)",
      description: "Bijvoorbeeld: Prices include VAT. New furniture, art and design pieces are not included.",
      type: "string",
    }),
  ],
  preview: { prepare: () => ({ title: "Studio" }) },
});

export const contactPage = defineType({
  name: "contactPage",
  title: "Contact",
  type: "document",
  description: "Adres en e-mail staan bij 'Studiogegevens'.",
  fields: [
    defineField({ name: "title", title: "Kop", type: "string" }),
    defineField({ name: "text", title: "Tekst", type: "text", rows: 4 }),
    photo("image", "Foto"),
  ],
  preview: { prepare: () => ({ title: "Contact" }) },
});

const legalText = (title: string) =>
  defineField({
    name: "body",
    title,
    description: "Zolang dit leeg is, staat de begintekst op de site.",
    type: "array",
    of: [
      defineArrayMember({
        type: "block",
        styles: [
          { title: "Gewoon", value: "normal" },
          { title: "Kopje", value: "h2" },
        ],
        lists: [{ title: "Opsomming", value: "bullet" }],
        marks: simpleText[0]?.marks,
      }),
    ],
  });

export const privacyPage = defineType({
  name: "privacyPage",
  title: "Privacyverklaring",
  type: "document",
  fields: [legalText("Tekst (Engels)")],
  preview: { prepare: () => ({ title: "Privacyverklaring" }) },
});

export const termsPage = defineType({
  name: "termsPage",
  title: "Algemene voorwaarden",
  type: "document",
  fields: [legalText("Tekst (Engels)")],
  preview: { prepare: () => ({ title: "Algemene voorwaarden" }) },
});
