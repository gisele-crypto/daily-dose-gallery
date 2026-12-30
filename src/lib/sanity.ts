/**
 * Reads all content from Sanity at build time. The site stays fully static:
 * a publish in Sanity triggers a new Netlify build through a webhook.
 *
 * Anything not (yet) in Sanity falls back to the local starting content:
 * an empty list (no products yet, ...) uses the local list, an empty field
 * on a page uses the local text.
 *
 * Environment variables (Netlify → Site configuration → Environment variables):
 *   SANITY_STUDIO_PROJECT_ID   the project id from sanity.io/manage
 *   SANITY_STUDIO_DATASET      usually "production"
 * (The same variables are used by the Studio at /studio.)
 */
import { createClient } from "@sanity/client";
import { toHTML } from "@portabletext/to-html";
import type { Artist, Artwork, Content, InteriorProject, Photo, Product, StudioService } from "./types";

const projectId: string | undefined = process.env.SANITY_STUDIO_PROJECT_ID;
const dataset: string = process.env.SANITY_STUDIO_DATASET ?? "production";

export function sanityConfigured(): boolean {
  return Boolean(projectId);
}

/* eslint-disable @typescript-eslint/no-explicit-any */
type Raw = any;

const imageFields = `{
  alt,
  hotspot,
  "url": asset->url,
  "width": asset->metadata.dimensions.width,
  "height": asset->metadata.dimensions.height
}`;

const query = `{
  "settings": *[_id == "settings"][0],
  "artists": *[_type == "artist" && defined(slug.current)]{
    name, "slug": slug.current, origin, selfTaught, bio, quote, order,
    exhibitions[]{title, period},
    "portrait": portrait${imageFields}
  },
  "artworks": *[_type == "artwork" && defined(slug.current) && defined(image.asset) && !(_id in path("drafts.**"))]{
    _id, title, "slug": slug.current, "artistSlug": artist->slug.current, year, medium,
    heightCm, widthCm, format, status, price, shippingCost, featuredOnHome, order,
    "pairWith": pairWith->slug.current,
    "image": image${imageFields}
  },
  "products": *[_type == "product" && defined(slug.current) && count(images) > 0 && !(_id in path("drafts.**"))]{
    _id, title, "slug": slug.current, maker, cutout, description, dimensions, color, material, details, price, stock, shippingCost,
    featuredOnHome, order,
    "images": images[defined(asset)]${imageFields}
  },
  "interior": *[_type == "interiorProject" && defined(slug.current) && defined(image.asset) && !(_id in path("drafts.**"))]{
    title, "slug": slug.current, featuredOnHome, order, "image": image${imageFields}
  },
  "services": *[_type == "studioService" && !(_id in path("drafts.**"))]{
    title, text, price, buttonLabel, highlight, order
  },
  "home": *[_id == "homePage"][0]{
    heroTitle, heroText, "heroImage": heroImage${imageFields},
    pillars[]{title, text, linkLabel, link},
    adviceLabel, adviceTitle, adviceText, adviceButton,
    "adviceArtworkSlug": adviceArtwork->slug.current
  },
  "studioPage": *[_id == "studioPage"][0]{ title, intro, note },
  "contactPage": *[_id == "contactPage"][0]{ title, text, "image": image${imageFields} },
  "privacy": *[_id == "privacyPage"][0].body,
  "terms": *[_id == "termsPage"][0].body
}`;

function img(i: Raw) {
  if (!i?.url) return undefined;
  return { src: `${i.url}?auto=format`, width: i.width as number, height: i.height as number };
}

function focus(i: Raw): string | undefined {
  const h = i?.hotspot;
  return h ? `${Math.round(h.x * 100)}% ${Math.round(h.y * 100)}%` : undefined;
}

function photo(i: Raw, fallbackAlt = ""): Photo | undefined {
  const image = img(i);
  return image ? { image, alt: i.alt || fallbackAlt, focus: focus(i) } : undefined;
}

/** Text from Sanity when filled in, otherwise the local text. */
function pick<T>(value: T | null | undefined, fallback: T): T {
  if (value === null || value === undefined) return fallback;
  if (typeof value === "string" && value.trim() === "") return fallback;
  return value;
}

const byOrder = <T extends { order: number }>(list: T[]) => [...list].sort((a, b) => a.order - b.order);

