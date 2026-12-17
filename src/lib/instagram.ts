/**
 * Latest Instagram posts, fetched once at build time (Instagram API with
 * Instagram Login). Needs INSTAGRAM_TOKEN in Netlify: a long-lived token of
 * the @studio_dsgnn business account (see docs/INSTAGRAM.md). Without a token,
 * or when Instagram does not answer, the block is simply left out.
 */
export interface InstaPost {
  url: string;
  image: string;
  alt: string;
}

let cache: Promise<InstaPost[]> | undefined;

export function latestPosts(limit = 6): Promise<InstaPost[]> {
  cache ??= load(limit);
  return cache;
}

async function load(limit: number): Promise<InstaPost[]> {
  const token = process.env.INSTAGRAM_TOKEN;
  if (!token) return [];
  try {
    const url = new URL("https://graph.instagram.com/me/media");
    url.searchParams.set("fields", "caption,media_type,media_url,thumbnail_url,permalink");
    url.searchParams.set("limit", String(limit * 2));
    url.searchParams.set("access_token", token);
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`Instagram answered ${res.status}`);
    const json = (await res.json()) as {
      data?: { caption?: string; media_type: string; media_url?: string; thumbnail_url?: string; permalink: string }[];
    };
    return (json.data ?? [])
      .map((p) => ({
        url: p.permalink,
        image: (p.media_type === "VIDEO" ? p.thumbnail_url : p.media_url) ?? "",
        alt: shorten(p.caption ?? "Instagram post by Studio DSGNN"),
      }))
      .filter((p) => p.image && p.url.startsWith("https://www.instagram.com/"))
      .slice(0, limit);
  } catch (error) {
    console.warn(`[instagram] Feed left out: ${(error as Error).message}`);
    return [];
  }
}

function shorten(text: string): string {
  const line = text.replace(/#\S+/g, "").replace(/\s+/g, " ").trim();
  return line.length > 120 ? `${line.slice(0, line.lastIndexOf(" ", 118))}…` : line || "Instagram post by Studio DSGNN";
}
