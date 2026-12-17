/**
 * Content access for all pages. Reads from Sanity when SANITY_STUDIO_PROJECT_ID is
 * set (see src/lib/sanity.ts), otherwise from the local starting content.
 * Pages only use the functions below, so the source can change without
 * touching the layout.
 */
import { localContent } from "../data/local";
import { sanityContent, sanityConfigured } from "./sanity";
import type { Artist, Artwork, Content, Format, Product } from "./types";

let cache: Promise<Content> | undefined;

export function getContent(): Promise<Content> {
  const local = localContent();
  cache ??= sanityConfigured() ? sanityContent(local) : Promise.resolve(local);
  return cache;
}

export function formatOf(work: Artwork): Format {
  if (work.format) return work.format;
  const ratio = work.widthCm / work.heightCm;
  if (ratio > 1.1) return "landscape";
  if (ratio < 0.9) return "tall";
  return "square";
}

export function sizeLabel(work: Artwork): string {
  return `${work.heightCm} × ${work.widthCm} cm`;
}

export function artistUrl(artist: Pick<Artist, "slug">): string {
  return `/artist/${artist.slug}/`;
}

export function artistOf(content: Content, work: Artwork): Artist {
  const artist = content.artists.find((a) => a.slug === work.artistSlug);
  if (!artist) throw new Error(`Unknown artist ${work.artistSlug} for ${work.slug}`);
  return artist;
}

export function findArtwork(content: Content, slug: string | undefined): Artwork | undefined {
  return content.artworks.find((w) => w.slug === slug);
}

export function sortedArtists(content: Content): Artist[] {
  return [...content.artists].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

export function enquiryHref(content: Content, work: Artwork): string {
  const subject = `Enquiry: ${work.title} by ${artistOf(content, work).name}`;
  return mailto(content, subject);
}

export function productEnquiryHref(content: Content, product: Product): string {
  return mailto(content, `Enquiry: ${product.title}`);
}

export function mailto(content: Content, subject?: string): string {
  const q = subject ? `?subject=${encodeURIComponent(subject)}` : "";
  return `mailto:${content.studio.email}${q}`;
}

export function artworkUrl(work: Pick<Artwork, "slug">): string {
  return `/art/${work.slug}/`;
}

export function productUrl(product: Pick<Product, "slug">): string {
  return `/design/${product.slug}/`;
}

/** "€ 1.250" (Dutch notation, no cents when whole). */
export function euro(amount: number): string {
  return new Intl.NumberFormat("nl-NL", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
}

/** True when the work can be bought online right now. */
export function buyable(work: Artwork): boolean {
  return work.status === "available" && typeof work.price === "number" && work.price > 0;
}

export function productBuyable(p: Product): boolean {
  return p.stock > 0 && typeof p.price === "number" && p.price > 0;
}

export function priceLabel(work: Artwork): string {
  if (work.status === "sold") return "Sold";
  if (work.status === "reserved") return "Reserved";
  return work.price ? euro(work.price) : "Price on request";
}

export function productPriceLabel(p: Product): string {
  if (p.stock <= 0) return "Sold";
  return p.price ? euro(p.price) : "Price on request";
}

/** Works in display order: available first, then by order and title. */
export function sortedWorks(works: Artwork[]): Artwork[] {
  return [...works].sort(
    (a, b) => statusRank[a.status] - statusRank[b.status] || a.order - b.order || a.title.localeCompare(b.title),
  );
}

export function imageRatio(work: Artwork): number {
  return work.image.width / work.image.height;
}

const statusRank = { available: 0, reserved: 1, sold: 2 } as const;

/** Units of one or two works; a pair always forms one unit (side by side). */
export type Unit = Artwork[];

export interface Group {
  format: Format;
  units: Unit[];
}

/**
 * Groups works by format (square, tall, landscape) in that order. Within a
 * group: available first, then reserved, then sold; then by order and title.
 * A work with a "pair with" partner in the same group is placed next to it.
 */
export function groupWorks(works: Artwork[]): Group[] {
  const formats: Format[] = ["square", "tall", "landscape"];
  return formats
    .map((format) => {
      const list = works
        .filter((w) => formatOf(w) === format)
        .sort(
          (a, b) =>
            statusRank[a.status] - statusRank[b.status] ||
            a.order - b.order ||
            a.title.localeCompare(b.title),
        );
      const used = new Set<string>();
      const units: Unit[] = [];
      for (const work of list) {
        if (used.has(work.slug)) continue;
        used.add(work.slug);
        const partner = list.find((w) => w.slug === work.pairWith && !used.has(w.slug));
        if (partner) {
          used.add(partner.slug);
          units.push([work, partner]);
        } else {
          units.push([work]);
        }
      }
      return { format, units };
    })
    .filter((g) => g.units.length > 0);
}