export async function sanityContent(local: Content): Promise<Content> {
  const client = createClient({ projectId, dataset, apiVersion: "2025-01-01", useCdn: false });
  const data: Raw = await client.fetch(query);
  const s = data.settings ?? {};
  const home = data.home ?? {};

  const artists: Artist[] = (data.artists ?? []).map((a: Raw) => ({
    slug: a.slug,
    name: a.name,
    origin: a.origin ?? "",
    selfTaught: Boolean(a.selfTaught),
    portrait: img(a.portrait),
    bioHtml: a.bio ? toHTML(a.bio) : "",
    exhibitions: a.exhibitions ?? [],
    quote: a.quote || undefined,
    order: a.order ?? 99,
  }));

  const artworks: Artwork[] = (data.artworks ?? [])
    .filter((w: Raw) => w.artistSlug && w.heightCm && w.widthCm)
    .map((w: Raw) => ({
      id: w._id,
      slug: w.slug,
      title: w.title,
      artistSlug: w.artistSlug,
      year: w.year ?? undefined,
      medium: w.medium || "Oil on canvas",
      heightCm: w.heightCm,
      widthCm: w.widthCm,
      format: w.format && w.format !== "auto" ? w.format : undefined,
      status: w.status ?? "available",
      price: w.price ?? undefined,
      shippingCost: w.shippingCost ?? undefined,
      featuredOnHome: Boolean(w.featuredOnHome),
      pairWith: w.pairWith ?? undefined,
      order: w.order ?? 99,
      image: img(w.image)!,
      focus: focus(w.image),
      placeholder: false,
    }));

  const products: Product[] = (data.products ?? []).map((p: Raw) => ({
    id: p._id,
    slug: p.slug,
    title: p.title,
    maker: p.maker || undefined,
    photos: (p.images ?? []).map((i: Raw) => photo(i, p.title)).filter(Boolean),
    descriptionHtml: p.description ? toHTML(p.description) : "",
    cutout: p.cutout === true,
    dimensions: p.dimensions || undefined,
    color: p.color || undefined,
    material: p.material || undefined,
    details: p.details ?? [],
    price: p.price ?? undefined,
    stock: p.stock ?? 0,
    shippingCost: p.shippingCost ?? undefined,
    featuredOnHome: Boolean(p.featuredOnHome),
    order: p.order ?? 99,
  }));

  const interior: InteriorProject[] = (data.interior ?? []).map((p: Raw) => ({
    slug: p.slug,
    title: p.title,
    photo: photo(p.image, p.title)!,
    featuredOnHome: Boolean(p.featuredOnHome),
    order: p.order ?? 99,
  }));

  const services: StudioService[] = (data.services ?? [])
    .filter((x: Raw) => x.title)
    .map((x: Raw) => ({
      title: x.title,
      text: x.text ?? "",
      price: x.price ?? "",
      buttonLabel: x.buttonLabel || "Book now",
      highlight: Boolean(x.highlight),
      order: x.order ?? 99,
    }));

  const lh = local.pages.home;
  const pillars = (home.pillars ?? []).filter((p: Raw) => p?.title);

  return {
    studio: {
      ...local.studio,
      name: pick(s.name, local.studio.name),
      email: pick(s.email, local.studio.email),
      street: pick(s.street, local.studio.street),
      postalCode: pick(s.postalCode, local.studio.postalCode),
      city: pick(s.city, local.studio.city),
      country: pick(s.country, local.studio.country),
      visits: pick(s.visits, local.studio.visits),
      legalName: pick(s.legalName, local.studio.legalName),
      productBackground: /^#[0-9A-Fa-f]{6}$/.test(s.productBackground ?? "") ? s.productBackground : "#F2F0EC",
      kvk: pick(s.kvk, local.studio.kvk),
      btw: pick(s.btw, local.studio.btw),
      instagram: pick(s.instagram, local.studio.instagram),
    },
    // Lists: an empty list in Sanity keeps the local starting content online.
    artists: artworks.length > 0 ? artists : local.artists,
    artworks: artworks.length > 0 ? artworks : local.artworks,
    products: products.length > 0 ? byOrder(products) : local.products,
    interior: interior.length > 0 ? byOrder(interior) : local.interior,
    services: services.length > 0 ? byOrder(services) : local.services,
    pages: {
      home: {
        heroTitle: pick(home.heroTitle, lh.heroTitle),
        heroText: pick(home.heroText, lh.heroText),
        heroPhoto: photo(home.heroImage) ?? lh.heroPhoto,
        pillars: pillars.length > 0 ? pillars.map((p: Raw, i: number) => ({
          title: p.title,
          text: p.text ?? "",
          linkLabel: p.linkLabel ?? "",
          link: p.link ?? lh.pillars[i]?.link ?? "/",
        })) : lh.pillars,
        adviceLabel: pick(home.adviceLabel, lh.adviceLabel),
        adviceTitle: pick(home.adviceTitle, lh.adviceTitle),
        adviceText: pick(home.adviceText, lh.adviceText),
        adviceButton: pick(home.adviceButton, lh.adviceButton),
        adviceArtworkSlug: pick(home.adviceArtworkSlug, lh.adviceArtworkSlug),
      },
      studio: {
        title: pick(data.studioPage?.title, local.pages.studio.title),
        intro: pick(data.studioPage?.intro, local.pages.studio.intro),
        note: pick(data.studioPage?.note, local.pages.studio.note),
      },
      contact: {
        title: pick(data.contactPage?.title, local.pages.contact.title),
        text: pick(data.contactPage?.text, local.pages.contact.text),
        photo: photo(data.contactPage?.image) ?? local.pages.contact.photo,
      },
      privacyHtml: data.privacy?.length ? toHTML(data.privacy) : local.pages.privacyHtml,
      termsHtml: data.terms?.length ? toHTML(data.terms) : local.pages.termsHtml,
    },
  };
}
