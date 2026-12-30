import type { ImageMetadata } from "astro";

export type Status = "available" | "reserved" | "sold";
export type Format = "square" | "tall" | "landscape";

/** A local (bundled) image or a remote one (Sanity CDN) with known size. */
export type Img = ImageMetadata | { src: string; width: number; height: number };

/** A photo with its description (alt text) and optional crop focus. */
export interface Photo {
  image: Img;
  alt: string;
  /** CSS object-position from the Sanity hotspot. */
  focus?: string | undefined;
}

export interface Studio {
  name: string;
  /** Legal entity behind the trade name, e.g. "Rocking Roses". */
  legalName: string;
  /** Background colour behind cut-out product photos. */
  productBackground?: string | undefined;
  url: string;
  email: string;
  street: string;
  postalCode: string;
  city: string;
  country: string;
  countryCode: string;
  /** For example "The art can be viewed by appointment." */
  visits: string;
  kvk: string;
  btw: string;
  instagram?: string | undefined;
}

export interface Exhibition {
  title: string;
  period: string;
}

export interface Artist {
  slug: string;
  name: string;
  origin: string;
  selfTaught: boolean;
  portrait?: Img | undefined;
  /** Bio as HTML paragraphs. */
  bioHtml: string;
  exhibitions: Exhibition[];
  quote?: string | undefined;
  order: number;
}

export interface Artwork {
  /** Sanity document id, used by the checkout. */
  id: string;
  slug: string;
  title: string;
  artistSlug: string;
  year?: number | undefined;
  medium: string;
  heightCm: number;
  widthCm: number;
  /** Manual override; otherwise derived from height and width. */
  format?: Format | undefined;
  status: Status;
  /** Euros including VAT; undefined = price on request. */
  price?: number | undefined;
  /** Euros; undefined = pick-up only. */
  shippingCost?: number | undefined;
  featuredOnHome: boolean;
  pairWith?: string | undefined;
  order: number;
  image: Img;
  focus?: string | undefined;
  /** True while the real photo is not yet supplied. */
  placeholder: boolean;
}

export interface Product {
  id: string;
  slug: string;
  title: string;
  maker?: string | undefined;
  photos: Photo[];
  descriptionHtml: string;
  /** Show photos whole on the shared product background. */
  cutout: boolean;
  dimensions?: string | undefined;
  color?: string | undefined;
  material?: string | undefined;
  details: string[];
  price?: number | undefined;
  stock: number;
  shippingCost?: number | undefined;
  featuredOnHome: boolean;
  order: number;
}

export interface InteriorProject {
  slug: string;
  title: string;
  photo: Photo;
  featuredOnHome: boolean;
  order: number;
}

export interface StudioService {
  title: string;
  text: string;
  price: string;
  buttonLabel: string;
  highlight: boolean;
  order: number;
}

export interface Pillar {
  title: string;
  text: string;
  linkLabel: string;
  link: string;
}

export interface Pages {
  home: {
    heroTitle: string;
    heroText: string;
    heroPhoto: Photo;
    pillars: Pillar[];
    adviceLabel: string;
    adviceTitle: string;
    adviceText: string;
    adviceButton: string;
    adviceArtworkSlug?: string | undefined;
  };
  studio: { title: string; intro: string; note: string };
  contact: { title: string; text: string; photo?: Photo | undefined };
  privacyHtml: string;
  termsHtml: string;
}

export interface Content {
  studio: Studio;
  artists: Artist[];
  artworks: Artwork[];
  products: Product[];
  interior: InteriorProject[];
  services: StudioService[];
  pages: Pages;
}
