/**
 * Local starting content: content/site.json (texts), content/works.json
 * (works) and images/. Used when no Sanity project is configured, and as the
 * fallback for anything not (yet) filled in in Sanity. The same files are
 * imported into Sanity by scripts/import-to-sanity.mjs.
 *
 * Photos are looked up by slug: images/works/, images/interior/, images/design/
 * (.png .jpg .jpeg .webp). A missing artwork photo shows a neutral placeholder.
 */
import type { ImageMetadata } from "astro";
import type { Content, Format, Photo } from "../lib/types";
import works from "../../content/works.json";
import site from "../../content/site.json";
import { blocksToHtml, type TextBlock } from "../lib/richtext";

type Mod = { default: ImageMetadata };
const allImages = import.meta.glob<Mod>("../../images/**/*.{png,jpg,jpeg,webp}", { eager: true });
const placeholders = import.meta.glob<Mod>("../assets/placeholders/*.png", { eager: true });

/** Image by path relative to the repository root, e.g. "images/works/school.png". */
function byPath(path: string): ImageMetadata | undefined {
  return allImages[`../../${path}`]?.default;
}

function bySlug(folder: string, slug: string): ImageMetadata | undefined {
  for (const ext of ["png", "jpg", "jpeg", "webp"]) {
    const img = byPath(`images/${folder}/${slug}.${ext}`);
    if (img) return img;
  }
  return undefined;
}

function required(img: ImageMetadata | undefined, what: string): ImageMetadata {
  if (!img) throw new Error(`Missing image for ${what}`);
  return img;
}

function placeholder(kind: Format): ImageMetadata {
  return required(placeholders[`../assets/placeholders/${kind}.png`]?.default, `placeholder ${kind}`);
}

function parseSize(size: string): [number, number] {
  const [h, w] = size.split("×").map((n) => Number(n.trim()));
  return [h ?? 0, w ?? 0];
}

function partnerOf(slug: string): string | undefined {
  for (const [a, b] of site.works.pairs) {
    if (a === slug) return b;
    if (b === slug) return a;
  }
  return undefined;
}

export const SITE_URL = "https://www.studiodsgnn.com";

export function localContent(): Content {
  const artist = works.artist;
  const order: Record<string, number> = site.works.order;
  const photo = (path: string, alt: string): Photo => ({ image: required(byPath(path), path), alt });

  return {
    studio: { ...site.studio, url: SITE_URL, countryCode: "NL" },
    artists: [
      {
        slug: artist.slug,
        name: artist.name,
        origin: artist.origin,
        selfTaught: artist.self_taught,
        portrait: bySlug("artists", artist.slug),
        bioHtml: site.artist.bio.map((p) => `<p>${p}</p>`).join(""),
        exhibitions: site.artist.exhibitions,
        quote: site.artist.quote ?? undefined,
        order: 1,
      },
    ],
    artworks: works.works.map((w) => {
      const [heightCm, widthCm] = parseSize(w.size_cm);
      const found = bySlug("works", w.slug);
      return {
        id: `artwork-${w.slug}`,
        slug: w.slug,
        title: w.title,
        artistSlug: artist.slug,
        year: w.year ?? undefined,
        medium: w.medium,
        heightCm,
        widthCm,
        format: w.format as Format,
        status: w.status as "available",
        price: undefined,
        shippingCost: undefined,
        featuredOnHome: site.works.featuredOnHome.includes(w.slug),
        pairWith: partnerOf(w.slug),
        order: order[w.slug] ?? 99,
        image: found ?? placeholder(w.format as Format),
        placeholder: !found,
      };
    }),
    products: site.products.map((p, i) => ({
      id: `product-${p.slug}`,
      slug: p.slug,
      title: p.title,
      maker: p.maker ?? undefined,
      photos: [{ image: required(bySlug("design", p.slug), p.slug), alt: p.alt }],
      descriptionHtml: p.description.map((t) => `<p>${t}</p>`).join(""),
      cutout: false,
      details: p.details,
      price: p.price ?? undefined,
      stock: p.stock,
      shippingCost: p.shippingCost ?? undefined,
      featuredOnHome: p.home,
      order: (i + 1) * 10,
    })),
    interior: site.interior.map((p, i) => ({
      slug: p.slug,
      title: p.title,
      photo: { image: required(bySlug("interior", p.slug), p.slug), alt: p.alt },
      featuredOnHome: p.home,
      order: (i + 1) * 10,
    })),
    services: site.studioPage.services.map((s, i) => ({ ...s, order: (i + 1) * 10 })),
    pages: {
      home: {
        ...site.home,
        heroPhoto: photo(site.home.heroImage, site.home.heroAlt),
        adviceArtworkSlug: site.home.adviceArtwork,
      },
      studio: { title: site.studioPage.title, intro: site.studioPage.intro, note: site.studioPage.note },
      contact: {
        title: site.contact.title,
        text: site.contact.text,
        photo: photo(site.contact.image, site.contact.alt),
      },
      privacyHtml: blocksToHtml(site.privacy as TextBlock[]),
      termsHtml: blocksToHtml(site.terms as TextBlock[]),
    },
  };
}
