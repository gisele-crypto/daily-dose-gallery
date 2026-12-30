/**
 * POST /api/checkout — the Buy form on an artwork or design page.
 *
 * 1. Reads the piece from Sanity again: the price and availability on the
 *    page are never trusted.
 * 2. Holds a one-of-a-kind piece for the buyer for HOLD_MINUTES while they
 *    pay, so two people cannot pay for the same painting at once.
 * 3. Saves an order (Sanity, "Bestellingen") and creates a Mollie payment.
 * 4. Sends the buyer to Mollie. Mollie sends them back to /order/?id=…
 *    and tells /api/mollie-webhook the result.
 *
 * On a problem the buyer goes back to the page with ?checkout=<reason>.
 */
import { randomUUID } from "node:crypto";
import { HOLD_MINUTES, SITE, mollie, money, sanityMutate, sanityQuery } from "../lib/shop.mjs";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ID = /^[A-Za-z0-9_-][A-Za-z0-9._-]{0,99}$/;
const TYPES = { artwork: "artwork", product: "product" };

const text = (form, name, max) => String(form.get(name) ?? "").trim().slice(0, max);

function back(path, reason) {
  return Response.redirect(`${SITE}${path}?checkout=${reason}#buy`, 303);
}

/** The path of the page the form was sent from, or "/" when unknown. */
function refererPath(req) {
  try {
    const path = new URL(req.headers.get("referer") ?? "").pathname;
    return /^\/(art|design)\/[a-z0-9-]+\/$/.test(path) ? path : "/";
  } catch {
    return "/";
  }
}

export default async function handler(req) {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: { Allow: "POST" } });

  let form;
  try {
    form = await req.formData();
  } catch {
    return new Response("Bad request", { status: 400 });
  }

  const kind = text(form, "kind", 20);
  const id = text(form, "id", 100);
  const type = TYPES[kind];
  if (!type || !ID.test(id) || id.startsWith("drafts.")) return new Response("Bad request", { status: 400 });

  let item;
  try {
    item = await sanityQuery(
      `*[_id == $id && _type == $type][0]{ _id, title, price, shippingCost, status, stock, "slug": slug.current }`,
      { id, type },
    );
  } catch (error) {
    // Sanity not reachable or not configured: back to the page the buyer came from.
    console.error("[checkout]", error.message);
    return back(refererPath(req), "error");
  }
  if (!item?.slug) return Response.redirect(`${SITE}/`, 303);
  const page = kind === "artwork" ? `/art/${item.slug}/` : `/design/${item.slug}/`;

  // Bots fill the hidden field; pretend nothing happened.
  if (text(form, "website", 200)) return Response.redirect(`${SITE}${page}`, 303);

  const name = text(form, "name", 120);
  const email = text(form, "email", 200);
  const phone = text(form, "phone", 40);
  const note = text(form, "note", 1000);
  const delivery = text(form, "delivery", 20) === "delivery" ? "delivery" : "pickup";
  const street = text(form, "street", 160);
  const postalCode = text(form, "postalCode", 12);
  const city = text(form, "city", 80);
  const canDeliver = typeof item.shippingCost === "number" && item.shippingCost >= 0;

  if (
    !name ||
    !EMAIL.test(email) ||
    !phone ||
    form.get("terms") !== "yes" ||
    (delivery === "delivery" && (!canDeliver || !street || !postalCode || !city))
  ) {
    return back(page, "invalid");
  }

  const price = typeof item.price === "number" ? item.price : 0;
  const inStock = kind === "artwork" ? item.status === "available" : (item.stock ?? 0) > 0;
  if (price <= 0 || !inStock) return back(page, "unavailable");

  try {
    const since = new Date(Date.now() - HOLD_MINUTES * 60_000).toISOString();
    const holds = await sanityQuery(
      `count(*[_type == "order" && itemId == $id && status == "open" && createdAt > $since])`,
      { id, since },
    );
    const available = kind === "artwork" ? 1 : item.stock;
    if (holds >= available) return back(page, "reserved");

    const orderId = randomUUID();
    const amount = price + (delivery === "delivery" ? item.shippingCost : 0);
    await sanityMutate([
      {
        create: {
          _id: `orders.${orderId}`,
          _type: "order",
          status: "open",
          itemTitle: item.title,
          itemType: kind,
          itemId: id,
          amount,
          itemPrice: price,
          shipping: delivery === "delivery" ? item.shippingCost : 0,
          delivery: delivery === "delivery" ? "Delivery" : "Pick-up in Blaricum",
          name,
          email,
          phone,
          address: delivery === "delivery" ? `${street}, ${postalCode} ${city}` : "",
          note,
          createdAt: new Date().toISOString(),
        },
      },
    ]);

    const payment = await mollie("payments", {
      method: "POST",
      body: JSON.stringify({
        amount: { currency: "EUR", value: money(amount) },
        description: `${item.title} — Studio DSGNN`.slice(0, 255),
        redirectUrl: `${SITE}/order/?id=${orderId}`,
        webhookUrl: `${SITE}/api/mollie-webhook`,
        locale: "en_US",
        metadata: { orderId },
      }),
    });

    await sanityMutate([{ patch: { id: `orders.${orderId}`, set: { paymentId: payment.id } } }]);
    return Response.redirect(payment._links.checkout.href, 303);
  } catch (error) {
    console.error("[checkout]", error.message);
    return back(page, "error");
  }
}

export const config = { path: "/api/checkout" };
