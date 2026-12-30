import { getImage } from "astro:assets";
import { artistOf, artistUrl, artworkUrl, productUrl, sizeLabel } from "./content";
import { srcProps } from "./image";
import type { Artist, Artwork, Content, Img, Product, Studio } from "./types";
import { SITE_URL } from "../data/local";

export const SITE = SITE_URL;

export interface Crumb {
  name: string;
  path: string;
}

export function absoluteUrl(path: string): string {
  return new URL(path, SITE).href;
}

/** A 1200 px wide version of an image, as an absolute URL (share images, JSON-LD). */
export async function shareImageUrl(img: Img, crop = false): Promise<string> {
  const out = await getImage({
    ...srcProps(img),
    ...(crop ? { width: 1200, height: 630, fit: "cover" as const } : { width: Math.min(1200, img.width) }),
    format: "jpg",
  });
  return absoluteUrl(out.src);
}

export function studioJsonLd(s: Studio) {
  return {
    "@context": "https://schema.org",
    "@type": ["LocalBusiness", "HomeAndConstructionBusiness"],
    "@id": `${SITE}/#studio`,
    name: s.name,
    ...(s.legalName ? { legalName: s.legalName } : {}),
    description: "Art, interior and design under one roof: original paintings, interior styling and design pieces.",
    url: `${SITE}/`,
    email: s.email,
    address: {
      "@type": "PostalAddress",
      streetAddress: s.street,
      postalCode: s.postalCode,
      addressLocality: s.city,
      addressCountry: s.countryCode,
    },
    identifier: { "@type": "PropertyValue", propertyID: "KvK", value: s.kvk },
    vatID: s.btw,
    ...(s.instagram ? { sameAs: [s.instagram] } : {}),
  };
}

export function personJsonLd(artist: Artist, bioText: string, image?: string) {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": `${absoluteUrl(artistUrl(artist))}#person`,
    name: artist.name,
    url: absoluteUrl(artistUrl(artist)),
    jobTitle: "Painter",
    description: bioText,
    ...(image ? { image } : {}),
  };
}

function offer(price: number | undefined, inStock: boolean, url: string) {
  return {
    "@type": "Offer",
    url,
    availability: inStock ? "https://schema.org/InStock" : "https://schema.org/SoldOut",
    ...(price ? { price: price.toFixed(2), priceCurrency: "EUR" } : {}),
    seller: { "@id": `${SITE}/#studio` },
  };
}

export async function artworkJsonLd(content: Content, work: Artwork) {
  const artist = artistOf(content, work);
  const cm = (value: number) => ({ "@type": "QuantitativeValue", value, unitCode: "CMT" });
  const url = absoluteUrl(artworkUrl(work));
  return {
    "@context": "https://schema.org",
    "@type": "VisualArtwork",
    name: work.title,
    url,
    creator: { "@type": "Person", "@id": `${absoluteUrl(artistUrl(artist))}#person`, name: artist.name },
    artMedium: work.medium,
    artform: "Painting",
    height: cm(work.heightCm),
    width: cm(work.widthCm),
    description: `${work.title} by ${artist.name}. ${work.medium}, ${sizeLabel(work)}.`,
    ...(work.year ? { dateCreated: String(work.year) } : {}),
    ...(work.placeholder ? {} : { image: await shareImageUrl(work.image) }),
    offers: offer(work.price, work.status === "available", url),
  };
}

export async function productJsonLd(p: Product, description: string) {
  const url = absoluteUrl(productUrl(p));
  const first = p.photos[0];
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.title,
    url,
    description,
    ...(p.maker ? { brand: { "@type": "Brand", name: p.maker } } : {}),
    ...(p.color ? { color: p.color } : {}),
    ...(p.material ? { material: p.material } : {}),
    ...(p.dimensions
      ? { additionalProperty: [{ "@type": "PropertyValue", name: "Dimensions", value: p.dimensions }] }
      : {}),
    ...(first ? { image: await shareImageUrl(first.image) } : {}),
    offers: offer(p.price, p.stock > 0, url),
  };
}

export function breadcrumbJsonLd(crumbs: Crumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: absoluteUrl(c.path),
    })),
  };
}

export function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

/** Shortens a text to fit a meta description. */
export function clip(text: string, max = 158): string {
  return text.length > max ? `${text.slice(0, text.lastIndexOf(" ", max - 2))}…` : text;
}
