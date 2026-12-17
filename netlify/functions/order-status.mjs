/**
 * GET /api/order-status?id=<order id> — used by the /order/ page after
 * paying. Returns only the status, never personal data.
 */
import { sanityQuery } from "../lib/shop.mjs";

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

export default async function handler(req) {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!/^[a-f0-9-]{36}$/.test(id)) return json({ status: "unknown" }, 404);
  try {
    const status = await sanityQuery(`*[_id == $id][0].status`, { id: `orders.${id}` });
    return status ? json({ status }) : json({ status: "unknown" }, 404);
  } catch {
    return json({ status: "unknown" }, 503);
  }
}

export const config = { path: "/api/order-status" };
