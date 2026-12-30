/**
 * POST /api/mollie-webhook — Mollie calls this when a payment changes.
 * Mollie only sends the payment id; the status is always fetched from
 * Mollie itself, so a fake call cannot mark anything as paid.
 *
 * Paid: the order becomes "paid", a painting becomes "sold", a design
 * piece's stock goes down by one, the buyer gets the invoice by e-mail
 * and (optionally) the site is rebuilt. Safe to call again: nothing
 * happens twice, and a mail that failed is sent on the next call.
 */
import { env, mollie, orderStatus, sanityMutate, sanityQuery } from "../lib/shop.mjs";
import { mailConfigured, sendInvoice } from "../lib/invoice.mjs";

const ok = () => new Response("ok", { status: 200 });

export default async function handler(req) {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: { Allow: "POST" } });

  let paymentId = "";
  try {
    paymentId = String((await req.formData()).get("id") ?? "");
  } catch {
    return ok();
  }
  if (!/^tr_[A-Za-z0-9]+$/.test(paymentId)) return ok();

  try {
    const payment = await mollie(`payments/${paymentId}`);
    // Unknown payment id: nothing to do (Mollie itself only sends real ones).
    if (!payment) return ok();
    const orderId = payment.metadata?.orderId;
    if (!orderId || !/^[a-f0-9-]{36}$/.test(orderId)) return ok();

    const order = await sanityQuery(`*[_id == $id][0]{ status, itemId, itemType, paymentId, mailedAt }`, {
      id: `orders.${orderId}`,
    });
    if (!order || order.paymentId !== payment.id) return ok();

    const status = orderStatus(payment.status);
    // Never undo a payment, and leave orders the studio already handled alone.
    const settled = order.status === "paid" || order.status === "done";
    if (!settled && order.status !== status) {
      const set = { status, ...(status === "paid" ? { paidAt: payment.paidAt ?? new Date().toISOString() } : {}) };
      await sanityMutate([{ patch: { id: `orders.${orderId}`, set } }]);

      if (status === "paid") {
        await markSold(order.itemId, order.itemType);
        const hook = env("BUILD_HOOK_URL");
        if (hook) await fetch(hook, { method: "POST" }).catch(() => undefined);
      }
    }

    const isPaid = order.status === "paid" || (!settled && status === "paid");
    if (isPaid && !order.mailedAt && mailConfigured()) {
      await sendInvoice(orderId, { test: payment.mode === "test" });
    }
  } catch (error) {
    console.error("[mollie-webhook]", error.message);
    // A non-200 makes Mollie try again later.
    return new Response("error", { status: 500 });
  }
  return ok();
}

/** Marks the piece sold, in the published version and in an open draft. */
async function markSold(itemId, itemType) {
  const ids = await sanityQuery(`*[_id in [$id, "drafts." + $id]]._id`, { id: itemId });
  const patch = itemType === "artwork" ? { set: { status: "sold" } } : { dec: { stock: 1 } };
  if (ids.length > 0) await sanityMutate(ids.map((id) => ({ patch: { id, ...patch } })));
}

export const config = { path: "/api/mollie-webhook" };
