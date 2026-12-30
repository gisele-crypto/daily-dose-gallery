/**
 * Shared code for the shop functions: Sanity (read and write over HTTP) and
 * Mollie. All secrets come from Netlify environment variables, never code:
 *
 *   MOLLIE_API_KEY             live_… (or test_… to try it out) from mollie.com
 *   SANITY_WRITE_TOKEN         Sanity token with Editor rights (sanity.io/manage → API → Tokens)
 *   SANITY_STUDIO_PROJECT_ID   already set for the website
 *   SANITY_STUDIO_DATASET      already set ("production")
 *   BUILD_HOOK_URL             optional: Netlify build hook, called after a sale
 *                              so the site shows "Sold" within a few minutes
 */

const API = "v2025-01-01";

/** The only address of the website. Mollie sends buyers and payment updates here. */
export const SITE = "https://www.studiodsgnn.com";

export function env(name) {
  // Trimmed: a space pasted along with a value in Netlify must not break anything.
  const value = globalThis.Netlify?.env.get(name) ?? process.env[name];
  return typeof value === "string" ? value.trim() || undefined : value;
}

function sanityBase() {
  const project = env("SANITY_STUDIO_PROJECT_ID");
  const dataset = env("SANITY_STUDIO_DATASET") ?? "production";
  if (!project || !env("SANITY_WRITE_TOKEN")) throw new Error("Sanity is not configured");
  return { url: `https://${project}.api.sanity.io/${API}/data`, dataset };
}

function sanityHeaders() {
  return { Authorization: `Bearer ${env("SANITY_WRITE_TOKEN")}`, "Content-Type": "application/json" };
}

export async function sanityQuery(query, params = {}) {
  const { url, dataset } = sanityBase();
  const search = new URLSearchParams({ query, perspective: "raw" });
  for (const [key, value] of Object.entries(params)) search.set(`$${key}`, JSON.stringify(value));
  const res = await fetch(`${url}/query/${dataset}?${search}`, { headers: sanityHeaders() });
  if (!res.ok) throw new Error(`Sanity query failed (${res.status})`);
  return (await res.json()).result;
}

export async function sanityMutate(mutations, { returnDocuments = false } = {}) {
  const { url, dataset } = sanityBase();
  const res = await fetch(`${url}/mutate/${dataset}?returnIds=false&returnDocuments=${returnDocuments}&visibility=sync`, {
    method: "POST",
    headers: sanityHeaders(),
    body: JSON.stringify({ mutations }),
  });
  if (!res.ok) throw new Error(`Sanity mutation failed (${res.status}): ${await res.text()}`);
  return res.json();
}

export async function mollie(path, init = {}) {
  const key = env("MOLLIE_API_KEY");
  if (!key) throw new Error("Mollie is not configured");
  const res = await fetch(`https://api.mollie.com/v2/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Mollie ${path} failed (${res.status}): ${data.detail ?? ""}`);
  return data;
}

/** "1250.00" — the amount format Mollie expects. */
export function money(n) {
  return (Math.round(n * 100) / 100).toFixed(2);
}

/** Order status from a Mollie payment status. */
export function orderStatus(paymentStatus) {
  if (paymentStatus === "paid") return "paid";
  if (["canceled", "expired", "failed"].includes(paymentStatus)) return paymentStatus;
  return "open";
}

/** How long an unpaid order keeps a piece reserved for its buyer. */
export const HOLD_MINUTES = 30;
