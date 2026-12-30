/**
 * POST /api/translate — used by the "Vertaal naar Engels" button in the CMS.
 * Only for people who are logged in to the CMS: the Sanity login token sent
 * along must belong to a member of the project. Texts go to DeepL (EN-GB);
 * the DeepL key stays here on the server (DEEPL_API_KEY).
 */
import { env } from "../lib/shop.mjs";

const MAX_TEXTS = 200;
const MAX_CHARS = 30000;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

/** True when the token belongs to someone with access to this Sanity project. */
async function isCmsUser(token, projectId) {
  if (!token || token.length < 20) return false;
  const res = await fetch(`https://api.sanity.io/v2021-06-07/projects/${projectId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.ok;
}

export default async function handler(req) {
  if (req.method !== "POST") return json({ error: "Alleen POST" }, 405);
  const key = env("DEEPL_API_KEY");
  if (!key) return json({ error: "De DeepL-sleutel (DEEPL_API_KEY) staat nog niet in Netlify." }, 503);

  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const projectId = env("SANITY_STUDIO_PROJECT_ID");
  if (!projectId || !(await isCmsUser(token, projectId).catch(() => false))) {
    return json({ error: "Log opnieuw in op het CMS en probeer het nog eens." }, 401);
  }

  const body = await req.json().catch(() => null);
  const texts = body?.texts;
  if (!Array.isArray(texts) || texts.length === 0 || texts.length > MAX_TEXTS || !texts.every((t) => typeof t === "string")) {
    return json({ error: "Geen geldige tekst ontvangen." }, 400);
  }
  if (texts.reduce((n, t) => n + t.length, 0) > MAX_CHARS) {
    return json({ error: "Te veel tekst in één keer. Vertaal in kleinere stukken." }, 413);
  }

  const host = key.endsWith(":fx") ? "api-free.deepl.com" : "api.deepl.com";
  const out = [];
  for (let i = 0; i < texts.length; i += 50) {
    const res = await fetch(`https://${host}/v2/translate`, {
      method: "POST",
      headers: { Authorization: `DeepL-Auth-Key ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ text: texts.slice(i, i + 50), target_lang: "EN-GB", tag_handling: "xml" }),
    });
    if (!res.ok) {
      console.error("[translate] DeepL", res.status, await res.text().catch(() => ""));
      const reason = res.status === 456 ? "Het gratis DeepL-tegoed is op." : res.status === 403 ? "De DeepL-sleutel klopt niet." : `DeepL gaf fout ${res.status}.`;
      return json({ error: reason }, 502);
    }
    const data = await res.json();
    out.push(...data.translations.map((t) => t.text));
  }
  return json({ texts: out });
}

export const config = { path: "/api/translate" };
