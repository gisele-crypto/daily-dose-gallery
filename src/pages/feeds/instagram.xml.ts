/**
 * Product catalogue for Instagram / Facebook Shopping (Meta Commerce Manager).
 * Meta fetches this address on a schedule; it is rebuilt with the site on
 * every publish, so new pieces appear and sold pieces show "out of stock".
 *
 * Only pieces with a price are listed: "price on request" cannot be sold
 * through Instagram.
 */
import type { APIRoute } from "astro";
import { artistOf, artworkUrl, getContent, productUrl, sizeLabel } from "../../lib/content";
import { absoluteUrl, clip, shareImageUrl, stripHtml } from "../../lib/seo";

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);

interface Item {
  id: string;
  title: string;
  description: string;
  link: string;
  image: string;
  price: number;
  inStock: boolean;
  brand: string;
  category: string;
}

export const GET: APIRoute = async () => {
  const content = await getContent();
  const items: Item[] = [];

  for (const work of content.artworks) {
    if (typeof work.price !== "number" || work.price <= 0 || work.placeholder) continue;
    const artist = artistOf(content, work);
    items.push({
      id: work.id,
      title: `${work.title} — ${artist.name}`,
      description: `${work.title} by ${artist.name}. ${work.medium}, ${sizeLabel(work)}. Original painting from Studio DSGNN, Blaricum.`,
      link: absoluteUrl(artworkUrl(work)),
      image: await shareImageUrl(work.image),
      price: work.price,
      inStock: work.status === "available",
      brand: artist.name,
      category: "Home & Garden > Decor > Artwork > Posters, Prints, & Visual Artwork",
    });
  }

  for (const p of content.products) {
    const first = p.photos[0];
    if (typeof p.price !== "number" || p.price <= 0 || !first) continue;
    const text = stripHtml(p.descriptionHtml);
    items.push({
      id: p.id,
      title: p.title,
      description: clip(text || `${p.title} — design from Studio DSGNN, Blaricum.`, 4900),
      link: absoluteUrl(productUrl(p)),
      image: await shareImageUrl(first.image),
      price: p.price,
      inStock: p.stock > 0,
      brand: p.maker?.trim() || "Studio DSGNN",
      category: "Home & Garden > Decor",
    });
  }

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
<title>Studio DSGNN</title>
<link>${absoluteUrl("/")}</link>
<description>Art, interior and design from Studio DSGNN, Blaricum</description>
${items
  .map(
    (i) => `<item>
  <g:id>${esc(i.id)}</g:id>
  <g:title>${esc(i.title)}</g:title>
  <g:description>${esc(i.description)}</g:description>
  <g:link>${esc(i.link)}</g:link>
  <g:image_link>${esc(i.image)}</g:image_link>
  <g:brand>${esc(i.brand)}</g:brand>
  <g:condition>new</g:condition>
  <g:availability>${i.inStock ? "in stock" : "out of stock"}</g:availability>
  <g:price>${i.price.toFixed(2)} EUR</g:price>
  <g:google_product_category>${esc(i.category)}</g:google_product_category>
</item>`,
  )
  .join("\n")}
</channel>
</rss>
`;
  return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};
