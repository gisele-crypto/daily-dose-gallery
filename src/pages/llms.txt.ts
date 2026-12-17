import type { APIRoute } from "astro";
import { artistOf, artistUrl, artworkUrl, getContent, priceLabel, productPriceLabel, productUrl, sizeLabel, sortedArtists, sortedWorks } from "../lib/content";
import { absoluteUrl, stripHtml } from "../lib/seo";

export const GET: APIRoute = async () => {
  const content = await getContent();
  const { studio: s, pages } = content;
  const lines: string[] = [
    `# ${s.name}`,
    "",
    `> ${s.name} in ${s.city}, the Netherlands, brings art, interior and design together: original paintings for sale, interior design and styling advice, and design pieces. ${pages.home.heroText}`,
    "",
    "## Visit and contact",
    "",
    `- Address: ${s.street}, ${s.postalCode} ${s.city}, ${s.country}`,
    `- Visits: ${s.visits}`,
    `- Email: ${s.email}`,
    `- Website: ${absoluteUrl("/")}`,
    ...(s.instagram ? [`- Instagram: ${s.instagram}`] : []),
    `- KvK: ${s.kvk}`,
    "",
    "## Pages",
    "",
    `- [Art](${absoluteUrl("/art/")}): all paintings for sale`,
    `- [Interior](${absoluteUrl("/interior/")}): interior projects`,
    `- [Design](${absoluteUrl("/design/")}): design shop`,
    `- [Studio](${absoluteUrl("/studio/")}): interior and styling services with prices`,
    `- [Contact](${absoluteUrl("/contact/")}): address and appointments`,
    `- [Terms](${absoluteUrl("/terms/")}): terms and conditions for online purchases`,
    "",
    "## Studio services",
    "",
    ...content.services.map((x) => `- ${x.title} (${x.price}): ${x.text}`),
    "",
    "## Art for sale",
    "",
  ];
  for (const w of sortedWorks(content.artworks)) {
    lines.push(`- [${w.title}](${absoluteUrl(artworkUrl(w))}) by ${artistOf(content, w).name}: ${w.medium}, ${sizeLabel(w)}, ${priceLabel(w).toLowerCase()}`);
  }
  lines.push("");
  for (const artist of sortedArtists(content)) {
    lines.push(`## Artist: ${artist.name}`, "", `[${artist.name}](${absoluteUrl(artistUrl(artist))})`, "");
    if (artist.origin) lines.push(`${artist.origin}${artist.selfTaught ? " · Self-taught" : ""}`, "");
    lines.push(stripHtml(artist.bioHtml), "");
  }
  if (content.products.length > 0) {
    lines.push("## Design pieces", "");
    for (const p of content.products) lines.push(`- [${p.title}](${absoluteUrl(productUrl(p))}): ${productPriceLabel(p).toLowerCase()}`);
    lines.push("");
  }
  lines.push("## Interior projects", "", ...content.interior.map((p) => `- ${p.title}`), "");
  return new Response(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
